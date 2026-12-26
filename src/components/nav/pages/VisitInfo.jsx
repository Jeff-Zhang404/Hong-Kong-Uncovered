import { directionsUrl, travelHint } from "../../planner";

export function CampusNotice({ item }) {
  if (!item.visit) return null;
  return <div className="campus-note small">
    <strong>{item.name.match(/\(([^)]+)\)$/)?.[1]} visitor access</strong> · {item.visit.note}{" "}
    <a href={item.visit.url} target="_blank" rel="noreferrer">Visitor guide</a>
    {item.visit.accessUrl && <> · <a href={item.visit.accessUrl} target="_blank" rel="noreferrer">Entry rules</a></>}
  </div>;
}

export function VisitInfo({ item, previous }) {
  if (!item?.destination) return null;
  return <>
    <div className="travel-note small">
      <div>{travelHint(item, previous)}</div>
      <a href={directionsUrl(item, previous)} target="_blank" rel="noreferrer">
        {previous ? "Transit from " + previous.name : "Get transit directions"} ↗
      </a>
    </div>
    <CampusNotice item={item} />
  </>;
}
