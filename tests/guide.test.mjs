import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { emptyFilters, filterGuide, invalidRange, itemKey } from "../src/components/guide.js";
import { dayLabel, hasStop, moveStop, resizeDays } from "../src/components/itinerary.js";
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
