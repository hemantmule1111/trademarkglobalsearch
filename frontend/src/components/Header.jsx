import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useContent } from '../content.jsx';
import { LANG, switchUrl, t } from '../i18n.js';

const NAV = [
  { to: '/', label: t('Home', '首页'), end: true },
  {
    to: '/about',
    label: t('About', '关于我们'),
    children: [
      { to: '/about', label: t('TMSG Profile', 'TMSG 简介') },
      { to: '/why-choose-us', label: t('Why choose us', '为何选择我们') },
      { to: '/case-studies', label: t('Case Studies', '经典案例'), page: 'cases' },
      { to: '/global-network', label: t('Global Network', '全球合作网络'), page: 'network' },
    ],
  },
  { to: '/services', label: t('Services', '服务项目') },
  { to: '/team', label: t('Team', '团队') },
  { to: '/insights', label: t('Insights', '专业文章'), page: 'insights' },
  { to: '/contact', label: t('Contact', '联系我们') },
];

/** Navigation entries tied to an admin page appear only once that page is published (not draft). */
export const navFor = (pages) => {
  const live = (n) => !n.page || (pages[n.page] && !pages[n.page].draft);
  return NAV.filter(live).map((n) => (n.children ? { ...n, children: n.children.filter(live) } : n));
};

/** EN | 中文 switch. Keeps the visitor on the same page in the other language. */
export function LangToggle({ className = '' }) {
  const { pathname, search } = useLocation();
  return (
    <div className={`lang-toggle ${className}`} role="group" aria-label="Language / 语言">
      <a href={switchUrl('en', pathname, search)} className={LANG === 'en' ? 'is-on' : ''} aria-current={LANG === 'en' ? 'true' : undefined} lang="en" hrefLang="en">EN</a>
      <a href={switchUrl('zh', pathname, search)} className={LANG === 'zh' ? 'is-on' : ''} aria-current={LANG === 'zh' ? 'true' : undefined} lang="zh-CN" hrefLang="zh-CN">中文</a>
    </div>
  );
}

export default function Header() {
  const { settings, pages } = useContent();
  const nav = navFor(pages);
  // Static hosting serves pages as /about/ (folder + index.html); compare paths without the trailing slash.
  const pathname = useLocation().pathname.replace(/(.)\/+$/, '$1');
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const overHero = pathname === '/';

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
  }, [open]);

  const solid = scrolled || !overHero || open;

  return (
    <header className={`site-header ${solid ? 'is-solid' : 'is-clear'}`}>
      <div className="container site-header__row">
        <Link to="/" className="brand" aria-label={`${settings.siteName} — ${t('home', '首页')}`}>
          <img src={settings.logo || 'logo.png'} alt="" width="78" height="35" />
          <span className="brand__text">
            <strong>Trademark Global Search</strong>
            <small>{t('Your Map of Global Trademarks', '您的全球商标地图')}</small>
          </span>
        </Link>

        <nav className={`nav ${open ? 'is-open' : ''}`} aria-label={t('Main', '主导航')}>
          <ul>
            {nav.map((n) => (
              <li key={n.to} className={n.children ? 'has-sub' : ''}>
                <NavLink to={n.to} end={n.end} className={({ isActive }) => (isActive || (n.children && n.children.some((c) => c.to === pathname)) ? 'active' : '')}>
                  {n.label}
                </NavLink>
                {n.children && (
                  <ul className="sub">
                    {n.children.map((c) => (
                      <li key={c.to}><NavLink to={c.to} end>{c.label}</NavLink></li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
          <div className="nav__extra">
            <LangToggle />
            <Link to="/contact?service=trademark-preliminary-search" className="btn btn--gold btn--sm">{t('Request a search', '申请商标检索')}</Link>
          </div>
        </nav>

        <LangToggle className="lang-toggle--mobile" />
        <button className={`burger ${open ? 'is-open' : ''}`} aria-label={t('Menu', '菜单')} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          <span /><span /><span />
        </button>
      </div>
    </header>
  );
}
