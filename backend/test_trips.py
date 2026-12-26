"""Exercise the local HTTP API against a fresh SQLite file for each test."""

import sqlite3
import unittest
from contextlib import closing
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
from uuid import uuid4

from fastapi.testclient import TestClient

from backend.main import create_app

STARS = {"type": "tourist", "id": 1}
RAMEN = {"type": "food", "id": 1}
PLAN = {"name": "Weekend", "start_date": "2027-01-02", "days": [[STARS, RAMEN], []]}


class TripTests(unittest.TestCase):
    def setUp(self):
        """Give each test its own database and anonymous browser."""
        folder = TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.db = Path(folder.name) / "test.sqlite3"
        self.headers = {"X-Browser-Id": str(uuid4())}
        self.client = TestClient(create_app(self.db), headers=self.headers)
        self.addCleanup(self.client.close)

    def create(self, data=PLAN):
        """Create a valid trip and return the saved version."""
        response = self.client.post("/api/trips", json=data)
        self.assertEqual(response.status_code, 201, response.text)
        return response.json()

    def test_create_and_restart(self):
        """Read both kinds of stop with ID 1 and preserve empty days and plans."""
        weekend = self.create()
        empty = self.create({**PLAN, "name": "  Later  ", "days": [[], []]})
        self.assertEqual(empty["name"], "Later")
        with TestClient(create_app(self.db), headers=self.headers) as reopened:
            self.assertEqual(reopened.get("/api/trips").json(), [empty, weekend])

    def test_move_reorder_and_remove(self):
        """Replace a plan and check the order after a fresh database read."""
        url = "/api/trips/" + self.create()["id"]
        for version, days in enumerate(([[RAMEN, STARS], []], [[RAMEN], [STARS]], [[], [STARS]]), 1):
            update = {**PLAN, "name": "Harbour", "days": days, "version": version}
            result = self.client.put(url, json=update)
            self.assertEqual(result.status_code, 200)
            saved = self.client.get("/api/trips").json()[0]
            self.assertEqual(saved, result.json())
            self.assertEqual(saved["days"], days)
            self.assertEqual(saved["version"], version + 1)

    def test_delete_cascade(self):
        """Removing one trip clears only its own child rows."""
        keep = self.create()
        url = "/api/trips/" + self.create()["id"]
        self.assertEqual(self.client.delete(url + "?version=1").status_code, 204)
        self.assertEqual(self.client.delete(url + "?version=1").status_code, 404)
        with closing(sqlite3.connect(self.db)) as db:
            self.assertEqual(db.execute("SELECT DISTINCT trip_id FROM stops").fetchall(), [(keep["id"],)])

    def test_browser_isolation(self):
        """A second browser cannot list, update or delete another browser's trip."""
        url = "/api/trips/" + self.create()["id"]
        other = {"X-Browser-Id": str(uuid4())}
        self.assertEqual(self.client.get("/api/trips", headers=other).json(), [])
        result = self.client.put(url, json={**PLAN, "version": 1}, headers=other)
        self.assertEqual(result.status_code, 404)
        self.assertEqual(self.client.delete(url + "?version=1", headers=other).status_code, 404)
        self.assertEqual(len(self.client.get("/api/trips").json()), 1)

    def test_invalid_browser(self):
        """Require an ID in the expected UUID format."""
        with TestClient(self.client.app) as client:
            self.assertEqual(client.get("/api/trips").status_code, 422)
            self.assertEqual(client.get("/api/trips", headers={"X-Browser-Id": "bad"}).status_code, 422)

    def test_optional_name_and_new_stops(self):
        """Blank and omitted names work with both campus and food references."""
        data = {
            "start_date": "2027-01-02",
            "days": [
                [{"type": "tourist", "id": 17}, {"type": "tourist", "id": 18}],
                [{"type": "tourist", "id": 19}, {"type": "food", "id": 17}],
                [{"type": "tourist", "id": 20}],
            ],
        }
        trip = self.create(data)
        self.assertEqual(trip["name"], "Hong Kong 2027-01-02")
        update = {**data, "name": "   ", "version": 1, "start_date": "2027-02-03"}
        result = self.client.put("/api/trips/" + trip["id"], json=update)
        self.assertEqual(result.json()["name"], "Hong Kong 2027-02-03")
        self.assertEqual(self.client.get("/api/trips").json()[0]["days"], data["days"])

    def test_validation(self):
        """Reject invalid dates, day counts, unknown keys and duplicate stops."""
        for invalid in [
            {"name": "X" * 81}, {"start_date": "2027-02-29"},
            {"days": []}, {"days": [[]] * 32}, {"days": [[RAMEN, RAMEN]]},
            {"days": [[{"type": "tourist", "id": 9999}]]},
            {"days": [[{"type": "other", "id": 1}]]},
        ]:
            with self.subTest(invalid=invalid):
                result = self.client.post("/api/trips", json={**PLAN, **invalid})
                self.assertEqual(result.status_code, 422)
        self.assertEqual(self.client.get("/api/trips").json(), [])
        self.create({**PLAN, "days": [[RAMEN], [RAMEN]]})

    def test_stale_write(self):
        """An outdated tab must reload before it can update or delete."""
        url = "/api/trips/" + self.create()["id"]
        change = {**PLAN, "version": 1, "name": "New"}
        self.assertEqual(self.client.put(url, json=change).status_code, 200)
        self.assertEqual(self.client.put(url, json={**PLAN, "version": 1}).status_code, 409)
        self.assertEqual(self.client.delete(url + "?version=1").status_code, 409)
        self.assertEqual(self.client.get("/api/trips").json()[0]["name"], "New")

    def test_failed_update_rolls_back(self):
        """Simulate an insertion failure after the previous stops have been deleted."""
        original = self.create()
        with patch("backend.main.insert_stops", side_effect=sqlite3.IntegrityError):
            with self.assertRaises(sqlite3.IntegrityError):
                self.client.put("/api/trips/" + original["id"], json={**PLAN, "name": "New", "version": 1})
        self.assertEqual(self.client.get("/api/trips").json(), [original])
