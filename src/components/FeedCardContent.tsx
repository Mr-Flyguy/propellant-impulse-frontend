import type { PropellantResponseDto } from '../api/generated/PropellantApi';

export function FeedCardParameters({ propellant }: { propellant: PropellantResponseDto }) {
  return <>
    {propellant.molar_mass !== null && (
      <div className="feed-action-pill">M = {propellant.molar_mass} г/моль</div>
    )}
    {propellant.specific_heat_ratio !== null && (
      <div className="feed-action-pill">&gamma; = {propellant.specific_heat_ratio}</div>
    )}
  </>;
}

export function FeedCardInfo({ propellant }: { propellant: PropellantResponseDto }) {
  return (
    <div className="feed-info-card">
      <h1 className="feed-title">{propellant.name}</h1>
      {propellant.description && (
        <div className="desc-expandable-block">
          <details className="desc-details">
            <summary>
              <span className="desc-toggle-more">Подробнее &#9662;</span>
              <span className="desc-toggle-less">Свернуть &#9652;</span>
            </summary>
            <p className="desc-full-text">{propellant.description}</p>
          </details>
          <p className="desc-short-preview">{propellant.description}</p>
        </div>
      )}
    </div>
  );
}
