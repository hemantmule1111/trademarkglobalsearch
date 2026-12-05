import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useContent } from '../content.jsx';
import { isVisible, t } from '../i18n.js';
import { Arrow, Html, Icon, PageHero, Reveal, useSeo } from '../components/ui.jsx';
import TeamCard from '../components/TeamCard.jsx';
import { CtaBand } from './Home.jsx';

const hashSlug = () => decodeURIComponent((window.location.hash || '').slice(1));

export default function Team() {
  const { team } = useContent();
  useSeo(t('Team', '团队'));
  const visible = team.filter(isVisible);
  const groups = [
    { key: 'team', title: t('TMSG Team', '公司团队'), lead: t('Your day-to-day contacts for strategy, filings and case management.', '负责策略咨询、申请办理及案件管理的日常联系人。') },
    { key: 'partner', title: t('Local Counsel & IP Partners', '当地律师与知识产权合作伙伴'), lead: t('Independent local counsel and IP professionals we coordinate with in their jurisdictions.', '我们在各司法辖区协作的独立当地律师及知识产权专业人士。') },
  ];

  // One selected person across the page (deep-linkable as /team#slug); defaults to the first TMSG Team member.
  const [selected, setSelected] = useState(() => hashSlug());
  const userPicked = useRef(false);
  const current = visible.find((p) => p.slug === selected) || visible.find((p) => (p.group || 'partner') === 'team') || visible[0];

  const select = (p) => {
    userPicked.current = true;
    setSelected(p.slug);
    try { window.history.replaceState(window.history.state, '', `#${p.slug}`); } catch { /* ignore */ }
  };

  // After a click/tap, bring the profile panel into view if it is off-screen (e.g. on phones).
  useEffect(() => {
    if (!userPicked.current || !current) return;
    const el = document.getElementById(`team-panel-${current.group || 'partner'}`);
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (r.top > window.innerHeight - 120 || r.bottom < 80) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [current && current.slug]);

  return (
    <>
      <PageHero eyebrow={t('Team', '团队')} title={t('Local experts, one global team', '本地专家，全球团队')} crumbs={[{ label: t('Team', '团队') }]}>
        <p className="page-hero__lead">{t('A single point of contact in Greenwich, working with local counsel and IP partners worldwide.', '格林威治统一服务窗口，携手全球当地律师及知识产权合作伙伴。')}</p>
      </PageHero>
      {groups.map((g, gi) => {
        const people = visible.filter((p) => (p.group || 'partner') === g.key);
        if (!people.length) return null;
        const panelId = `team-panel-${g.key}`;
        const shown = current && (current.group || 'partner') === g.key ? current : null;
        return (
          <section key={g.key} className={`section ${gi % 2 ? 'section--paper' : ''}`}>
            <div className="container">
              <div className="section-head">
                <div>
                  <h2>{g.title}</h2>
                  <p className="section-lead">{g.lead}</p>
                </div>
              </div>
              <div className="team-grid team-grid--wide">
                {people.map((p, i) => (
                  <Reveal key={p.id} delay={(i % 4) * 70}>
                    <TeamCard person={p} selected={shown === p} onSelect={select} controls={panelId} />
                  </Reveal>
                ))}
              </div>
              <div id={panelId} aria-live="polite">
                {shown && <TeamPanel person={shown} />}
              </div>
            </div>
          </section>
        );
      })}
      <CtaBand />
    </>
  );
}

function TeamPanel({ person: p }) {
  return (
    <article className="team-panel" aria-label={p.name}>
      {p.image && <img src={p.image} alt={p.name} className="team-panel__photo" />}
      <div className="team-panel__body">
        {p.role && <p className="eyebrow">{p.role}</p>}
        <h3>{p.name}</h3>
        {p.region && <p className="team-panel__region"><Icon name="pin" size={15} /> {p.region}</p>}
        {p.expertise && (
          <div className="expertise">
            <h4>{t('Areas of expertise', '专业领域')}</h4>
            <p>{p.expertise}</p>
          </div>
        )}
        <Html html={p.bio} className="prose--bio" />
        <div className="team-panel__actions">
          <Link to={`/team/${p.slug}`} className="btn btn--navy">{t('Full profile', '查看完整资料')} <Arrow /></Link>
          <Link to={`/contact?message=${encodeURIComponent(t(`I'd like to speak with ${p.name}.`, `我希望与 ${p.name} 沟通。`))}#form`} className="link-arrow">{t('Contact our team', '联系我们')} <Arrow /></Link>
        </div>
      </div>
    </article>
  );
}
