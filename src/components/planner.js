import { itemKey } from "./guide.js";

export function defaultName(start, trips, currentId) {
  const base = "Hong Kong " + start;
  const names = new Set(trips.filter(t => t.id !== currentId).map(t => t.name));
  let name = base;
  for (let n = 2; names.has(name); n++) name = base + " (" + n + ")";
  return name;
}

// Each list follows a local corridor. IDs refer to TouristPageData.json.
// Campus visits have their own routes so we can warn about access restrictions.
const routes = [
  [1, 9, 3],  // Tsim Sha Tsui to Central by ferry
  [6, 7, 2],  // Central parks and The Peak
  [12, 11],   // Ngong Ping to Tai O
  [5, 16],    // Wong Tai Sin to Clear Water Bay via Diamond Hill
  [10, 13],   // Central tram and HKU
  [14, 19],   // PolyU to Lingnan on the Tuen Ma line
  [15, 20],   // CUHK to Tai Po Market and the EdUHK bus
  [17, 18],   // CityU and HKBU in Kowloon Tong
  [4],        // Disneyland
  [8],        // Tai Tong
];

export const tripStyles = {
  highlights: "City highlights",
  campuses: "University visits",
  nature: "Nature & views",
};

const priorities = {
  highlights: [1, 6, 12, 5, 10, 4, 8],
  campuses: [17, 15, 14, 10, 5],
  nature: [12, 8, 6, 1],
};

export const campusTourDays = priorities.campuses.length;

// Keep full days intact. Split longer routes only if there are more days than routes.
export function suggestDays({ days, items, saved, style, variation, pending }) {
  const used = new Set(days.flat().map(itemKey));
  const available = items.filter(item => !used.has(itemKey(item)));
  const places = available.filter(item => item.type === "tourist");
  const wantsCampus = style === "campuses";
  const selected = new Set(places.filter(item =>
    wantsCampus || !item.visit || saved.has(itemKey(item)) || item === pending
  ).map(item => item.id));

  const campusIds = new Set(places.filter(item => item.visit).map(item => item.id));
  const order = priorities[style];
  const groups = routes.map(route => {
    const ids = route.filter(id => selected.has(id));
    const index = order.indexOf(route[0]);
    const priority = index < 0 ? order.length : (index + order.length - variation % order.length) % order.length;
    const hasPending = pending?.type === "tourist" && ids.includes(pending.id);
    const bookmarked = ids.some(id => saved.has("tourist:" + id));
    const campusDay = wantsCampus && ids.some(id => campusIds.has(id));
    return { ids, priority, hasPending, campusDay, bookmarked };
  }).filter(group => group.ids.length);
  groups.sort((a, b) => Number(b.hasPending) - Number(a.hasPending) ||
    Number(b.campusDay) - Number(a.campusDay) ||
    Number(b.bookmarked) - Number(a.bookmarked) || a.priority - b.priority);

  const plans = groups.map(group => group.ids);
  const freeDays = days.filter(day => !day.length).length;
  while (plans.length < freeDays) {
    const i = plans.findLastIndex(group => group.length > 1);
    if (i < 0) break;
    plans.splice(i + 1, 0, [plans[i].pop()]);
  }

  // Foods are ideas, not restaurants. Never use them as navigation endpoints.
  const foods = available.filter(item => item.type === "food");
  const localPicks = new Set([14, 12, 17, 13, 16, 15]); // Wonton noodles, tarts and other local dishes.
  foods.sort((a, b) => Number(localPicks.has(b.id)) - Number(localPicks.has(a.id)));
  const offset = variation % (foods.length || 1);
  const menu = [...foods.slice(offset), ...foods.slice(0, offset)];
  const score = item => item === pending ? 2 : Number(saved.has(itemKey(item)));
  menu.sort((a, b) => score(b) - score(a));

  return days.map(day => {
    if (day.length || !plans.length) return day;
    const stops = plans.shift().map(id => ({ type: "tourist", id }));
    const food = menu.shift();
    if (food) stops.splice(1, 0, { type: "food", id: food.id });
    return stops;
  });
}

export function directionsUrl(place, previous) {
  const params = new URLSearchParams({ api: "1", destination: place.destination, travelmode: "transit" });
  if (previous) params.set("origin", previous.destination);
  return "https://www.google.com/maps/dir/?" + params;
}

// These connections are specific to the order of the two stops.
export function travelHint(place, previous) {
  const pair = previous?.id + "-" + place.id;
  const connections = {
    "1-9": "Walk west along the waterfront to the Star Ferry pier.",
    "9-3": "Take the Star Ferry to Central Pier 7, then walk to the harbourfront.",
    "12-11": "Take New Lantao Bus 21 from Ngong Ping to Tai O.",
    "11-12": "Take New Lantao Bus 21 from Tai O to Ngong Ping.",
    "14-15": "Take the East Rail line from Hung Hom to University.",
    "15-14": "Take the East Rail line to Hung Hom, then follow the footbridge at exit A1.",
    "17-18": "Walk back through Festival Walk to Kowloon Tong MTR. From exit A2, follow Waterloo Road to Junction Road for Shaw Campus.",
    "18-17": "Return to Kowloon Tong MTR and follow the CityU signs through Festival Walk at exit C.",
    "15-20": "Take the East Rail line from University to Tai Po Market, then a 74K bus serving EdUHK.",
    "20-15": "Take the 74K to Tai Po Market, then the East Rail line to University.",
    "14-19": "Take the Tuen Ma line from Hung Hom to Siu Hong, then walk from exit F to Lingnan.",
    "19-14": "Take the Tuen Ma line from Siu Hong to Hung Hom and use the footbridge at exit A1.",
    "5-16": "Take the MTR to Diamond Hill, then KMB 91 or 91M to HKUST North Gate.",
  };
  return connections[pair] || place.transit;
}
