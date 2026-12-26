"""Local trip planner API. Each request reads or writes one browser's trips."""

import json
import sqlite3
from contextlib import closing, contextmanager
from datetime import date
from pathlib import Path
from typing import Annotated, Literal
from uuid import uuid4

from fastapi import FastAPI, Header, HTTPException, Query
from pydantic import UUID4, BaseModel, ConfigDict, Field, StringConstraints, model_validator

HERE = Path(__file__).resolve().parent
DATA = HERE.parent / "public" / "data"
BrowserId = Annotated[UUID4, Header(alias="X-Browser-Id")]


class Stop(BaseModel):
    """Identify a catalog item even when food and attractions share an ID."""

    model_config = ConfigDict(extra="forbid")
    type: Literal["tourist", "food"]
    id: int = Field(strict=True, gt=0)


class Trip(BaseModel):
    """The order of each day's stops is the order in which they will be visited."""

    model_config = ConfigDict(extra="forbid")
    name: Annotated[str, StringConstraints(strip_whitespace=True, max_length=80)] = ""
    start_date: date
    days: list[list[Stop]] = Field(min_length=1, max_length=31)

    @model_validator(mode="after")
    def fill_name(self):
        """Provide a date-based name for omitted, blank or whitespace-only input."""
        if not self.name:
            self.name = f"Hong Kong {self.start_date.isoformat()}"
        return self


class TripUpdate(Trip):
    """Send the last version read so a stale tab cannot overwrite newer edits."""

    version: int = Field(strict=True, gt=0)


class SavedTrip(TripUpdate):
    """A persisted trip with a server-generated identifier."""

    id: UUID4


def load_catalog():
    """Read the same two JSON files as the guide and keep their composite keys."""
    return {
        (item["type"], item["id"])
        for filename in ("TouristPageData.json", "FoodPageData.json")
        for item in json.loads((DATA / filename).read_text(encoding="utf-8"))
    }


def validate_stops(trip, catalog):
    """Check every reference and reject duplicates within a single day."""
    for day in trip.days:
        seen = set()
        for stop in day:
            key = (stop.type, stop.id)
            if key not in catalog:
                raise HTTPException(422, "Unknown attraction or food.")
            if key in seen:
                raise HTTPException(422, "This stop is already on that day.")
            seen.add(key)


def insert_stops(db, trip_id, days):
    """Store the array indices so dates and stop order survive a reload."""
    db.executemany(
        "INSERT INTO stops (trip_id, day_index, position, kind, item_id) VALUES (?, ?, ?, ?, ?)",
        [
            (trip_id, index, position, stop.type, stop.id)
            for index, day in enumerate(days)
            for position, stop in enumerate(day)
        ],
    )


def check_version(db, trip_id, browser_id, version):
    """Check ownership and the revision while the write transaction holds the lock."""
    row = db.execute(
        "SELECT version FROM trips WHERE id = ? AND browser_id = ?", (trip_id, browser_id)
    ).fetchone()
    if not row:
        raise HTTPException(404, "Trip not found.")
    if row["version"] != version:
        raise HTTPException(409, "This trip changed in another tab. Reload your trips.")


def create_app(db_path: Path = HERE / "trips.sqlite3") -> FastAPI:
    """Initialize the two tables and build the FastAPI app for a chosen database."""
    app = FastAPI(title="Hong Kong Uncovered Trip Planner")
    catalog = load_catalog()

    @contextmanager
    def connect(*, write=False):
        """Commit on success, roll back failures and always close the connection."""
        with closing(sqlite3.connect(db_path)) as db, db:
            db.row_factory = sqlite3.Row
            db.execute("PRAGMA foreign_keys = ON")
            if write:
                db.execute("BEGIN IMMEDIATE")
            yield db

    with connect() as db:
        db.executescript("""
            CREATE TABLE IF NOT EXISTS trips (
                id TEXT PRIMARY KEY,
                browser_id TEXT NOT NULL,
                name TEXT NOT NULL,
                start_date TEXT NOT NULL,
                day_count INTEGER NOT NULL CHECK(day_count BETWEEN 1 AND 31),
                version INTEGER NOT NULL DEFAULT 1
            );
            CREATE INDEX IF NOT EXISTS trips_by_browser ON trips(browser_id);
            CREATE TABLE IF NOT EXISTS stops (
                trip_id TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
                day_index INTEGER NOT NULL,
                position INTEGER NOT NULL,
                kind TEXT NOT NULL CHECK(kind IN ('tourist', 'food')),
                item_id INTEGER NOT NULL,
                PRIMARY KEY(trip_id, day_index, position),
                UNIQUE(trip_id, day_index, kind, item_id)
            );
        """)

    @app.get("/api/trips")
    def list_trips(browser_id: BrowserId) -> list[SavedTrip]:
        """Reconstruct ordered plans, keeping empty trips and empty days."""
        trips = {}
        with connect() as db:
            rows = db.execute("""
                SELECT t.id, t.name, t.start_date, t.day_count, t.version,
                       s.day_index, s.kind, s.item_id
                FROM trips AS t LEFT JOIN stops AS s ON t.id = s.trip_id
                WHERE t.browser_id = ?
                ORDER BY t.rowid DESC, s.day_index, s.position
            """, (str(browser_id),))
            for row in rows:
                key = row["id"]
                if key not in trips:
                    trips[key] = {
                        "id": key, "name": row["name"], "version": row["version"],
                        "start_date": row["start_date"],
                        "days": [[] for _ in range(row["day_count"])],
                    }
                if row["day_index"] is not None:
                    day = trips[key]["days"][row["day_index"]]
                    day.append({"type": row["kind"], "id": row["item_id"]})
        return list(trips.values())

    @app.post("/api/trips", status_code=201)
    def create_trip(trip: Trip, browser_id: BrowserId) -> SavedTrip:
        """Save the trip and its initial stops together."""
        validate_stops(trip, catalog)
        key = str(uuid4())
        with connect(write=True) as db:
            db.execute("""
                INSERT INTO trips (id, browser_id, name, start_date, day_count)
                VALUES (?, ?, ?, ?, ?)
            """, (key, str(browser_id), trip.name, trip.start_date.isoformat(), len(trip.days)))
            insert_stops(db, key, trip.days)
        return SavedTrip(id=key, version=1, **trip.model_dump())

    @app.put("/api/trips/{trip_id}")
    def update_trip(trip_id: UUID4, trip: TripUpdate, browser_id: BrowserId) -> SavedTrip:
        """Replace a small itinerary atomically, including moves between days."""
        validate_stops(trip, catalog)
        key = str(trip_id)
        with connect(write=True) as db:
            check_version(db, key, str(browser_id), trip.version)
            db.execute("""
                UPDATE trips SET name = ?, start_date = ?, day_count = ?, version = version + 1
                WHERE id = ?
            """, (trip.name, trip.start_date.isoformat(), len(trip.days), key))
            db.execute("DELETE FROM stops WHERE trip_id = ?", (key,))
            insert_stops(db, key, trip.days)
        return SavedTrip(id=key, **trip.model_dump(exclude={"version"}), version=trip.version + 1)

    @app.delete("/api/trips/{trip_id}", status_code=204)
    def delete_trip(trip_id: UUID4, browser_id: BrowserId, version: Annotated[int, Query(gt=0)]):
        """Delete the owner's trip and let the foreign key cascade to its stops."""
        with connect(write=True) as db:
            check_version(db, str(trip_id), str(browser_id), version)
            db.execute("DELETE FROM trips WHERE id = ?", (str(trip_id),))

    return app
