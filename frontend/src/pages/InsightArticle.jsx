import { Link, Navigate, useParams } from 'react-router-dom';
import { useContent } from '../content.jsx';
import { LANG, switchUrl, t } from '../i18n.js';
import { Arrow, Html, Icon, PageHero, useSeo } from '../components/ui.jsx';
import NotFound from './NotFound.jsx';
import { CtaBand } from './Home.jsx';
import { fmtDate } from './StaticPage.jsx';

/** Full Insights article at /insights/:slug (English) and /zh/insights/:slug (Chinese), cross-linked. */
export default function InsightArticle() {
  const { slug } = useParams();
  const { pages } = useContent();
  const insights = pages.insights;
  const articles = (insights && insights.articles) || [];
  const a = articles.find((x) => x.slug === slug);
  useSeo(a ? a.title : t('Not found', '未找到'), a && a.text);
  if (!a) {
    const moved = articles.find((x) => (x.oldSlugs || []).includes(slug));
    return moved ? <Navigate to={`/insights/${moved.slug}`} replace /> : <NotFound />;
  }
  const other = LANG === 'zh' ? 'en' : 'zh';
  return (
    <>
      <PageHero eyebrow={insights.title} title={a.title} crumbs={[{ label: insights.title, to: '/insights' }, { label: a.title }]}>
        <p className="article-meta">
          <span>{a.author}</span>
          <span aria-hidden="true">·</span>
          <time dateTime={a.date}>{fmtDate(a.date)}</time>
          {a.updated && a.updated !== a.date && <span>{t('Updated', '更新于')} <time dateTime={a.updated}>{fmtDate(a.updated)}</time></span>}
        </p>
      </PageHero>
      <section className="section">
        <article className="container article">
          <p className="article__summary">{a.text}</p>
          <Html html={a.body} className="article__body" />
          {a.disclaimer && <p className="article__disclaimer">{a.disclaimer}</p>}
          <div className="article__links">
            {a.service && (
              <p><strong>{t('Related service', '相关服务')}</strong>
                <Link to={`/services/${a.service}`} className="link-arrow">{a.serviceLabel} <Arrow /></Link>
              </p>
            )}
            {a.references && a.references.length > 0 && (
              <div>
                <strong>{t('References', '参考资料')}</strong>
                <ul>
                  {a.references.map((u) => <li key={u}><a href={u} target="_blank" rel="noopener noreferrer">{u}</a></li>)}
                </ul>
              </div>
            )}
            <p>
              <a href={switchUrl(other, `/insights/${a.slug}`)} hrefLang={other === 'zh' ? 'zh-CN' : 'en'} lang={other === 'zh' ? 'zh-CN' : 'en'} className="link-arrow">
                <Icon name="globe" size={16} /> {other === 'zh' ? '阅读中文版' : 'Read in English'}
              </a>
            </p>
          </div>
          <div className="article__nav">
            <Link to="/insights" className="btn btn--outline">{t('All insights', '全部文章')}</Link>
            <Link to="/contact#form" className="btn btn--gold">{t('Contact our team', '联系我们')} <Arrow /></Link>
          </div>
        </article>
      </section>
      <CtaBand />
    </>
  );
}
