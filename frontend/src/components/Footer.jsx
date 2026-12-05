import { Link } from 'react-router-dom';
import { useContent } from '../content.jsx';
import { t } from '../i18n.js';
import { Icon } from './ui.jsx';
import { LangToggle } from './Header.jsx';

export default function Footer() {
  const { settings, categories, services, pages } = useContent();
  const year = new Date().getFullYear();
  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div className="footer-brand">
          <img src={settings.logo || 'logo.png'} alt={settings.siteName} width="110" height="49" className="footer-logo" />
          <p>{settings.description}</p>
          <LangToggle className="lang-toggle--footer" />
        </div>
        <div>
          <h3>{t('Services', '服务项目')}</h3>
          <ul>
            {categories.map((c) => (
              <li key={c.key}>
                <Link to={`/services?cat=${c.key}`}>{c.label}</Link>{' '}
                <span className="count">{services.filter((s) => s.category === c.key).length}</span>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3>{t('Company', '关于公司')}</h3>
          <ul>
            <li><Link to="/about">{t('TMSG Profile', 'TMSG 简介')}</Link></li>
            <li><Link to="/why-choose-us">{t('Why choose us', '为何选择我们')}</Link></li>
            <li><Link to="/team">{t('Team', '团队')}</Link></li>
            {[['cases', '/case-studies', t('Case Studies', '经典案例')], ['network', '/global-network', t('Global Network', '全球合作网络')], ['insights', '/insights', t('Insights', '专业文章')]]
              .filter(([k]) => pages[k] && !pages[k].draft)
              .map(([k, to, label]) => <li key={k}><Link to={to}>{label}</Link></li>)}
            <li><Link to="/contact">{t('Contact', '联系我们')}</Link></li>
          </ul>
        </div>
        <div>
          <h3>{t('Get in touch', '联系方式')}</h3>
          <ul className="footer-contact">
            <li><Icon name="phone" size={16} /><a href={`tel:${settings.phone.replace(/[^\d+]/g, '')}`}>{settings.phone}</a></li>
            <li><Icon name="mail" size={16} /><a href={`mailto:${settings.email}`}>{settings.email}</a></li>
            <li><Icon name="pin" size={16} /><span>{settings.address}</span></li>
          </ul>
        </div>
      </div>
      <div className="container footer-notes">
        {settings.quoteNote && <p>{settings.quoteNote}</p>}
        {settings.legalNote && <p>{settings.legalNote}</p>}
      </div>
      <div className="container footer-bottom">
        <span>© 2016–{year} {settings.siteName}. {t('All rights reserved.', '版权所有。')}</span>
      </div>
    </footer>
  );
}
