import { useEffect, useRef, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { useContent } from '../content.jsx';
import { api } from '../api.js';
import { LANG, t } from '../i18n.js';
import { Arrow, Icon, PageHero, useSeo } from '../components/ui.jsx';

export default function Contact() {
  const { settings, pages } = useContent();
  useSeo(t('Contact us', '联系我们'));
  const { hash } = useLocation();
  const formRef = useRef(null);

  useEffect(() => {
    if (hash === '#form' && formRef.current) {
      setTimeout(() => formRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
    }
  }, [hash]);

  const mapSrc = `https://maps.google.com/maps?q=${encodeURIComponent(settings.address)}&z=14&hl=${LANG === 'zh' ? 'zh-CN' : 'en'}&output=embed`;
  const officeImg = (pages.contact.body.match(/<img[^>]+src="([^"]+)"/) || [])[1];

  return (
    <>
      <PageHero eyebrow={t('Contact us', '联系我们')} title={t('Let’s talk about your mark', '聊聊您的商标')} crumbs={[{ label: t('Contact us', '联系我们') }]}>
        <p className="page-hero__lead">{settings.quoteNote}</p>
      </PageHero>
      <section className="section">
        <div className="container contact-grid">
          <div ref={formRef} id="form" className="contact-form-wrap">
            <InquiryForm />
          </div>
          <aside className="contact-side">
            <div className="contact-card contact-card--big">
              <h3>{settings.siteName}</h3>
              <ul>
                <li><Icon name="user" size={18} /><div><small>{t('Attn.', '联系人')}</small>{settings.contactName}</div></li>
                <li><Icon name="phone" size={18} /><div><small>{t('Phone', '电话')}</small><a href={`tel:${settings.phone.replace(/[^\d+]/g, '')}`}>{settings.phone}</a></div></li>
                <li><Icon name="mail" size={18} /><div><small>{t('General inquiries', '一般咨询')}</small><a href={`mailto:${settings.email}`}>{settings.email}</a></div></li>
                {settings.emailDirect && <li><Icon name="mail" size={18} /><div><small>{t('Direct', '直接联系')}</small><a href={`mailto:${settings.emailDirect}`}>{settings.emailDirect}</a></div></li>}
                <li><Icon name="pin" size={18} /><div><small>{t('Office', '办公地址')}</small>{settings.address}</div></li>
              </ul>
            </div>
            {officeImg && <img src={officeImg} alt={t('Greenwich Office Park', '格林威治办公园区')} className="office-img" loading="lazy" />}
          </aside>
        </div>
        <div className="container">
          <div className="map">
            <iframe title={t('Office location map', '办公室位置地图')} src={mapSrc} loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
          </div>
        </div>
      </section>
    </>
  );
}

export function InquiryForm() {
  const { services, raw, settings } = useContent();
  const [params] = useSearchParams();

  // ?service= accepts a service slug (preferred) or an English title.
  const findSlug = (v) => {
    if (!v) return '';
    const s = services.find((x) => x.slug === v) || raw.services.find((x) => x.title === v);
    return s ? s.slug : '';
  };

  const [f, setF] = useState(() => ({
    name: '', email: '', phone: '', company: '', country: '',
    service: findSlug(params.get('service')),
    mark: params.get('mark') || '',
    jurisdictions: params.get('jurisdictions') || '',
    message: params.get('message') || '',
    website: '',
  }));
  const [state, setState] = useState({ status: 'idle', error: '', fields: {} });

  useEffect(() => {
    setF((x) => ({
      ...x,
      service: params.get('service') ? findSlug(params.get('service')) : x.service,
      mark: params.get('mark') || x.mark,
      jurisdictions: params.get('jurisdictions') || x.jurisdictions,
      message: params.get('message') || x.message,
    }));
  }, [params]); // eslint-disable-line

  const on = (k) => (e) => {
    setF((x) => ({ ...x, [k]: e.target.value }));
    // The red marking goes away as soon as the visitor fixes that field.
    setState((s) => (s.fields[k] ? { ...s, fields: Object.fromEntries(Object.entries(s.fields).filter(([key]) => key !== k)) } : s));
  };
  const isSearch = /search/.test(f.service) || f.mark;

  const submit = async (e) => {
    e.preventDefault();
    // Checked here as well as on the server, because the e-mail relay used on static hosting does not validate.
    const fields = {};
    if (f.name.trim().length < 2) fields.name = t('Please enter your name.', '请输入您的姓名。');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) fields.email = t('Please enter a valid email address.', '请输入有效的电子邮箱地址。');
    if (f.message.trim().length < 2 && !f.mark.trim()) fields.message = t('Tell us a little about what you need.', '请简要说明您的需求。');
    if (Object.keys(fields).length) {
      // Name the fields in the message and jump to the first one, so the problem is never out of sight.
      const names = { name: t('Full name', '姓名'), email: t('Email', '电子邮箱'), message: t('How can we help?', '需要我们提供哪些帮助？') };
      const list = Object.keys(fields).map((k) => t(`“${names[k]}”`, `“${names[k]}”`)).join(t(', ', '、'));
      setState({ status: 'error', error: t(`Please check the highlighted fields: ${list}`, `请检查标红的字段：${list}`), fields });
      const form = e.currentTarget;
      setTimeout(() => {
        const el = form.querySelector('.has-err input, .has-err textarea');
        if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.focus({ preventScroll: true }); }
      }, 30);
      return;
    }

    setState({ status: 'sending', error: '', fields: {} });
    // The team always sees the English service name; `lang` tells them which language to reply in.
    const rawService = raw.services.find((s) => s.slug === f.service);
    const relay = {
      to: settings.email || 'support@trademarkglobalsearch.com',
      page: window.location.href,
      // One Web3Forms key per recipient, set in content settings (see tools/i18n/apply-static-2026-12-06.mjs).
      web3formsKeys: [settings.web3formsKey, ...(settings.web3formsExtraKeys || [])].filter(Boolean),
      failMsg: t(
        `Sorry, your message could not be sent. Please e-mail us at ${settings.email} or call ${settings.phone}.`,
        `抱歉，留言未能发送。请发送电子邮件至 ${settings.email} 或致电 ${settings.phone}。`
      ),
    };
    try {
      await api.contact({ ...f, service: rawService ? rawService.title : 'General inquiry', lang: LANG }, relay);
      setState({ status: 'sent', error: '', fields: {} });
    } catch (err) {
      setState({ status: 'error', error: err.message, fields: err.fields || {} });
    }
  };

  if (state.status === 'sent') {
    return (
      <div className="form-done" role="status">
        <span className="form-done__icon"><Icon name="check" size={28} /></span>
        <h2>{t(`Thank you, ${f.name.split(' ')[0] || 'we got it'}.`, `谢谢您，${f.name}！`)}</h2>
        <p>
          {t('Your message has been received. Our team will reply to', '我们已收到您的留言，团队将回复至')}{' '}
          <strong>{f.email}</strong>{t('.', '。')}
        </p>
        <button className="btn btn--outline" onClick={() => { setF((x) => ({ ...x, message: '', mark: '' })); setState({ status: 'idle', error: '', fields: {} }); }}>
          {t('Send another message', '再发送一条留言')}
        </button>
      </div>
    );
  }

  const err = (k) => state.fields[k] && <span className="field__err">{state.fields[k]}</span>;

  return (
    <form className="form" onSubmit={submit} noValidate>
      <h2>{t('Send us a message', '在线留言')}</h2>
      <div className="form__row">
        <label className={`field ${state.fields.name ? 'has-err' : ''}`}>
          <span>{t('Full name', '姓名')} *</span>
          <input value={f.name} onChange={on('name')} required autoComplete="name" maxLength={120} />
          {err('name')}
        </label>
        <label className={`field ${state.fields.email ? 'has-err' : ''}`}>
          <span>{t('Email', '电子邮箱')} *</span>
          <input type="email" value={f.email} onChange={on('email')} required autoComplete="email" maxLength={160} />
          {err('email')}
        </label>
      </div>
      <div className="form__row">
        <label className="field">
          <span>{t('Phone', '电话')}</span>
          <input type="tel" value={f.phone} onChange={on('phone')} autoComplete="tel" maxLength={60} />
        </label>
        <label className="field">
          <span>{t('Company', '公司名称')}</span>
          <input value={f.company} onChange={on('company')} autoComplete="organization" maxLength={160} />
        </label>
      </div>
      <div className="form__row">
        <label className="field">
          <span>{t('Service', '咨询服务')}</span>
          <select value={f.service} onChange={on('service')}>
            <option value="">{t('General inquiry', '一般咨询')}</option>
            {services.map((s) => <option key={s.slug} value={s.slug}>{s.title}</option>)}
          </select>
        </label>
        <label className="field">
          <span>{t('Your country', '所在国家/地区')}</span>
          <input value={f.country} onChange={on('country')} autoComplete="country-name" maxLength={80} />
        </label>
      </div>
      {isSearch && (
        <div className="form__row form__row--highlight">
          <label className="field">
            <span>{t('Trademark to check', '待查询商标')}</span>
            <input value={f.mark} onChange={on('mark')} maxLength={160} placeholder={t('Word mark or brand name', '文字商标或品牌名称')} />
          </label>
          <label className="field">
            <span>{t('Countries / regions', '国家/地区')}</span>
            <input value={f.jurisdictions} onChange={on('jurisdictions')} maxLength={300} placeholder={t('e.g. US, EU, China', '例如：美国、欧盟、中国')} />
          </label>
        </div>
      )}
      <label className={`field ${state.fields.message ? 'has-err' : ''}`}>
        <span>{t('How can we help?', '需要我们提供哪些帮助？')} {isSearch ? '' : '*'}</span>
        <textarea rows={5} value={f.message} onChange={on('message')} maxLength={5000} placeholder={t('Goods/services covered, timing, any existing registrations…', '涉及的商品/服务、时间安排、已有注册情况等…')} />
        {err('message')}
      </label>
      <label className="hp" aria-hidden="true">
        Website <input tabIndex={-1} autoComplete="off" value={f.website} onChange={on('website')} />
      </label>
      {state.status === 'error' && <p className="form__error" role="alert">{state.error}</p>}
      <button className="btn btn--gold btn--lg" disabled={state.status === 'sending'}>
        {state.status === 'sending' ? t('Sending…', '发送中…') : <>{t('Send message', '提交留言')} <Arrow /></>}
      </button>
      <p className="form__fine">{settings.privacyNote || t('We use your details only to respond to this inquiry.', '您的信息仅用于回复本次咨询。')}</p>
    </form>
  );
}
