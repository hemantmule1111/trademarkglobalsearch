import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useContent } from '../content.jsx';
import { Arrow, Html, Icon, PageHero, Reveal, useSeo } from '../components/ui.jsx';
import { CtaBand } from './Home.jsx';
import { t } from '../i18n.js';

export default function About() {
  const { pages, settings, team } = useContent();
  const page = pages.about;
  useSeo(page.title);
  const founder = team.find((t) => t.slug === 'tao-wang') || team[0];
  return (
    <>
      <PageHero eyebrow={t('About us', '关于我们')} title={page.title} crumbs={[{ label: t('About us', '关于我们') }]} />
      <section className="section">
        <div className="container split">
          <Reveal className="split__main">
            <p className="lede">{settings.description}</p>
            <Html html={page.body} />
            {page.awards && <Awards awards={page.awards} named={!!settings.showNamedAwards} />}
            <div className="inline-ctas">
              <Link to="/why-choose-us" className="btn btn--navy">{t('Why choose us', '为何选择我们')} <Arrow /></Link>
              <Link to="/services" className="btn btn--outline">{t('Our services', '服务项目')}</Link>
            </div>
          </Reveal>
          <aside className="split__aside">
            {settings.showStats && (
              <div className="stat-stack">
                {(settings.stats || []).map((s) => (
                  <div key={s.label}><strong>{s.value}</strong><span>{s.label}</span></div>
                ))}
              </div>
            )}
            {founder && (
              <Link to={`/team/${founder.slug}`} className="founder">
                <img src={founder.image} alt="" loading="lazy" />
                <div>
                  <small>{t('Led by', '负责人')}</small>
                  <strong>{founder.name}</strong>
                  <span>{founder.role}</span>
                </div>
              </Link>
            )}
            <ContactCard />
          </aside>
        </div>
      </section>
      <CtaBand />
    </>
  );
}

/**
 * Awards & Recognition. Until public use is cleared ("Name the awards" in Admin) only a generic card is shown;
 * the server also withholds the named groups and their images. Once cleared: company and founder recognition
 * are shown as separate groups; images are shown whole (object-fit: contain) with an accessible full-size view.
 */
function Awards({ awards, named }) {
  const [open, setOpen] = useState(null);
  const groups = named ? awards.groups || [] : [];
  if (!groups.length) {
    return (
      <section className="awards" aria-labelledby="awards-h">
        <h2 id="awards-h">{awards.title}</h2>
        {awards.generic && (
          <ul className="awards__list">
            <li><Icon name="award" size={22} /><div><strong>{awards.generic.title}</strong></div></li>
          </ul>
        )}
      </section>
    );
  }
  return (
    <section className="awards" aria-labelledby="awards-h">
      <h2 id="awards-h">{awards.title}</h2>
      {groups.map((g) => (
        <div key={g.key || g.title} className="awards__group">
          <h3>{g.title}</h3>
          <ul className="award-cards">
            {g.items.map((a) => (
              <li key={a.title} className={`award-card${a.image ? '' : ' award-card--text'}`}>
                {a.image ? (
                  <button type="button" className="award-card__img" onClick={() => setOpen(a)} aria-label={t(`View full-size image: ${a.title}`, `查看大图：${a.title}`)}>
                    <img src={a.image} alt={a.imageAlt || ''} loading="lazy" />
                    <span className="award-card__zoom" aria-hidden="true"><Icon name="search" size={15} /></span>
                  </button>
                ) : (
                  <div className="award-card__icon" aria-hidden="true"><Icon name="award" size={30} /></div>
                )}
                <div className="award-card__body">
                  <strong>{a.title}</strong>
                  {a.text && <p>{a.text}</p>}
                </div>
              </li>
            ))}
          </ul>
          {g.note && <p className="awards__note">{g.note}</p>}
        </div>
      ))}
      <ImageDialog item={open} onClose={() => setOpen(null)} />
    </section>
  );
}

/** Full-size image in a native modal <dialog>: focus is trapped, Esc and the close button dismiss it. */
function ImageDialog({ item, onClose }) {
  const ref = useRef(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (item && !d.open) d.showModal();
    if (!item && d.open) d.close();
  }, [item]);
  return (
    <dialog ref={ref} className="img-dialog" aria-label={item ? item.title : undefined} onClose={onClose} onClick={(e) => e.target === ref.current && onClose()}>
      {item && (
        <figure>
          <img src={item.image} alt={item.imageAlt || ''} />
          <figcaption>{item.title}</figcaption>
        </figure>
      )}
      <button type="button" className="img-dialog__close" onClick={onClose} autoFocus>
        <span aria-hidden="true">×</span> {t('Close', '关闭')}
      </button>
    </dialog>
  );
}

export function ContactCard() {
  const { settings } = useContent();
  return (
    <div className="contact-card">
      <h3>{t('Contact', '联系方式')}</h3>
      <ul>
        <li><Icon name="user" size={16} /> {settings.contactName}</li>
        <li><Icon name="phone" size={16} /> <a href={`tel:${settings.phone.replace(/[^\d+]/g, '')}`}>{settings.phone}</a></li>
        <li><Icon name="mail" size={16} /> <a href={`mailto:${settings.email}`}>{settings.email}</a></li>
        {settings.emailDirect && <li><Icon name="mail" size={16} /> <a href={`mailto:${settings.emailDirect}`}>{settings.emailDirect}</a></li>}
        <li><Icon name="pin" size={16} /> {settings.address}</li>
      </ul>
    </div>
  );
}
