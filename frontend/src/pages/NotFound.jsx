import { Link } from 'react-router-dom';
import { PageHero, useSeo } from '../components/ui.jsx';
import { t } from '../i18n.js';

export default function NotFound() {
  useSeo(t('Page not found', '页面未找到'));
  return (
    <>
      <PageHero title={t('This page is off the map', '该页面不在地图上')} crumbs={[{ label: t('Not found', '未找到') }]}>
        <p className="page-hero__lead">{t('The page you were looking for has moved or no longer exists.', '您访问的页面已移动或不存在。')}</p>
      </PageHero>
      <section className="section">
        <div className="container inline-ctas">
          <Link to="/" className="btn btn--navy">{t('Go to homepage', '返回首页')}</Link>
          <Link to="/services" className="btn btn--outline">{t('Browse services', '浏览服务项目')}</Link>
        </div>
      </section>
    </>
  );
}
