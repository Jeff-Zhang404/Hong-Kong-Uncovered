import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { emptyFilters, filterGuide, invalidRange, itemKey } from "../src/components/guide.js";
import { dayLabel, hasStop, moveStop, resizeDays } from "../src/components/itinerary.js";
import { defaultName, directionsUrl, suggestDays, travelHint, tripStyles } from "../src/components/planner.js";
import { deleteTrip, listTrips, saveTrip } from "../src/components/tripStore.js";

const read = name => JSON.parse(readFileSync(new URL("../public/data/" + name, import.meta.url), "utf8"));
const attractions = read("TouristPageData.json");
const food = read("FoodPageData.json");
const stars = { type: "tourist", id: 1 };
const ramen = { type: "food", id: 1 };

test("shared catalog keys are unambiguous and preserve old bookmarks", () => {
  const items = [...food, ...attractions];
  assert.equal(new Set(items.map(itemKey)).size, items.length);
  assert.equal(itemKey(stars), "tourist:1");
  assert.equal(itemKey(ramen), "food:1");
  assert.equal(hasStop([stars], ramen), false);
});

test("case-insensitive keyword search combines with interest, recommendation and region", () => {
  const filters = { ...emptyFilters, query: "  STAR   avenue ", region: "Kowloon",
    interest: "Entertainment", recommended: true };
  assert.deepEqual(filterGuide(attractions, filters).map(itemKey), ["tourist:1"]);
  assert.deepEqual(filterGuide(attractions, { ...filters, region: "Others" }), []);
});

test("food prices compare numerically and include both endpoints without reordering the source", () => {
  const original = food.map(itemKey);
  const filters = { ...emptyFilters, min: "70", max: "100", sort: "asc", classification: "Staple Food" };
  assert.deepEqual(filterGuide(food, filters).map(item => item.name), ["Cart Noodles", "Ichiran Ramen"]);
  assert.deepEqual(filterGuide(food, { ...filters, min: "100", sort: "desc" }).map(itemKey), ["food:1"]);
  assert.deepEqual(food.map(itemKey), original);
  assert.equal(invalidRange({ min: "0", max: "" }), false);
  assert.equal(invalidRange({ min: "100", max: "20" }), true);
  assert.equal(invalidRange({ min: "-1", max: "5" }), true);
});

test("moving and removing stops leaves the previous plan unchanged", () => {
  const initial = [[stars, ramen], []];
  const reordered = moveStop(initial, 0, 1, 0, 0);
  assert.deepEqual(reordered, [[ramen, stars], []]);
  const moved = moveStop(reordered, 0, 0, 1);
  assert.deepEqual(moved, [[stars], [ramen]]);
  assert.deepEqual(moveStop(moved, 0, 0, null), [[], [ramen]]);
  assert.deepEqual(initial, [[stars, ramen], []]);
  assert.throws(() => moveStop([[ramen], [ramen]], 0, 0, 1), /already/);
});

test("date changes preserve the itinerary, including across year boundaries", () => {
  assert.match(dayLabel("2026-12-31", 1), /Jan 1$/);
  assert.throws(() => resizeDays([[], [stars]], 1), /later days/);
  assert.deepEqual(resizeDays([[stars], []], 1), [[stars]]);
  assert.deepEqual(resizeDays([[stars]], 3), [[stars], [], []]);
});

test("browser storage persists trips, rejects stale revisions and leaves bookmarks alone", async t => {
  const bookmarks = '["tourist:1"]';
  const storage = new Map([["savedItemsComposite", bookmarks]]);
  const old = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true, value: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) },
  });
  t.after(() => {
    if (old) Object.defineProperty(globalThis, "localStorage", old);
    else delete globalThis.localStorage;
  });
  const first = await saveTrip({ name: "Trip", days: [[stars]], start_date: "2027-01-02" });
  const renamed = await saveTrip({ ...first, name: "Weekend" });
  assert.deepEqual(await listTrips(), [renamed]);
  await assert.rejects(saveTrip(first), /another tab/);
  await assert.rejects(deleteTrip(first), /another tab/);
  await deleteTrip(renamed);
  assert.deepEqual(await listTrips(), []);
  assert.equal(storage.get("savedItemsComposite"), bookmarks);
});

const items = [...attractions, ...food];
const opts = { items, days: [[], [], []], style: "highlights", variation: 0, saved: new Set() };

