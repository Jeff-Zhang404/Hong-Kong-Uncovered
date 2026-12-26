import { VisitInfo } from "./VisitInfo";
import { useState } from "react";
import { dayLabel, hasStop } from "../../itinerary";
import { imageUrl, itemKey, matchesText } from "../../guide";
import { useSavedComposite } from "../../SavedCompositeContext";

function Place({ item }) {
  return <>
    <img className="place-image" src={imageUrl(item.images[0])} loading="lazy" alt="" />
    <div className="place-text">
      <strong>{item.name}</strong>
      <div className="small text-secondary">{item.region || item.classification}</div>
    </div>
  </>;
}

export function StopPicker({ items, day, onAdd }) {
  const { saved } = useSavedComposite();
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const matches = items.filter(item =>
    (filter === "all" || (filter === "campuses" && item.visit) || item.type === filter || (filter === "saved" && saved.has(itemKey(item)))) &&
    matchesText(item, query)
  );

  return (
    <section className="hk-panel picker">
      <h2 className="h5">Add a stop</h2>
      <input className="form-control my-2" aria-label="Search stops" type="search"
        placeholder="Search the guide" value={query} onChange={e => setQuery(e.target.value)} />
      <select className="form-select" value={filter} onChange={e => setFilter(e.target.value)} aria-label="Show stops">
        <option value="all">All attractions and food</option>
        <option value="saved">My bookmarks</option>
        <option value="tourist">Attractions</option>
        <option value="campuses">Universities</option>
        <option value="food">Food</option>
      </select>
      <div className="place-list">
        {matches.map(item => {
          const added = hasStop(day, item);
          return <div key={itemKey(item)} className="place">
            <Place item={item} />
            <button className="btn btn-sm btn-outline-danger" disabled={added}
              aria-label={(added ? "Added " : "Add ") + item.name} onClick={() => onAdd(item)}>
              {added ? "Added" : "+ Add"}
            </button>
          </div>;
        })}
        {!matches.length && <p className="text-secondary my-3">No stops match. Try a different search or category.</p>}
      </div>
    </section>
  );
}

export default function DayPlan({ items, trip, dayIndex, setDayIndex, onMove, pending, onAdd, dismiss }) {
  const day = trip.days[dayIndex];
  const places = day.map(stop => items.find(item => itemKey(item) === itemKey(stop)));
  return (
    <section className="hk-panel schedule">
      <div className="day-strip" role="group" aria-label="Trip days">
        {trip.days.map((_, i) => (
          <button key={i} type="button" aria-pressed={i === dayIndex} onClick={() => setDayIndex(i)}>
            <strong>Day {i + 1}</strong>
            <small>{dayLabel(trip.start_date, i)}</small>
          </button>
        ))}
      </div>
      <h2 className="h5 mt-4">Day {dayIndex + 1} · {dayLabel(trip.start_date, dayIndex)}</h2>
      {pending && <div className="pending-stop">
        <strong>{pending.name}</strong>
        <div className="d-flex gap-2 mt-2">
          <button className="btn btn-sm btn-hk" disabled={hasStop(day, pending)} onClick={() => onAdd(pending)}>
            {hasStop(day, pending) ? "Already on this day" : "Add to day " + (dayIndex + 1)}
          </button>
          <button className="btn btn-sm btn-outline-secondary" onClick={dismiss}>Dismiss</button>
        </div>
      </div>}
      {!day.length && <div className="empty-day">
        <h3 className="h6">No stops yet</h3>
        <p className="text-secondary mb-0">Use “Add a stop” to choose from the guide or your bookmarks.</p>
      </div>}
      <ol className="list-unstyled mb-0">
        {day.map((stop, i) => {
          const item = places[i];
          const previous = places.slice(0, i).findLast(place => place?.destination);
          const name = item?.name || "Unavailable stop";
          return <li key={itemKey(stop)} className="trip-stop">
            <div className="place">
              <span className="stop-number">{i + 1}</span>
              {item ? <Place item={item} /> : <span>{name}</span>}
            </div>
            <VisitInfo item={item} previous={previous} />
            <div className="stop-actions">
              <button className="btn btn-sm btn-outline-secondary" aria-label={"Move " + name + " up"}
                disabled={!i} onClick={() => onMove(i, dayIndex, i - 1)}>↑</button>
              <button className="btn btn-sm btn-outline-secondary" aria-label={"Move " + name + " down"}
                disabled={i === day.length - 1} onClick={() => onMove(i, dayIndex, i + 1)}>↓</button>
              {trip.days.length > 1 && <select className="form-select form-select-sm w-auto"
                value={dayIndex} aria-label={"Day for " + name} onChange={e => onMove(i, Number(e.target.value))}>
                {trip.days.map((other, j) => (
                  <option key={j} value={j} disabled={j !== dayIndex && hasStop(other, stop)}>Day {j + 1}</option>
                ))}
              </select>}
              <button className="btn btn-sm btn-link text-danger" aria-label={"Remove " + name}
                onClick={() => onMove(i, null)}>Remove</button>
            </div>
          </li>;
        })}
      </ol>
      {places.some(place => place?.destination) && <p className="small text-secondary mb-0">
        Directions open in Google Maps between attractions. Food ideas have no fixed address.
        Check service times for your travel date.
      </p>}
    </section>
  );
}
