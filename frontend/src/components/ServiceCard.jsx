import { Link } from 'react-router-dom';
import { Arrow } from './ui.jsx';
import { t } from '../i18n.js';

export default function ServiceCard({ service, index, category }) {
  return (
    <Link to={`/services/${service.slug}`} className="svc-card">
      <div className="svc-card__top">
        <span className="svc-card__n">{String(index).padStart(2, '0')}</span>
        {category && <span className="svc-card__cat">{category}</span>}
      </div>
      <h3>{service.title}</h3>
      <p>{service.summary}</p>
      <span className="svc-card__more">{t('Learn more', '了解详情')} <Arrow /></span>
    </Link>
  );
}
