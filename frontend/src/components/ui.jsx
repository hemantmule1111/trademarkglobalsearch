import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useContent } from '../content.jsx';
import { t } from '../i18n.js';

/** Sets document title + meta description on client-side navigation. */
export function useSeo(title, description) {
  const { settings } = useContent();
  useEffect(() => {
    document.title = title ? `${title} | ${settings.siteName}` : `${settings.siteName} — ${settings.heroTitle}`;
    const m = document.querySelector('meta[name="description"]');
    if (m && description) m.setAttribute('content', description);
  }, [title, description, settings]);
}

/** Fades children in when scrolled into view. */
export function Reveal({ as: Tag = 'div', delay = 0, className = '', children, ...rest }) {
  const ref = useRef(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || !('IntersectionObserver' in window)) return setShown(true);
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setShown(true);
          io.disconnect();
        }
      },
      { rootMargin: '0px 0px -8% 0px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <Tag ref={ref} className={`reveal ${shown ? 'in' : ''} ${className}`} style={{ transitionDelay: `${delay}ms` }} {...rest}>
      {children}
    </Tag>
  );
}

/** Renders admin-managed rich HTML. */
export function Html({ html, className = '' }) {
  return <div className={`prose ${className}`} dangerouslySetInnerHTML={{ __html: html || '' }} />;
}

export function PageHero({ eyebrow, title, crumbs = [], children }) {
  return (
    <section className="page-hero">
      <div className="page-hero__lines" aria-hidden="true">
        <Meridians />
      </div>
      <div className="container">
        <nav className="crumbs" aria-label={t('Breadcrumb', '当前位置')}>
          <Link to="/">{t('Home', '首页')}</Link>
          {crumbs.map((c) => (
            <span key={c.label}>
              <i aria-hidden="true">/</i>
              {c.to ? <Link to={c.to}>{c.label}</Link> : <span aria-current="page">{c.label}</span>}
            </span>
          ))}
        </nav>
        {eyebrow && <p className="eyebrow eyebrow--light">{eyebrow}</p>}
        <h1>{title}</h1>
        {children}
      </div>
    </section>
  );
}

/** Decorative globe meridians used in page headers. */
export function Meridians() {
  const rx = [0, 30, 60, 90, 120, 150];
  return (
    <svg viewBox="-200 -200 400 400" preserveAspectRatio="xMidYMid slice">
      <g fill="none" stroke="currentColor" strokeWidth="0.6">
        <circle r="180" />
        {rx.map((r) => (
          <ellipse key={r} rx={180 * Math.cos((r * Math.PI) / 180)} ry="180" />
        ))}
        {[-120, -60, 0, 60, 120].map((y) => (
          <ellipse key={y} cx="0" cy={y} rx={Math.sqrt(180 * 180 - y * y)} ry={Math.sqrt(180 * 180 - y * y) * 0.18} />
        ))}
      </g>
    </svg>
  );
}

export function Arrow({ className = '' }) {
  return (
    <svg className={`arrow ${className}`} width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Icon({ name, size = 20 }) {
  const p = {
    phone: 'M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2',
    mail: 'M4 6h16v12H4zM4 7l8 6 8-6',
    pin: 'M12 21s-7-6.2-7-11.5A7 7 0 0119 9.5C19 14.8 12 21 12 21zM12 12a2.5 2.5 0 100-5 2.5 2.5 0 000 5',
    user: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0',
    search: 'M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-4-4',
    globe: 'M12 21a9 9 0 100-18 9 9 0 000 18zM3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3',
    check: 'M5 12.5l4.5 4.5L19 7.5',
    car: 'M3 13l2-5a2 2 0 012-1h10a2 2 0 012 1l2 5v4a1 1 0 01-1 1h-1a2 2 0 01-4 0H9a2 2 0 01-4 0H4a1 1 0 01-1-1zM3 13h18',
    cloud: 'M7 18h10a4 4 0 00.5-7.97A6 6 0 006.1 9.1 4.5 4.5 0 007 18z',
    bag: 'M5 8h14l-1 12H6zM9 8V6a3 3 0 016 0v2',
    shield: 'M12 3l7 3v5c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10V6zM9 12l2 2 4-4',
    award: 'M12 15a6 6 0 100-12 6 6 0 000 12zM8.5 14l-1.5 7 5-3 5 3-1.5-7',
    doc: 'M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 16h5',
  }[name] || '';
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="icon">
      <path d={p} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Splits the "why choose us" HTML into {title, text} pillars (strong-only paragraphs are headings). */
export function parsePillars(html) {
  const doc = new DOMParser().parseFromString(`<div>${html || ''}</div>`, 'text/html');
  const out = [];
  doc.querySelectorAll('p, h2, h3, h4').forEach((el) => {
    const t = el.textContent.trim();
    if (!t) return;
    const strong = el.querySelector('strong, b');
    const isHeading = /^H/.test(el.tagName) || (strong && strong.textContent.trim() === t);
    if (isHeading) out.push({ title: t, text: '' });
    else if (out.length) out[out.length - 1].text += (out[out.length - 1].text ? ' ' : '') + t;
  });
  return out;
}

export const categoryLabel = (categories, key) => (categories.find((c) => c.key === key) || {}).label || '';
