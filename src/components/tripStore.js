// Only the planner switches storage modes. Bookmarks always stay in this browser.
export const apiMode = import.meta.env?.MODE === "api";
const TRIPS = "hk.trips.v1";
const BROWSER = "hk.browser.v1";

function browserId() {
  let value = localStorage.getItem(BROWSER);
  if (!value) {
    value = crypto.randomUUID();
    localStorage.setItem(BROWSER, value);
  }
  return value;
}

async function request(method, path = "", data) {
  const response = await fetch("/api/trips" + path, {
    method,
    headers: { "Content-Type": "application/json", "X-Browser-Id": browserId() },
    body: data ? JSON.stringify(data) : undefined,
  });
  if (response.status === 204) return;
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) {
    if (typeof result?.detail === "string") throw new Error(result.detail);
    if (response.status === 422) throw new Error("Check your trip details and try again.");
    throw new Error("Could not reach the Trip Planner API. Check that FastAPI is running.");
  }
  return result;
}

function readLocal() {
  const trips = JSON.parse(localStorage.getItem(TRIPS) ?? "[]");
  if (!Array.isArray(trips)) throw new Error("Could not read your trips.");
  return trips;
}

function checkVersion(trips, trip) {
  const current = trips.find(value => value.id === trip.id);
  if (!current || current.version !== trip.version) {
    throw new Error("This trip changed in another tab. Reload your trips.");
  }
}

export async function listTrips() {
  return apiMode ? request("GET") : readLocal();
}

export async function saveTrip({ id, version, name, start_date, days }) {
  const data = { name, start_date, days };
  if (apiMode) {
    return id ? request("PUT", "/" + id, { ...data, version }) : request("POST", "", data);
  }

  const trips = readLocal();
  if (id) checkVersion(trips, { id, version });
  const saved = { ...data, id: id || crypto.randomUUID(), version: (version || 0) + 1 };
  const next = id ? trips.map(trip => trip.id === id ? saved : trip) : [saved, ...trips];
  localStorage.setItem(TRIPS, JSON.stringify(next));
  return saved;
}

export async function deleteTrip(trip) {
  if (apiMode) return request("DELETE", "/" + trip.id + "?version=" + trip.version);
  const trips = readLocal();
  checkVersion(trips, trip);
  localStorage.setItem(TRIPS, JSON.stringify(trips.filter(value => value.id !== trip.id)));
}