test("campuses have visitor guidance and all new photos have reusable credits", () => {
  const universities = filterGuide(attractions, { ...emptyFilters, interest: "University & Campus" });
  assert.equal(universities.length, 8);
  assert.equal(attractions.length, 20);
  const polyu = universities.find(item => item.id === 14);
  assert.equal(polyu.interests.includes("Architecture"), false);
  assert.equal(filterGuide(attractions, { ...emptyFilters, query: "CityUHK" })[0].id, 17);
  for (const code of ["HKU", "CUHK", "HKUST", "PolyU", "CityU", "HKBU", "LU", "EdUHK"]) {
    const found = filterGuide(attractions, { ...emptyFilters, query: code });
    assert.equal(found.length, 1);
    assert.match(found[0].visit.url, /^https:/);
    assert.ok(found[0].transit);
  }
  const commons = items.flatMap(item => item.images).filter(img => img.src.startsWith("/images/commons/"));
  assert.equal(commons.length, 21);
  for (const {src, credit} of commons) {
    assert.match(credit.source, /^https:\/\/commons\.wikimedia\.org/);
    assert.match(credit.licenseUrl, /^https:\/\/creativecommons\.org/);
    assert.ok(credit.author && credit.title && credit.changes);
    assert.ok(readFileSync(new URL("../public" + src, import.meta.url)).length);
  }
});

test("suggested names avoid collisions while editing or creating", () => {
  const date = "2027-01-01";
  const first = defaultName(date, []);
  const trips = [{ id: "a", name: first }, { id: "b", name: first + " (2)" }];
  assert.equal(defaultName(date, trips), first + " (3)");
  assert.equal(defaultName(date, trips, "a"), first);
});

test("plans preserve manual days and never repeat or invent a stop, even for long trips", () => {
  const known = new Set(items.map(itemKey));
  for (const style of Object.keys(tripStyles)) {
    for (const length of [1, 3, 7, 31]) {
      const days = resizeDays([], length);
      if (length > 1) days[1] = [stars, ramen];
      const initial = structuredClone(days);
      const result = suggestDays({ ...opts, style, days });
      assert.deepEqual(days, initial);
      assert.equal(result.length, length);
      if (length > 1) assert.deepEqual(result[1], initial[1]);
      assert.ok(result[0].length);
      const keys = result.flat().map(itemKey);
      assert.equal(new Set(keys).size, keys.length);
      assert.ok(keys.every(key => known.has(key)));
      if (length === 31) assert.deepEqual(result[30], []);
    }
  }
});

test("five days cover all eight campuses without repeating or splitting a pair", () => {
  const all = attractions.filter(item => item.visit).map(itemKey).sort();
  for (let variation = 0; variation < 5; variation++) {
    const days = suggestDays({ ...opts, style: "campuses", days: resizeDays([], 5),
      variation, saved: new Set(["tourist:4"]) });
    const keys = days.flat().map(itemKey);
    assert.deepEqual(keys.filter(key => all.includes(key)).sort(), all);
    for (const [from, to] of [[17, 18], [15, 20], [14, 19]]) {
      const day = days.find(stops => hasStop(stops, { type: "tourist", id: from }));
      assert.ok(hasStop(day, { type: "tourist", id: to }));
    }
  }
});

test("short tours rotate through every campus, while other styles skip unrequested universities", () => {
  const all = attractions.filter(item => item.visit);
  const seen = new Set();
  for (let variation = 0; variation < 5; variation++) {
    const [day] = suggestDays({ ...opts, style: "campuses", variation, days: [[]] });
    for (const campus of all) if (hasStop(day, campus)) seen.add(campus.id);
  }
  assert.equal(seen.size, 8);
  for (const style of ["highlights", "nature"]) {
    const stops = suggestDays({ ...opts, style, days: resizeDays([], 31) }).flat();
    assert.ok(all.every(item => !hasStop(stops, item)));
  }
});

test("selected stops and bookmarks have priority", () => {
  assert.notDeepEqual(suggestDays(opts), suggestDays({ ...opts, variation: 1 }));
  const saved = new Set(["tourist:16", "food:14"]);
  const [first] = suggestDays({ ...opts, saved });
  assert.ok(hasStop(first, {type: "tourist", id: 16}));
  assert.ok(hasStop(first, {type: "food", id: 14}));
  const [pinned] = suggestDays({ ...opts, saved, pending: attractions.find(item => item.id === 13) });
  assert.ok(hasStop(pinned, {type: "tourist", id: 13}));
});

test("transit directions use the previous attraction and no personal trip data", () => {
  for (const place of attractions) {
    assert.ok(place.destination && place.transit);
    assert.equal(new URL(directionsUrl(place)).searchParams.has("origin"), false);
  }
  const from = attractions.find(item => item.id === 12);
  const to = attractions.find(item => item.id === 11);
  const url = new URL(directionsUrl(to, from));
  assert.equal(url.searchParams.get("travelmode"), "transit");
  assert.equal(url.searchParams.get("origin"), from.destination);
  assert.equal(url.searchParams.get("destination"), to.destination);
  assert.match(travelHint(to, from), /21 from Ngong Ping/);
  assert.match(travelHint(from, to), /21 from Tai O/);
  assert.match(travelHint({ id: 18 }, { id: 17 }), /Kowloon Tong/);
  assert.match(travelHint({ id: 20 }, { id: 15 }), /74K/);
  assert.match(travelHint({ id: 19 }, { id: 14 }), /Siu Hong/);
});
