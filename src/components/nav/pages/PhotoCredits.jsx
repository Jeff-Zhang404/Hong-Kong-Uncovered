import { Container } from "react-bootstrap";
import { useData } from "../../DataContext";
import DataLoadError from "../../DataLoadError";
import { imageUrl } from "../../guide";

export default function PhotoCredits() {
  const { tourists, foods, loading, error, retry } = useData();
  if (loading) return <p role="status">Loading photos…</p>;
  if (error) return <DataLoadError error={error} onRetry={retry} title="Could not load credits." />;
  const photos = [...tourists, ...foods].flatMap(item => item.images).filter(image => image.credit);

  return <Container className="hk-page">
    <h1>Photo credits</h1>
    <p>These photos come from Wikimedia Commons. Cards crop previews to fit.
      Adapted images retain the licenses linked below.</p>
    <div className="guide-grid">
      {photos.map(image => {
        const credit = image.credit;
        return <article className="guide-card" key={image.src}>
          <img src={imageUrl(image)} alt={image.alt} loading="lazy" />
          <div className="p-3 text-break">
            <h2 className="h6"><a href={credit.source}>{credit.title}</a></h2>
            <p className="mb-1">{credit.author} · <a href={credit.licenseUrl}>{credit.license}</a>
              {credit.original && <> · <a href={credit.original}>Original</a></>}</p>
            <small>{credit.changes}</small>
          </div>
        </article>;
      })}
    </div>
  </Container>;
}
