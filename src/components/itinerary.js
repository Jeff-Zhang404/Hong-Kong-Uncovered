import { itemKey } from "./guide.js";

// Treat the entered calendar date as a date, independent of the browser's time zone.
export function dayLabel(start, offset) {
  const date = new Date(start + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toLocaleDateString("en-US", {
    timeZone: "UTC", weekday: "short", month: "short", day: "numeric",
  });
}

export function resizeDays(days, count) {
  if (days.slice(count).some(day => day.length > 0)) {
    throw new Error("Move or remove the stops on later days before shortening the trip.");
  }
  return Array.from({ length: count }, (_, i) => days[i] ?? []);
}

export function hasStop(day, item) {
  return day.some(stop => itemKey(stop) === itemKey(item));
}

// Make a new itinerary so failed saves leave the displayed trip untouched.
export function moveStop(days, from, position, to, targetIndex) {
  const next = days.map(day => [...day]);
  const [stop] = next[from].splice(position, 1);
  if (to !== null) {
    if (hasStop(next[to], stop)) throw new Error("This stop is already on that day.");
    next[to].splice(targetIndex ?? next[to].length, 0, stop);
  }
  return next;
}
