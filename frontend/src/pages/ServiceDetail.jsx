import { Link, Navigate, useParams } from 'react-router-dom';
import { useContent } from '../content.jsx';
import { Arrow, Html, PageHero, categoryLabel, useSeo } from '../components/ui.jsx';
import { ContactCard } from './About.jsx';
import NotFound from './NotFound.jsx';
import { t } from '../i18n.js';

export default function ServiceDetail() {
  const { slug } = useParams();
  const { services, categories } = useContent();
  const idx = services.findIndex((s) => s.slug === slug);
  const s = services[idx];
  useSeo(s ? s.title : t('Not found', '未找到'), s && s.summary);
  if (!s) {
    const renamed = services.find((x) => (x.oldSlugs || []).includes(slug));
    return renamed ? <Navigate to={`/services/${renamed.slug}`} replace /> : <NotFound />;
  }
  const cat = categoryLabel(categories, s.category);
  const related = services.filter((x) => x.category === s.category && x.id !== s.id);
  const prev = services[(idx - 1 + services.length) % services.length];
  const next = services[(idx + 1) % services.length];

  return (
    <>
      <PageHero eyebrow={cat} title={s.title} crumbs={[{ label: t('Services', '服务项目'), to: '/services' }, { label: s.title }]} />
      <section className="section">
        <div className="container split">
          <article className="split__main">
            <Html html={s.body} />
            <div className="request-box">
              <div>
                <h2>{t('Request this service', '申请此项服务')}</h2>
                <p>{t('Send us a few details and we’ll come back with next steps and a quote.', '请告诉我们一些基本信息，我们将回复后续步骤及报价。')}</p>
              </div>
              <Link to={`/contact?service=${s.slug}#form`} className="btn btn--gold">{s.ctaLabel || t('Get a quote', '获取报价')} <Arrow /></Link>
            </div>
            <nav className="pager" aria-label={t('More services', '更多服务')}>
              <Link to={`/services/${prev.slug}`}><small>{t('Previous', '上一项')}</small>{prev.title}</Link>
              <Link to={`/services/${next.slug}`} className="pager__next"><small>{t('Next', '下一项')}</small>{next.title}</Link>
            </nav>
          </article>
          <aside className="split__aside">
            {s.image && <img className="aside-img" src={s.image} alt="" loading="lazy" />}
            {related.length > 0 && (
              <div className="related">
                <h3>{t(`More in ${cat}`, `更多「${cat}」服务`)}</h3>
                <ul>
                  {related.map((r) => (
                    <li key={r.id}><Link to={`/services/${r.slug}`}>{r.title} <Arrow /></Link></li>
                  ))}
                </ul>
              </div>
            )}
            <ContactCard />
          </aside>
        </div>
      </section>
    </>
  );
}
