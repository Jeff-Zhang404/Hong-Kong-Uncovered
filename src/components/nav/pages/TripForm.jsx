import { useState } from "react";
import { Button } from "react-bootstrap";
import { defaultName } from "../../planner";
import { resizeDays } from "../../itinerary";

function today() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export default function TripForm({ trip, trips, onSave, onGenerate, onCancel, busy }) {
  const [name, setName] = useState(trip?.name ?? "");
  const [start, setStart] = useState(trip?.start_date ?? today);
  const [count, setCount] = useState(trip?.days.length ?? 3);
  const [warning, setWarning] = useState("");

  const suggested = defaultName(start, trips, trip?.id);

  function submit(event) {
    event.preventDefault();
    try {
      const days = resizeDays(trip?.days ?? [], Number(count));
      setWarning("");
      const draft = { ...trip, name: name.trim() || suggested, start_date: start, days };
      if (event.nativeEvent.submitter?.value === "plan") onGenerate(draft);
      else onSave(draft);
    } catch (error) {
      setWarning(error.message);
    }
  }

  return (
    <form onSubmit={submit} className="trip-form">
      <fieldset disabled={busy}>
        <label className="w-100">Trip name <span className="text-secondary fw-normal">(optional)</span>
          <input className="form-control" value={name} maxLength={80} aria-label="Trip name"
            placeholder={suggested} onChange={e => setName(e.target.value)} />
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
        <div className="d-flex flex-wrap gap-2">
          <Button variant="hk" type="submit">{trip ? "Save changes" : "Create trip"}</Button>
          {!trip && <Button variant="outline-danger" type="submit" value="plan">Generate itinerary</Button>}
          {onCancel && <Button variant="outline-secondary" onClick={onCancel}>Cancel</Button>}
        </div>
      </fieldset>
    </form>
  );
}
