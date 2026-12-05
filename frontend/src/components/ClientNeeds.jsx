import { Link } from 'react-router-dom';
import { useContent } from '../content.jsx';
import { t } from '../i18n.js';
import { Arrow } from './ui.jsx';

/** "Navigation by client need" — five question links above the service grid (guide B3). */
export default function ClientNeeds() {
  const { settings } = useContent();
  const needs = settings.clientNeeds || [];
  if (!needs.length) return null;
  return (
    <nav className="needs" aria-label={t('Find a service by your question', '按问题查找服务')}>
      <p className="needs__title">{t('Start with your question', '从您的问题开始')}</p>
      <ul>
        {needs.map((n) => (
          <li key={n.to}>
            <Link to={n.to}>
              <span>{n.label}</span>
              <Arrow />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
