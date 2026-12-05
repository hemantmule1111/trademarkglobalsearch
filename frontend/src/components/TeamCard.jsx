import { Link } from 'react-router-dom';
import { t } from '../i18n.js';
import { Icon } from './ui.jsx';

const initials = (name = '') => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

// Portraits are grayscale by default; hover/focus previews color. With `onSelect` the card is a
// selectable button (Team page): the selected portrait stays in full color and its profile is shown.
export default function TeamCard({ person, showBlurb = false, selected = false, onSelect, controls }) {
  const inner = (
    <>
      <div className="team-card__photo">
        {person.image ? <img src={person.image} alt={person.name} loading="lazy" /> : <span className="team-card__initials" aria-hidden="true">{initials(person.name)}</span>}
        {person.region && (
          <span className="team-card__region"><Icon name="pin" size={13} /> {person.region}</span>
        )}
        {person.draft && <span className="team-card__draft">{t('Draft — not public', '草稿 — 未公开')}</span>}
      </div>
      <div className="team-card__body">
        <h3>{person.name}</h3>
        {person.role && <p>{person.role}</p>}
        {showBlurb && person.homeBlurb && <p className="team-card__blurb">{person.homeBlurb}</p>}
      </div>
    </>
  );
  if (onSelect) {
    return (
      <button type="button" className={`team-card team-card--select${selected ? ' is-selected' : ''}`} aria-pressed={selected} aria-controls={controls} onClick={() => onSelect(person)}>
        {inner}
      </button>
    );
  }
  return <Link to={`/team/${person.slug}`} className="team-card">{inner}</Link>;
}
