import { useState } from "react";
import { Button, Modal } from "react-bootstrap";
import { dayLabel } from "../../itinerary";
import { imageUrl, itemKey } from "../../guide";
import { useSavedComposite } from "../../SavedCompositeContext";
import { campusTourDays, suggestDays, tripStyles } from "../../planner";
import { CampusNotice } from "./VisitInfo";

export default function TripSuggestions({ draft, items, pending, onSave, onClose }) {
  const { saved } = useSavedComposite();
  const [style, setStyle] = useState(pending?.visit ? "campuses" : "highlights");
  const [variation, setVariation] = useState(0);
  const days = suggestDays({ days: draft.days, items, saved, style, variation, pending });
  const catalog = new Map(items.map(item => [itemKey(item), item]));
  const scheduled = new Set(days.flat().map(itemKey));
  const campuses = items.filter(item => item.visit);
  const visited = campuses.filter(item => scheduled.has(itemKey(item))).length;
  const changed = days.some((day, i) => day.length && !draft.days[i].length);

  return (
    <Modal show onHide={onClose} size="lg" centered scrollable aria-labelledby="suggest-title">
      <Modal.Header closeButton>
        <Modal.Title id="suggest-title">Preview itinerary</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <div className="d-flex flex-wrap gap-2 justify-content-between align-items-center mb-2">
          <select className="form-select w-auto" aria-label="Trip style" value={style}
            onChange={event => { setStyle(event.target.value); setVariation(0); }}>
            {Object.entries(tripStyles).map(([key, label]) => <option value={key} key={key}>{label}</option>)}
          </select>
          <Button variant="outline-secondary" onClick={() => setVariation(variation + 1)}>Try another</Button>
        </div>
        <p className="small text-secondary">
          {draft.id ? "Only empty days will change." : "This will create a new trip."} Your bookmarks help shape the route.
          Food suggestions are dishes to look for along the way. Check visiting hours before you go.
        </p>
        {style === "campuses" && <p className="small mb-2" role="status">
          <strong>{visited} of {campuses.length} universities</strong>
          {visited < campuses.length && !draft.id && days.length < campusTourDays && !pending &&
            <> · Set Days to {campusTourDays} for the full tour.</>}
        </p>}
        {days.map((day, i) => {
          const places = day.map(stop => catalog.get(itemKey(stop))).filter(Boolean);
          const first = places[0];
          return <section key={i} className="suggest-day">
            {first && <img src={imageUrl(first.images[0])} alt="" />}
            <div>
              <h3 className="h6">Day {i + 1} · {dayLabel(draft.start_date, i)}
                {draft.days[i].length > 0 && <span className="text-secondary"> · Unchanged</span>}
              </h3>
              {places.length ? places.map(place => place.name).join(" → ") : "Free day · Add your own stops"}
              {places.filter(place => place.visit).map(place => (
                <CampusNotice key={place.id} item={place} />
              ))}
            </div>
          </section>;
        })}
        {!changed && <p role="status">No more stops for this style. Try a different trip style.</p>}
      </Modal.Body>
      <Modal.Footer>
        <Button variant="outline-secondary" onClick={onClose}>Cancel</Button>
        <Button variant="hk" disabled={!changed} onClick={() => onSave({ ...draft, days })}>
          {draft.id ? "Fill empty days" : "Save as new trip"}
        </Button>
      </Modal.Footer>
    </Modal>
  );
}
