import { Link } from 'react-router-dom';
import { useContent } from '../content.jsx';
import { LANG, t } from '../i18n.js';
import { Arrow, Html, Icon, PageHero, useSeo } from '../components/ui.jsx';
import CaseGrid from '../components/CaseGrid.jsx';
import NotFound from './NotFound.jsx';
import { CtaBand } from './Home.jsx';

/**
 * Admin-managed page from content.pages[pageKey]: case studies, global network, insights.
 * Structured parts (items / regions / articles) come from the content file; the intro is rich text.
 * A page marked draft is staging-only: not in navigation and served "noindex" by the backend.
 */
export default function StaticPage({ pageKey }) {
  const { pages } = useContent();
  const page = pages[pageKey];
  useSeo(page ? page.title : t('Not found', '未找到'), page && page.summary);
  if (!page) return <NotFound />;
  return (
    <>
      <PageHero eyebrow={page.eyebrow} title={page.heading || page.title} crumbs={[{ label: page.title }]}>
        {page.lead && <p className="page-hero__lead">{page.lead}</p>}
      </PageHero>
      {page.draft && <div className="draft-banner">{t('Staging page — not linked in navigation and hidden from search engines until approved.', '预发布页面 — 获批前不在导航中显示，也不被搜索引擎收录。')}</div>}
      <section className="section">
        <div className="container">
          {page.body && <Html html={page.body} className="narrow-wide" />}
          {page.items && <CaseGrid items={page.items} />}
          {page.regions && <RegionGrid regions={page.regions} />}
          {page.articles && <Articles articles={page.articles} />}
          {page.note && <p className="page-note">{page.note}</p>}
          {page.cta && (
            <div className="page-cta">
              <p>{page.cta}</p>
              <Link to="/contact#form" className="btn btn--gold">{t('Contact our team', '联系我们')} <Arrow /></Link>
            </div>
          )}
        </div>
      </section>
      <CtaBand />
    </>
  );
}

function RegionGrid({ regions }) {
  return (
    <ul className="region-grid">
      {regions.map((r) => (
        <li key={r.label}><Icon name="globe" size={22} /><span>{r.label}</span></li>
      ))}
    </ul>
  );
}

/** Article date in the page language, e.g. "December 2, 2026" / "2026年12月2日". */
export const fmtDate = (d) => {
  try { return new Date(d + 'T12:00:00Z').toLocaleDateString(LANG === 'zh' ? 'zh-CN' : 'en-US', { year: 'numeric', month: 'long', day: 'numeric' }); } catch { return d; }
};

function Articles({ articles }) {
  const fmt = fmtDate;
  return (
    <div className="articles">
      {articles.map((a) => (
        <article key={a.slug} id={a.slug} className="article-card">
          <div className="article-card__meta">
            <Icon name="doc" size={18} />
            <time dateTime={a.date}>{fmt(a.date)}</time>
            {a.updated && a.updated !== a.date && <span>{t('Updated', '更新于')} <time dateTime={a.updated}>{fmt(a.updated)}</time></span>}
          </div>
          <h2><Link to={`/insights/${a.slug}`}>{a.title}</Link></h2>
          <p>{a.text}</p>
          <div className="article-card__actions">
            <Link to={`/insights/${a.slug}`} className="btn btn--navy" aria-label={t(`Read article: ${a.title}`, `阅读全文：${a.title}`)}>{t('Read article', '阅读全文')} <Arrow /></Link>
            {a.service && <Link to={`/services/${a.service}`} className="link-arrow">{a.serviceLabel} <Arrow /></Link>}
          </div>
        </article>
      ))}
    </div>
  );
}
