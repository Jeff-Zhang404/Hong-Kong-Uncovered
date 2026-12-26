import { useState } from "react";
import { Button } from "react-bootstrap";
import { resizeDays } from "../../itinerary";

function today() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export default function TripForm({ trip, onSave, onCancel, busy }) {
  const [name, setName] = useState(trip?.name ?? "");
  const [start, setStart] = useState(trip?.start_date ?? today);
  const [count, setCount] = useState(trip?.days.length ?? 3);
  const [warning, setWarning] = useState("");

  function submit(event) {
    event.preventDefault();
    if (!name.trim()) return setWarning("Enter a trip name.");
    try {
      const days = resizeDays(trip?.days ?? [], Number(count));
      onSave({ ...trip, name: name.trim(), start_date: start, days });
    } catch (error) {
      setWarning(error.message);
    }
  }

  return (
    <form onSubmit={submit} className="trip-form">
      <fieldset disabled={busy}>
        <label className="w-100">Trip name
          <input className="form-control" value={name} maxLength={80} required
            placeholder="Hong Kong weekend" onChange={e => setName(e.target.value)} />
        </label>
        <div className="d-flex flex-wrap gap-3 my-3">
          <label className="flex-grow-1">Start date
            <input className="form-control" type="date" required max="9999-12-31" min="0001-01-01"
              value={start} onChange={e => setStart(e.target.value)} />
          </label>
          <label>Days
            <input className="form-control" type="number" required min="1" max="31"
              value={count} onChange={e => setCount(e.target.value)} />
          </label>
        </div>
        {warning && <p role="alert" className="text-danger">{warning}</p>}
        <div className="d-flex gap-2">
          <Button variant="hk" type="submit">{trip ? "Save changes" : "Create trip"}</Button>
          {onCancel && <Button variant="outline-secondary" onClick={onCancel}>Cancel</Button>}
        </div>
      </fieldset>
    </form>
  );
}
