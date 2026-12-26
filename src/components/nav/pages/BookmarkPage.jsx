import { Container } from "react-bootstrap";
import { Link, useSearchParams } from "react-router-dom";
import { useData } from "../../DataContext";
import { useSavedComposite } from "../../SavedCompositeContext";
import { itemKey } from "../../guide";
import GuidePage from "./GuidePage";

export default function BookmarkPage() {
  const [params] = useSearchParams();
  const type = params.get("type") === "food" ? "food" : "tourist";
  const { tourists, foods } = useData();
  const { saved } = useSavedComposite();
  const count = items => items.filter(item => saved.has(itemKey(item))).length;

  return <>
    <Container className="hk-page pb-0">
      <h1>Bookmarks</h1>
      <p className="text-secondary">Saved in this browser. Removing a bookmark keeps your trips intact.</p>
      <nav className="d-flex gap-2 flex-wrap" aria-label="Saved categories">
        <Link to="/bookmark" aria-current={type === "tourist" ? "page" : undefined}
          className={"btn " + (type === "tourist" ? "btn-hk" : "btn-outline-secondary")}>Attractions ({count(tourists)})</Link>
        <Link to="/bookmark?type=food" aria-current={type === "food" ? "page" : undefined}
          className={"btn " + (type === "food" ? "btn-hk" : "btn-outline-secondary")}>Food ({count(foods)})</Link>
      </nav>
    </Container>
    <GuidePage key={type} type={type} bookmarks />
  </>;
}
