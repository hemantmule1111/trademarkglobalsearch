import { lazy, Suspense, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useContent } from '../content.jsx';
import { isVisible, t } from '../i18n.js';
import ClientNeeds from '../components/ClientNeeds.jsx';
import { Arrow, Icon, Reveal, parsePillars, useSeo, categoryLabel } from '../components/ui.jsx';
import ServiceCard from '../components/ServiceCard.jsx';
import TeamCard from '../components/TeamCard.jsx';
import CaseGrid from '../components/CaseGrid.jsx';

const Globe = lazy(() => import('../components/Globe.jsx'));

const STEPS = [
  {
    n: '01', cat: 'search',
    title: t('Search & clear', '检索与评估'),
    text: t('Preliminary and comprehensive trademark searches help identify potential conflicts and assess registration and use risks before you invest in your brand.', '通过商标初步检索及深度检索，帮助客户在投入品牌建设之前识别潜在权利冲突，并评估商标注册及使用风险。'),
  },
  {
    n: '02', cat: 'strategy',
    title: t('File & register', '申请与注册'),
    text: t('We open a lifetime file for your mark and coordinate filings in every country you need, through one channel.', '我们为您的商标建立终身档案，并通过统一渠道协调您所需各国的申请事务。'),
  },
  {
    n: '03', cat: 'disputes',
    title: t('Prosecute & defend', '审查与答辩'),
    text: t('Office actions, oppositions, refusals and co-existence negotiations handled with local counsel on the ground.', '与当地律师密切合作，处理审查意见、异议、驳回及共存谈判。'),
  },
  {
    n: '04', cat: 'enforcement',
    title: t('Watch & enforce', '监测与维权'),
    text: t('Ongoing watch, customs recordals, investigations and litigation keep your rights strong after registration.', '注册后通过持续监测、海关备案、侵权调查和诉讼，确保您的权利稳固有效。'),
  },
];

