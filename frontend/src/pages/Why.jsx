import { useMemo } from 'react';
import { useContent } from '../content.jsx';
import { Html, PageHero, Reveal, useSeo } from '../components/ui.jsx';
import { CtaBand } from './Home.jsx';
import { t } from '../i18n.js';

export default function Why() {
  const { pages } = useContent();
  const page = pages.why;
  useSeo(page.title);
  const pillars = useMemo(() => {
    const doc = new DOMParser().parseFromString(`<div>${page.body}</div>`, 'text/html');
    const out = [];
    doc.body.firstChild.childNodes.forEach((el) => {
      const t = (el.textContent || '').trim();
      if (!t) return;
      const strong = el.querySelector && el.querySelector('strong, b');
      if ((strong && strong.textContent.trim() === t) || /^H\d/.test(el.tagName)) out.push({ title: t, html: '' });
      else if (out.length) out[out.length - 1].html += el.outerHTML || t;
    });
    return out;
  }, [page.body]);

  return (
    <>
      <PageHero eyebrow={t('About us', '关于我们')} title={page.title} crumbs={[{ label: t('About us', '关于我们'), to: '/about' }, { label: page.title }]}>
        <p className="page-hero__lead">{t('Four commitments that shape every matter we handle.', '贯穿我们每一项服务的四项承诺。')}</p>
      </PageHero>
      <section className="section">
        <div className="container">
          {pillars.length ? (
            <div className="why-cards">
              {pillars.map((p, i) => (
                <Reveal key={p.title} delay={i * 80} className="why-card">
                  <span className="why-card__n">{String(i + 1).padStart(2, '0')}</span>
                  <h2>{p.title}</h2>
                  <Html html={p.html} />
                </Reveal>
              ))}
            </div>
          ) : (
            <Html html={page.body} className="narrow" />
          )}
        </div>
      </section>
      <CtaBand />
    </>
  );
}
