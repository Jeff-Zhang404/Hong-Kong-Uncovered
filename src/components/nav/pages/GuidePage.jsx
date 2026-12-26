import { useState } from "react";
import { Container, Form } from "react-bootstrap";
import { Link } from "react-router-dom";
import { useData } from "../../DataContext";
import { useSavedComposite } from "../../SavedCompositeContext";
import { emptyFilters, filterGuide, invalidRange, itemKey } from "../../guide";
import DataLoadError from "../../DataLoadError";
import GuideCard from "./GuideCard";

function FilterSelect({ label, choices, ...props }) {
  return <label>{label}
    <select className="form-select" aria-label={label} {...props}>
      <option value="">All</option>
      {[...new Set(choices)].sort().map(value => <option key={value}>{value}</option>)}
    </select>
  </label>;
}

export default function GuidePage({ type, bookmarks = false }) {
  const { tourists, foods, loading, error, retry } = useData();
  const { saved } = useSavedComposite();
  const [filters, setFilters] = useState(emptyFilters);
  const food = type === "food";
  const catalog = food ? foods : tourists;
  const items = bookmarks ? catalog.filter(item => saved.has(itemKey(item))) : catalog;
  const invalid = food && invalidRange(filters);
  const results = invalid ? [] : filterGuide(items, filters);
  const campuses = items.filter(item => item.visit);
  const universityOnly = filters.interest === "University & Campus";
  const title = food ? "Food" : "Tourist Attractions";

  function field(key) {
    return { value: filters[key], onChange: event => setFilters({ ...filters, [key]: event.target.value }) };
  }

  if (loading) return <p role="status">Loading the guide…</p>;
  if (error) return <DataLoadError error={error} onRetry={retry} title="We couldn't load the guide." />;

  return (
    <Container className="hk-page">
      {!bookmarks && <>
        <h1>{title}</h1>
        <p className="text-secondary">{food
          ? "Filter by the estimated minimum cost per item in Hong Kong dollars."
          : "Find a place to visit by region, interest or name."}</p>
      </>}
      {items.length === 0 ? (
        <div className="hk-panel text-center py-5">
          <p>No saved {food ? "food" : "attractions"} yet.</p>
          <Link className="btn btn-hk" to={"/" + type}>Explore {title}</Link>
        </div>
      ) : <>
        <div role="search" aria-label={"Filter " + title} className="hk-panel mb-4">
          {campuses.length > 0 && <div className="d-flex flex-wrap gap-2 mb-3" role="group" aria-label="Attraction type">
            <button type="button" className={"btn btn-sm " + (!universityOnly ? "btn-hk" : "btn-outline-secondary")}
              aria-pressed={!universityOnly} onClick={() => setFilters(emptyFilters)}>All attractions</button>
            <button type="button" className={"btn btn-sm " + (universityOnly ? "btn-hk" : "btn-outline-secondary")}
              aria-pressed={universityOnly} onClick={() => setFilters({ ...emptyFilters, interest: "University & Campus" })}>
              Universities ({campuses.length})
            </button>
          </div>}
          <div className="guide-fields">
            <label className="search-field">Search
              <input className="form-control" type="search" placeholder={food ? "Noodles, milk tea…" : "Victoria Peak, Kowloon…"} {...field("query")} />
            </label>
            {food ? <>
              <FilterSelect label="Classification" choices={catalog.map(item => item.classification)} {...field("classification")} />
              <label className="price-field">Min (HKD)<input className="form-control" type="number" min="0" step="any" placeholder="0" {...field("min")} /></label>
              <label className="price-field">Max (HKD)<input className="form-control" type="number" min="0" step="any" placeholder="Any" {...field("max")} /></label>
              <label>Sort by price
                <select className="form-select" aria-label="Sort by price" {...field("sort")}>
                  <option value="">Default</option>
                  <option value="asc">Low to high</option>
                  <option value="desc">High to low</option>
                </select>
              </label>
            </> : <>
              <FilterSelect label="Region" choices={catalog.map(item => item.region)} {...field("region")} />
              <FilterSelect label="Interest" choices={catalog.flatMap(item => item.interests)} {...field("interest")} />
            </>}
          </div>
          <div className="d-flex flex-wrap align-items-center gap-3 mt-3">
            <Form.Check id="recommended" label="Highly recommended only" checked={filters.recommended}
              onChange={event => setFilters({ ...filters, recommended: event.target.checked })} />
            <button className="btn btn-sm btn-outline-secondary" onClick={() => setFilters(emptyFilters)}>Clear Filters</button>
            {!invalid && <span className="ms-auto text-secondary" role="status">{results.length} of {items.length} {food ? "food items" : "attractions"}</span>}
          </div>
          {invalid && <p className="text-danger mb-0 mt-2" role="alert">Use nonnegative prices with the minimum no higher than the maximum.</p>}
        </div>
        {!invalid && results.length === 0 && <p>No matches. Try a different search or clear the filters.</p>}
        <div className="guide-grid">
          {results.map(item => <GuideCard key={itemKey(item)} item={item} />)}
        </div>
      </>}
    </Container>
  );
}
