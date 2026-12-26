import { VisitInfo } from "./VisitInfo";
import { useState } from "react";
import { Button, Card, Carousel, Modal } from "react-bootstrap";
import { Link } from "react-router-dom";
import { imageUrl, itemKey } from "../../guide";
import { useSavedComposite } from "../../SavedCompositeContext";

export default function GuideCard({ item }) {
  const [show, setShow] = useState(false);
  const { saved, toggle } = useSavedComposite();
  const key = itemKey(item);
  const isSaved = saved.has(key);
  const category = item.region || item.classification;
  const details = item.type === "food"
    ? "From " + item.estimatedMinCost
    : item.interests.join(" · ");

  return (
    <Card as="article" className="guide-card h-100">
      <Card.Img variant="top" src={imageUrl(item.images[0])} loading="lazy" alt={item.images[0].alt} />
      <Card.Body className="d-flex flex-column">
        <div className="d-flex align-items-center justify-content-between gap-2 mb-2">
          <span className="guide-category">{category}</span>
          <button type="button" className="save-button" aria-pressed={isSaved}
            aria-label={(isSaved ? "Unsave " : "Save ") + item.name} onClick={() => toggle(key)}>
            <svg width="16" height="18" viewBox="0 0 16 18" aria-hidden="true">
              <path d="M2 2h12v14l-6-4-6 4Z" fill={isSaved ? "currentColor" : "none"}
                stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
            </svg>
            {isSaved ? "Saved" : "Save"}
          </button>
        </div>
        <h2 className="h5">{item.name}</h2>
        <p className="text-secondary small">{details}</p>
        <div className="d-flex flex-wrap gap-2 mt-auto">
          <Button variant="outline-secondary" size="sm" onClick={() => setShow(true)}>Show Details</Button>
          <Link className="btn btn-sm btn-hk" to={"/planner?add=" + key}>Add to trip</Link>
        </div>
      </Card.Body>
      <Modal show={show} onHide={() => setShow(false)} aria-labelledby={"details-" + key} centered scrollable>
        <Modal.Header closeButton><Modal.Title id={"details-" + key}>{item.name}</Modal.Title></Modal.Header>
        <Modal.Body>
          <Carousel controls={item.images.length > 1} indicators={item.images.length > 1} interval={null}>
            {item.images.map(image => (
              <Carousel.Item key={image.src}>
                <img className="d-block w-100" src={imageUrl(image)} alt={image.alt} />
              </Carousel.Item>
            ))}
          </Carousel>
          <h3 className="h5 mt-3">{category}</h3>
          <p>{item.description}</p>
          <p>{details}</p>
          <VisitInfo item={item} />
          {item.images.some(image => image.credit) && <p className="small mt-2">
            Photo credits · {item.images.map(image => image.credit && (
              <span className="me-2" key={image.src}>
                <a href={image.credit.source}>{image.credit.author}</a>{" "}
                (<a href={image.credit.licenseUrl}>{image.credit.license}</a>)
              </span>
            ))}
          </p>}
          {item.highlights?.length > 0 && <>
            <h3 className="h6">Highlights</h3>
            <ul>{item.highlights.map(place => <li key={place}>{place}</li>)}</ul>
          </>}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShow(false)}>Close</Button>
          <Link className="btn btn-hk" to={"/planner?add=" + key}>Add to trip</Link>
        </Modal.Footer>
      </Modal>
    </Card>
  );
}
