import { Link, useParams } from 'react-router-dom';
import { useContent } from '../content.jsx';
import { isVisible, t } from '../i18n.js';
import { Arrow, Html, Icon, PageHero, useSeo } from '../components/ui.jsx';
import NotFound from './NotFound.jsx';

export default function TeamMember() {
  const { slug } = useParams();
  const { team } = useContent();
  const visible = team.filter(isVisible);
  const idx = visible.findIndex((m) => m.slug === slug);
  const p = visible[idx];
  useSeo(p ? p.name : t('Not found', '未找到'));
  if (!p) return <NotFound />;
  const prev = visible[(idx - 1 + visible.length) % visible.length];
  const next = visible[(idx + 1) % visible.length];
  const groupLabel = p.group === 'team' ? t('TMSG Team', '公司团队') : t('Local Counsel & IP Partners', '当地律师与知识产权合作伙伴');
  return (
    <>
      <PageHero eyebrow={p.role || t('Professional', '专业人员')} title={p.name} crumbs={[{ label: t('Team', '团队'), to: '/team' }, { label: p.name }]}>
        <p className="page-hero__lead">
          {groupLabel}
          {p.region && <> · <Icon name="pin" size={16} /> {p.region}</>}
        </p>
      </PageHero>
      <section className="section">
        <div className="container profile">
          <aside className="profile__aside">
            {p.image && <img src={p.image} alt={p.name} className="profile__photo" />}
            <Link to={`/contact?message=${encodeURIComponent(t(`I'd like to speak with ${p.name}.`, `我希望与 ${p.name} 沟通。`))}#form`} className="btn btn--gold btn--block">
              {t('Contact our team', '联系我们')} <Arrow />
            </Link>
          </aside>
          <article className="profile__main">
            {p.expertise && (
              <div className="expertise">
                <h2>{t('Areas of expertise', '专业领域')}</h2>
                <p>{p.expertise}</p>
              </div>
            )}
            <Html html={p.bio} className="prose--bio" />
            <nav className="pager" aria-label={t('More profiles', '更多成员')}>
              <Link to={`/team/${prev.slug}`}><small>{t('Previous', '上一位')}</small>{prev.name}</Link>
              <Link to={`/team/${next.slug}`} className="pager__next"><small>{t('Next', '下一位')}</small>{next.name}</Link>
            </nav>
          </article>
        </div>
      </section>
    </>
  );
}
