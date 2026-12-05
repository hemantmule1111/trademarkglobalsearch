import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useContent } from '../content.jsx';
import { Icon, PageHero, categoryLabel, useSeo } from '../components/ui.jsx';
import ServiceCard from '../components/ServiceCard.jsx';
import { CtaBand } from './Home.jsx';
import ClientNeeds from '../components/ClientNeeds.jsx';
import { t } from '../i18n.js';

export default function Services() {
  const { services, categories } = useContent();
  useSeo(t('Services', '服务项目'));
  const [params, setParams] = useSearchParams();
  const cat = params.get('cat') || 'all';
  const q = params.get('q') || '';

  const set = (k, v) => {
    const next = new URLSearchParams(params);
    if (!v || v === 'all') next.delete(k); else next.set(k, v);
    setParams(next, { replace: true });
  };

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return services.filter(
      (s) => (cat === 'all' || s.category === cat) && (!needle || `${s.title} ${s.summary} ${s.body}`.toLowerCase().includes(needle))
    );
  }, [services, cat, q]);

  return (
    <>
      <PageHero eyebrow={t('Services', '服务项目')} title={t('Trademark services, end to end', '全流程商标服务')} crumbs={[{ label: t('Services', '服务项目') }]}>
        <p className="page-hero__lead">{t('From global strategy, clearance and registration to portfolio management, disputes and online enforcement — one point of contact.', '从全球布局、检索和注册到资产管理、争议解决及网络维权——统一服务窗口。')}</p>
      </PageHero>
      <section className="section section--tight">
        <div className="container">
          <ClientNeeds />
          <div className="filterbar">
            <div className="tabs" role="tablist" aria-label={t('Filter by category', '按类别筛选')}>
              <button role="tab" aria-selected={cat === 'all'} className={cat === 'all' ? 'is-on' : ''} onClick={() => set('cat', 'all')}>
                {t('All', '全部')} <span className="count">{services.length}</span>
              </button>
              {categories.map((c) => (
                <button key={c.key} role="tab" aria-selected={cat === c.key} className={cat === c.key ? 'is-on' : ''} onClick={() => set('cat', c.key)}>
                  {c.label} <span className="count">{services.filter((s) => s.category === c.key).length}</span>
                </button>
              ))}
            </div>
            <label className="search">
              <Icon name="search" size={18} />
              <input type="search" placeholder={t('Search services…', '搜索服务…')} value={q} onChange={(e) => set('q', e.target.value)} aria-label={t('Search services', '搜索服务')} />
            </label>
          </div>
          {list.length ? (
            <div className="card-grid">
              {list.map((s) => (
                <ServiceCard key={s.id} service={s} index={services.indexOf(s) + 1} category={categoryLabel(categories, s.category)} />
              ))}
            </div>
          ) : (
            <p className="empty">{t(`No services match “${q}”.`, `没有与“${q}”匹配的服务。`)} <button className="linklike" onClick={() => setParams({})}>{t('Clear filters', '清除筛选')}</button></p>
          )}
        </div>
      </section>
      <CtaBand />
    </>
  );
}
