import { useEffect, useState } from "react";
import { Alert, Button, Container } from "react-bootstrap";
import { useSearchParams } from "react-router-dom";
import { useData } from "../../DataContext";
import DataLoadError from "../../DataLoadError";
import { itemKey } from "../../guide";
import { hasStop, moveStop } from "../../itinerary";
import { apiMode, deleteTrip, listTrips, saveTrip } from "../../tripStore";
import DayPlan, { StopPicker } from "./DayPlan";
import TripForm from "./TripForm";
import TripSuggestions from "./TripSuggestions";
import { defaultName } from "../../planner";

export default function TripPlannerPage() {
  const { tourists, foods, loading, error, retry } = useData();
  const [params, setParams] = useSearchParams();
  const [trips, setTrips] = useState(null);
  const [selected, setSelected] = useState("");
  const [dayIndex, setDayIndex] = useState(0);
  const [action, setAction] = useState("");
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const [message, setMessage] = useState("");
  const items = [...tourists, ...foods];
  const pending = items.find(item => itemKey(item) === params.get("add"));
  const trip = trips?.find(value => value.id === selected) ?? trips?.[0];

  useEffect(() => {
    let active = true;
    listTrips().then(data => {
      if (active) setTrips(data);
    }).catch(err => {
      if (active) setFailure(err.message);
    });
    return () => { active = false; };
  }, []);

  function suggest() {
    if (trip.days.some(day => !day.length)) {
      setDraft(trip);
    } else {
      // A full itinerary is never overwritten. Offer another trip for the same dates.
      setDraft({
        name: defaultName(trip.start_date, trips),
        start_date: trip.start_date,
        days: trip.days.map(() => []),
      });
    }
  }

  function acceptSuggestion(plan) {
    const firstChange = plan.days.findIndex((day, i) => day.length && !draft.days[i].length);
    const pendingDay = pending ? plan.days.findIndex(day => hasStop(day, pending)) : -1;
    setDraft(null);
    save(plan, plan.id ? "Empty days updated." : "Itinerary created.",
      pendingDay >= 0, pendingDay >= 0 ? pendingDay : firstChange);
  }

  function selectTrip(id) {
    setSelected(id);
    setDayIndex(0);
    setAction("");
    setMessage("");
  }

  function dismiss() {
    setParams({}, { replace: true });
  }

  // Apply server responses only after a successful write. Never switch stores on errors.
  async function save(data, notice, clearPending = false, showDay) {
    setBusy(true);
    setMessage("");
    try {
      const result = await saveTrip(data);
      setTrips(data.id ? trips.map(value => value.id === result.id ? result : value) : [result, ...trips]);
      setSelected(result.id);
      setDayIndex(showDay ?? (data.id ? Math.min(dayIndex, result.days.length - 1) : 0));
      setAction("");
      setMessage(notice);
      if (clearPending) dismiss();
    } catch (err) {
      setFailure(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function removeTrip() {
    setBusy(true);
    try {
      await deleteTrip(trip);
      setTrips(trips.filter(value => value.id !== trip.id));
      selectTrip("");
      setMessage("Trip deleted.");
    } catch (err) {
      setFailure(err.message);
    } finally {
      setBusy(false);
    }
  }

  function add(item) {
    if (hasStop(trip.days[dayIndex], item)) return;
    const stop = { type: item.type, id: item.id };
    const days = trip.days.map((day, i) => i === dayIndex ? [...day, stop] : day);
    save({ ...trip, days }, item.name + " added to day " + (dayIndex + 1) + ".", item === pending);
  }

  function move(position, to, targetIndex) {
    const days = moveStop(trip.days, dayIndex, position, to, targetIndex);
    const notice = to === null ? "Stop removed." : to === dayIndex ? "Order saved." : "Moved to day " + (to + 1) + ".";
    save({ ...trip, days }, notice);
  }

  if (error) return <DataLoadError error={error} onRetry={retry} title="We couldn't load the guide." />;
  if (loading || (!trips && !failure)) return <p role="status">Loading trips…</p>;

  return (
    <Container className="hk-page planner">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
        <h1 className="mb-0">Trip Planner</h1>
        <span className="text-secondary small">{apiMode ? "Local API · SQLite" : "Stored in this browser"}</span>
      </div>
      <p className="text-secondary">Plan each day with attractions and food from the guide.</p>
      {failure && <Alert variant="danger">
        <p>{failure}</p>
        <Button variant="outline-danger" onClick={() => window.location.reload()}>Reload trips</Button>
      </Alert>}
      <div role="status" className="trip-status">{busy ? "Saving…" : message}</div>
      {draft && <TripSuggestions draft={draft} items={items} pending={pending}
        onClose={() => setDraft(null)} onSave={acceptSuggestion} />}
      {trips && <fieldset disabled={busy || Boolean(failure)}>
        {(!trip || action === "new" || action === "edit") ? (
          <section className="hk-panel trip-start">
            <div>
              <h2 className="h4 mb-3">{action === "edit" ? "Edit trip" : "New trip"}</h2>
              {pending && <p>Choose a day for <strong>{pending.name}</strong> after saving your trip.</p>}
              <TripForm trips={trips} onGenerate={setDraft} trip={action === "edit" ? trip : null} busy={busy}
                onSave={data => save(data, data.id ? "Trip updated." : "Trip created.")}
                onCancel={trip ? () => setAction("") : null} />
            </div>
            <img alt="Victoria Harbour" src={import.meta.env.BASE_URL + "images/Victoria_Harbour_noon.jpg"} />
          </section>
        ) : <>
          <div className="hk-panel trip-toolbar">
            <label>My trips
              <select className="form-select" aria-label="My trips" value={trip.id} onChange={e => selectTrip(e.target.value)}>
                {trips.map(value => <option key={value.id} value={value.id}>{value.name}{!value.name.includes(value.start_date) && " · " + value.start_date}</option>)}
              </select>
            </label>
            <Button variant="hk" onClick={() => setAction("new")}>New trip</Button>
            <Button variant="outline-danger" onClick={suggest}>Generate itinerary</Button>
            <Button variant="outline-secondary" onClick={() => setAction("edit")}>Edit trip</Button>
            <Button variant="outline-danger" onClick={() => setAction("delete")}>Delete trip</Button>
          </div>
          {action === "delete" ? <Alert variant="warning" className="mt-3">
            <p>Delete <strong>{trip.name}</strong> and all its stops? This cannot be undone.</p>
            <Button variant="danger" onClick={removeTrip}>Confirm deletion</Button>{" "}
            <Button variant="outline-secondary" onClick={() => setAction("")}>Cancel</Button>
          </Alert> :
            <div className="planner-grid">
              <DayPlan items={items} trip={trip} dayIndex={dayIndex} setDayIndex={setDayIndex}
                onMove={move} pending={pending} onAdd={add} dismiss={dismiss} />
              <StopPicker items={items} day={trip.days[dayIndex]} onAdd={add} />
            </div>}
        </>}
      </fieldset>}
    </Container>
  );
}
