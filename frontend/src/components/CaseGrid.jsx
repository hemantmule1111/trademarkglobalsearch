import { Icon, Reveal } from './ui.jsx';

/** Anonymized case-study cards with a neutral industry icon (no client names or logos). */
export default function CaseGrid({ items }) {
  return (
    <div className="case-grid">
      {items.map((c, i) => (
        <Reveal key={c.title} delay={(i % 3) * 70} className="case-card">
          <span className="case-card__icon"><Icon name={c.icon} size={26} /></span>
          <h3>{c.title}</h3>
          <p>{c.text}</p>
        </Reveal>
      ))}
    </div>
  );
}
