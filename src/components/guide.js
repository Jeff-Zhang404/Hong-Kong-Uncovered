// Food and attraction IDs overlap, so always use the pair for lookups.
export function itemKey(item) {
  return item.type + ":" + item.id;
}

export function imageUrl(image) {
  if (/^https?:/.test(image.src)) return image.src;
  return import.meta.env.BASE_URL + image.src.replace(/^\/+/, "");
}

export function matchesText(item, query) {
  const text = [item.name, item.description, item.region, item.classification,
    ...(item.interests || []), ...(item.highlights || [])].join(" ").toLowerCase();
  // Keep short campus codes distinct from partial matches such as HKUST or blue.
  return query.trim().toLowerCase().split(/\s+/).every(word => {
    if (word === "hku" || word === "lu") return item.name.toLowerCase().endsWith("(" + word + ")");
    return text.includes(word);
  });
}

export const emptyFilters = {
  query: "", region: "", interest: "", classification: "", recommended: false,
  min: "", max: "", sort: "",
};

export function invalidRange({ min, max }) {
  return Number(min) < 0 || Number(max) < 0 ||
    (min !== "" && max !== "" && Number(min) > Number(max));
}

export function filterGuide(items, filters) {
  const { query, region, interest, classification, recommended, min, max, sort } = filters;
  const cost = item => Number.parseFloat(item.estimatedMinCost);
  const results = items.filter(item => {
    if (!matchesText(item, query)) return false;
    if (recommended && !item.highlyRecommended) return false;
    if (item.type === "tourist") {
      return (!region || item.region === region) && (!interest || item.interests.includes(interest));
    }
    return (!classification || item.classification === classification) &&
      (min === "" || cost(item) >= Number(min)) && (max === "" || cost(item) <= Number(max));
  });
  if (sort === "asc") results.sort((a, b) => cost(a) - cost(b));
  if (sort === "desc") results.sort((a, b) => cost(b) - cost(a));
  return results;
}