export default function Home() {
  const { settings, services, team, categories, pages } = useContent();
  useSeo(null, settings.description);
  const [focus, setFocus] = useState(null);
  const [cat, setCat] = useState('all');

  const network = useMemo(
    () => [
      // United States: the TMSG team itself (HQ pin stays at Greenwich); the marker sits mid-country so it can be tapped separately.
      { key: 'united-states', label: t('United States', '美国'), coords: [-98.58, 39.83], name: t('TMSG U.S. team', 'TMSG 美国团队'), href: '/team' },
      ...team.filter((p) => isVisible(p) && p.coords && p.slug !== 'tao-wang').map((p) => ({ key: p.slug, label: p.mapLabel || p.region, coords: p.coords, name: p.name })),
    ],
    [team]
  );
  const pillars = useMemo(() => parsePillars(pages.why.body), [pages.why.body]);
  const shown = (cat === 'all' ? services.filter((s) => s.featured) : services.filter((s) => s.category === cat)).slice(0, 6);
  const focused = network.find((n) => n.key === focus);

  return (
    <>
      {/* ---------- HERO ---------- */}
      <section className="hero">
        <div className="hero__bg" aria-hidden="true" />
        <div className="container hero__grid">
          <div className="hero__copy">
            <p className="eyebrow eyebrow--light">{settings.siteName}</p>
            <h1 className="hero__title"><Emphasis text={settings.heroTitle} word={settings.heroEmphasis} /></h1>
            <p className="hero__lead">{settings.heroText || settings.description}</p>
            <div className="hero__ctas">
              <Link to="/services" className="btn btn--gold">{t('Explore Our Services', '了解专业服务')} <Arrow /></Link>
              <Link to="/contact#form" className="btn btn--ghost">{t('Contact Our Team', '联系我们')}</Link>
            </div>
            <MarkCheck />
          </div>

          <div className="hero__globe">
            <Suspense fallback={<div className="globe globe--placeholder" />}>
              <Globe points={network} hq={settings.hq} focus={focus} onSelect={(k) => setFocus((f) => (f === k ? null : k))} />
            </Suspense>
            <div className="hero__network">
              <p className="hero__network-title"><Icon name="globe" size={16} /> {t('Our network — tap a jurisdiction', '我们的网络 — 点击查看各法域')}</p>
              <div className="chips">
                {network.map((n) => (
                  <button
                    key={n.key}
                    className={`chip ${focus === n.key ? 'is-on' : ''}`}
                    onMouseEnter={() => setFocus(n.key)}
                    onFocus={() => setFocus(n.key)}
                    onClick={() => setFocus((f) => (f === n.key ? null : n.key))}
                  >
                    {n.label}
                  </button>
                ))}
              </div>
              <p className="hero__network-who" aria-live="polite">
                {focused ? (
                  <>{t('Local expertise:', '当地专家：')} <Link to={focused.href || `/team/${focused.key}`}>{focused.name} <Arrow /></Link></>
                ) : (
                  <>{t('Coordinated from Greenwich, Connecticut.', '由康涅狄格州格林威治总部统一协调。')}</>
                )}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- STATS (hidden until management approves the figures) ---------- */}
      {settings.showStats && <section className="stats" aria-label={t('At a glance', '概览')}>
        <div className="container stats__grid">
          {(settings.stats || []).map((s, i) => (
            <Reveal key={s.label} delay={i * 80} className="stat">
              <strong>{s.value}</strong>
              <span>{s.label}</span>
            </Reveal>
          ))}
        </div>
      </section>}

      {/* ---------- SERVICES ---------- */}
      <section className="section">
        <div className="container">
          <div className="section-head">
            <div>
              <p className="eyebrow">{t('What we do', '我们的服务')}</p>
              <h2>{settings.tagline}</h2>
              <p className="section-lead">{settings.subTagline}{/[.。!?！？]$/.test((settings.subTagline || '').trim()) ? '' : t('.', '。')}</p>
            </div>
            <Link to="/services" className="link-arrow">{t('All services', '全部服务')} <Arrow /></Link>
          </div>
          <ClientNeeds />
          <div className="tabs" role="tablist" aria-label={t('Service categories', '服务类别')}>
            <button role="tab" aria-selected={cat === 'all'} className={cat === 'all' ? 'is-on' : ''} onClick={() => setCat('all')}>{t('Most requested', '热门服务')}</button>
            {categories.map((c) => (
              <button key={c.key} role="tab" aria-selected={cat === c.key} className={cat === c.key ? 'is-on' : ''} onClick={() => setCat(c.key)}>
                {c.label}
              </button>
            ))}
          </div>
          <div className="card-grid" key={cat}>
            {shown.map((s, i) => (
              <Reveal key={s.id} delay={i * 60}>
                <ServiceCard service={s} index={services.indexOf(s) + 1} category={categoryLabel(categories, s.category)} />
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- PROCESS ---------- */}
      <section className="section section--paper">
        <div className="container">
          <div className="section-head section-head--center">
            <p className="eyebrow">{t('How we work', '服务流程')}</p>
            <h2>{t('From first idea to lifetime protection', '从品牌构思到终身保护')}</h2>
          </div>
          <ol className="process">
            {STEPS.map((s, i) => (
              <Reveal as="li" key={s.n} delay={i * 90} className="process__step">
                <span className="process__n">{s.n}</span>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
                <Link to={`/services?cat=${s.cat}`} className="link-arrow link-arrow--sm">
                  {t('View services', '查看服务')} <Arrow />
                </Link>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* ---------- WHY ---------- */}
      <section className="section section--navy why">
        <div className="container why__grid">
          <div className="why__intro">
            <p className="eyebrow eyebrow--light">{t('Why choose TMSG', '为何选择 TMSG')}</p>
            <h2>{t('One Partner. Global Reach. Clear Communication.', '统一服务窗口，全球专业网络，透明高效沟通。')}</h2>
            <p>{t('International portfolios mean time zones, currencies, languages and local law. We absorb that complexity so you deal with a single, accountable team.', '国际商标组合涉及时差、货币、语言和各地法律。我们为您化繁为简，让您只需对接一个负责到底的团队。')}</p>
            <Link to="/why-choose-us" className="btn btn--ghost">{t('Why clients choose us', '了解客户为何选择我们')} <Arrow /></Link>
          </div>
          <div className="why__list">
            {pillars.map((p, i) => (
              <Reveal key={p.title} delay={i * 80} className="pillar">
                <span className="pillar__icon"><Icon name="check" size={18} /></span>
                <div>
                  <h3>{p.title}</h3>
                  <p>{p.text}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- TEAM ---------- */}
      <section className="section">
        <div className="container">
          <div className="section-head">
            <div>
              <p className="eyebrow">{t('TMSG Team', '公司团队')}</p>
              <h2>{t('Your day-to-day contacts', '您的日常联系人')}</h2>
            </div>
            <Link to="/team" className="link-arrow">{t('Meet the team and our partners', '查看团队及合作伙伴')} <Arrow /></Link>
          </div>
          <div className="team-grid">
            {team.filter((p) => p.featured && isVisible(p)).slice(0, 4).map((p, i) => (
              <Reveal key={p.id} delay={i * 70}>
                <TeamCard person={p} showBlurb />
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- CASE STUDIES preview (once the page is published) ---------- */}
      {pages.cases && !pages.cases.draft && (pages.cases.items || []).length > 0 && (
        <section className="section section--paper">
          <div className="container">
            <div className="section-head">
              <div>
                <p className="eyebrow">{t('Case Studies', '经典案例')}</p>
                <h2>{t('Selected matters we have coordinated', '我们协调处理的部分案例')}</h2>
              </div>
              <Link to="/case-studies" className="link-arrow">{t('All case studies', '查看全部案例')} <Arrow /></Link>
            </div>
            <CaseGrid items={pages.cases.items.slice(0, 3)} />
            {pages.cases.note && <p className="page-note">{pages.cases.note}</p>}
          </div>
        </section>
      )}

      <CtaBand />
    </>
  );
}

const WHERE = [
  ['United States', '美国', 'us-trademark-availability-search'],
  ['European Union', '欧盟', 'trademark-availability-search'],
  ['China', '中国', 'trademark-availability-search'],
  ['Worldwide (multiple countries)', '全球（多个国家）', 'trademark-availability-search'],
];

/** Quick "check my mark" bar — prefills the contact form. */
function MarkCheck() {
  const navigate = useNavigate();
  const [mark, setMark] = useState('');
  const [where, setWhere] = useState(0);
  const submit = (e) => {
    e.preventDefault();
    const [en, zh, service] = WHERE[where];
    const q = new URLSearchParams({ mark, jurisdictions: t(en, zh), service });
    navigate(`/contact?${q.toString()}#form`);
  };
  return (
    <form className="markcheck" onSubmit={submit} aria-label={t('Request a trademark availability search', '申请商标可用性检索')}>
      <label className="markcheck__field">
        <span>{t('Your mark', '您的商标')}</span>
        <input value={mark} onChange={(e) => setMark(e.target.value)} placeholder={t('e.g. NORTHWIND', '例如：NORTHWIND')} required maxLength={120} />
      </label>
      <label className="markcheck__field markcheck__field--sel">
        <span>{t('Where', '国家/地区')}</span>
        <select value={where} onChange={(e) => setWhere(+e.target.value)}>
          {WHERE.map(([en, zh], i) => <option key={en} value={i}>{t(en, zh)}</option>)}
        </select>
      </label>
      <button className="btn btn--gold markcheck__btn" type="submit">
        <Icon name="search" size={18} /> <span>{t('Request a Trademark Search', '申请商标检索')}</span>
      </button>
    </form>
  );
}

export function CtaBand() {
  const { settings } = useContent();
  return (
    <section className="cta-band">
      <div className="container cta-band__inner">
        <div>
          <h2>{t('Protect your brand in every market you enter.', '在您进入的每一个市场保护您的品牌。')}</h2>
          <p>{t('Tell us about your mark and where you do business. We’ll reply with a clear plan and a quote.', '告诉我们您的商标和业务所在地区，我们将为您提供清晰的方案和报价。')}</p>
        </div>
        <div className="cta-band__actions">
          <Link to="/contact#form" className="btn btn--gold">{t('Contact Our Team', '联系我们')} <Arrow /></Link>
          <a href={`tel:${settings.phone.replace(/[^\d+]/g, '')}`} className="cta-band__phone"><Icon name="phone" size={18} /> {settings.phone}</a>
        </div>
      </div>
    </section>
  );
}

/** Renders the hero heading with one phrase highlighted (settings.heroEmphasis), if present. */
function Emphasis({ text = '', word }) {
  const i = word ? text.indexOf(word) : -1;
  if (i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <em>{word}</em>
      {text.slice(i + word.length)}
    </>
  );
}
