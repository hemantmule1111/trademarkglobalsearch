import { useCallback, useEffect, useMemo, useState } from 'react';
import { NavLink, Navigate, Route, Routes, Link } from 'react-router-dom';
import { api } from '../api.js';
import { useContent } from '../content.jsx';
import { Field, ImageField, ListEditor, RichEditor } from './editors.jsx';
import './admin.css';

export default function Admin() {
  const [st, setSt] = useState(null);
  const [err, setErr] = useState('');

  const load = useCallback(() => {
    api.admin('status').then(setSt).catch((e) => setErr(e.message));
  }, []);
  useEffect(() => {
    document.title = 'Admin | TMSG';
    load();
  }, [load]);

  if (err) return <div className="a-center"><div className="a-card"><h1>Admin unavailable</h1><p className="a-err">{err}</p></div></div>;
  if (!st) return <div className="a-center"><span className="spinner" /></div>;
  if (!st.authed) return <AuthScreen st={st} onDone={setSt} />;
  return <Dashboard st={st} setSt={setSt} />;
}

/* ---------- password input with show/hide (eye) button ---------- */
function PasswordInput(props) {
  const [show, setShow] = useState(false);
  return (
    <div className="a-pass">
      <input {...props} className="a-input" type={show ? 'text' : 'password'} />
      <button type="button" className="a-pass__toggle" onClick={() => setShow((v) => !v)} aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show} title={show ? 'Hide password' : 'Show password'}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
          <circle cx="12" cy="12" r="3" />
          {show && <path d="M3 3l18 18" />}
        </svg>
      </button>
    </div>
  );
}

/* ---------- login / first-time setup ---------- */
function AuthScreen({ st, onDone }) {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const setup = st.needsSetup;

  if (setup && st.configMissing) {
    return (
      <div className="a-center">
        <div className="a-card a-auth">
          <img src="logo.png" alt="TMSG" width="90" />
          <h1>One step before setup</h1>
          <p>For security, the admin account can only be created after the site owner adds a config file on the server:</p>
          <ol className="a-steps">
            <li>In your hosting file manager (or via FTP), copy <code>{st.configSample || 'config.sample.php'}</code> to <code>{st.configFile || 'config.php'}</code> in the site folder.</li>
            <li>Optionally edit it to set <code>notify_email</code> (where new inquiries are emailed).</li>
            <li>Reload this page and create your password.</li>
          </ol>
          <button className="a-btn a-btn--primary a-btn--block" onClick={() => window.location.reload()}>I’ve done this — reload</button>
        </div>
      </div>
    );
  }

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    if (setup && password !== confirm) return setErr('Passwords do not match.');
    setBusy(true);
    try {
      const r = await api.admin(setup ? 'setup' : 'login', { method: 'POST', body: { username, password }, csrf: st.csrf });
      onDone({ ...st, ...r, needsSetup: false });
    } catch (e2) {
      setErr(e2.message);
      setBusy(false);
    }
  };

  return (
    <div className="a-center">
      <form className="a-card a-auth" onSubmit={submit}>
        <img src="logo.png" alt="TMSG" width="90" />
        <h1>{setup ? 'Create admin account' : 'Sign in'}</h1>
        {setup && <p className="a-muted">First visit: choose the username and password you’ll use to manage the site.</p>}
        <Field label="Username"><input className="a-input" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" required /></Field>
        <Field label="Password" hint={setup ? 'At least 10 characters.' : null}>
          <PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={setup ? 'new-password' : 'current-password'} required minLength={setup ? 10 : 1} />
        </Field>
        {setup && <Field label="Confirm password"><PasswordInput value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" required /></Field>}
        {err && <p className="a-err">{err}</p>}
        <button className="a-btn a-btn--primary a-btn--block" disabled={busy}>{busy ? 'Please wait…' : setup ? 'Create account' : 'Sign in'}</button>
        <Link to="/" className="a-back">← Back to website</Link>
      </form>
    </div>
  );
}

/* ---------- dashboard ---------- */
function Dashboard({ st, setSt }) {
  const content = useContent();
  // Which language the content editors are editing. "_zh" fields hold the Chinese text.
  const [editLang, setEditLang] = useState(() => { try { return localStorage.getItem('tmsg-edit-lang') || 'en'; } catch { return 'en'; } });
  const chooseLang = (l) => { setEditLang(l); try { localStorage.setItem('tmsg-edit-lang', l); } catch { /* ignore */ } };
  const L = editLang === 'zh' ? '_zh' : '';
  const [inq, setInq] = useState(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);

  const notify = (msg, bad) => {
    setToast({ msg, bad });
    setTimeout(() => setToast(null), 3200);
  };
  const handleErr = (e) => {
    if (e.status === 401) setSt((s) => ({ ...s, authed: false }));
    notify(e.message, true);
    throw e;
  };

  const loadInq = useCallback(() => api.admin('inquiries').then((r) => setInq(r.items)).catch(handleErr), []); // eslint-disable-line
  useEffect(() => { loadInq().catch(() => {}); }, [loadInq]);
  // The public page data leaves out unpublished (draft) profiles; editors need the full copy,
  // otherwise saving the team list would drop them.
  const [fullLoaded, setFullLoaded] = useState(false);
  useEffect(() => {
    api.admin('content').then((r) => { content.setContent(r.content); setFullLoaded(true); }).catch((e) => { try { handleErr(e); } catch { /* already shown */ } });
  }, []); // eslint-disable-line

  const save = async (section, value) => {
    if (!fullLoaded) { notify('Still loading the full content — try again in a moment.', true); return; }
    setSaving(true);
    try {
      const r = await api.admin('save', { method: 'POST', body: { section, value }, csrf: st.csrf });
      content.setContent(r.content);
      window.__TMSG__ = r.content;
      notify('Saved. Changes are live.');
    } catch (e) {
      handleErr(e);
    } finally {
      setSaving(false);
    }
  };

  const logout = async () => {
    await api.admin('logout', { method: 'POST', csrf: st.csrf }).catch(() => {});
    setSt({ ...st, authed: false });
  };

  const newCount = (inq || []).filter((q) => q.status === 'new').length;

  return (
    <div className="a-shell">
      <aside className="a-nav">
        <Link to="/" className="a-nav__brand"><img src="logo.png" alt="" width="54" /> <span>Site admin</span></Link>
        <nav>
          <NavLink to="/admin/inquiries">Inquiries {newCount > 0 && <span className="a-badge">{newCount}</span>}</NavLink>
          <NavLink to="/admin/services">Services</NavLink>
          <NavLink to="/admin/team">Professionals</NavLink>
          <NavLink to="/admin/pages">Pages</NavLink>
          <NavLink to="/admin/settings">Site settings</NavLink>
          <NavLink to="/admin/account">Account</NavLink>
        </nav>
        <div className="a-lang">
          <span>Editing language</span>
          <div>
            <button className={editLang === 'en' ? 'is-on' : ''} onClick={() => chooseLang('en')}>English</button>
            <button className={editLang === 'zh' ? 'is-on' : ''} onClick={() => chooseLang('zh')}>中文</button>
          </div>
        </div>
        <div className="a-nav__foot">
          <span>Signed in as <b>{st.user}</b></span>
          <a href="./" target="_blank" rel="noreferrer">View site ↗</a>
          <a href="zh/" target="_blank" rel="noreferrer">查看中文网站 ↗</a>
          <button className="a-link" onClick={logout}>Sign out</button>
          <small title="Build version">Build {typeof __BUILD__ !== 'undefined' ? __BUILD__ : 'dev'}</small>
        </div>
      </aside>
      <main className="a-main">
        <Routes>
          <Route index element={<Navigate to="inquiries" replace />} />
          <Route path="inquiries" element={<Inquiries items={inq} setItems={setInq} reload={loadInq} csrf={st.csrf} onErr={handleErr} />} />
          <Route path="services" element={<ServicesAdmin save={save} saving={saving} csrf={st.csrf} L={L} />} />
          <Route path="team" element={<TeamAdmin save={save} saving={saving} csrf={st.csrf} L={L} />} />
          <Route path="pages" element={<PagesAdmin save={save} saving={saving} L={L} />} />
          <Route path="settings" element={<SettingsAdmin save={save} saving={saving} csrf={st.csrf} L={L} />} />
          <Route path="account" element={<Account csrf={st.csrf} notify={notify} />} />
          <Route path="*" element={<Navigate to="inquiries" replace />} />
        </Routes>
      </main>
      {toast && <div className={`a-toast ${toast.bad ? 'is-bad' : ''}`} role="status">{toast.msg}</div>}
    </div>
  );
}

/* ---------- inquiries ---------- */
const STATUSES = [
  ['new', 'New'],
  ['in-progress', 'In progress'],
  ['done', 'Done'],
  ['spam', 'Spam'],
];

function Inquiries({ items, setItems, reload, csrf, onErr }) {
  const [filter, setFilter] = useState('open');
  const [open, setOpen] = useState(null);
  const [notes, setNotes] = useState('');

  const list = useMemo(() => (items || []).filter((q) => (filter === 'all' ? true : filter === 'open' ? q.status === 'new' || q.status === 'in-progress' : q.status === filter)), [items, filter]);
  const cur = (items || []).find((q) => q.id === open);
  useEffect(() => setNotes(cur ? cur.notes || '' : ''), [open]); // eslint-disable-line

  const patch = (body) => api.admin('inquiry', { method: 'POST', body, csrf }).then((r) => setItems(r.items)).catch(onErr);
  const del = (id) => {
    if (!window.confirm('Delete this inquiry permanently?')) return;
    api.admin('inquiry-delete', { method: 'POST', body: { id }, csrf }).then((r) => { setItems(r.items); setOpen(null); }).catch(onErr);
  };
  const csv = () => {
    const cols = ['created', 'status', 'name', 'email', 'phone', 'company', 'country', 'service', 'mark', 'jurisdictions', 'message', 'notes'];
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const body = [cols.join(','), ...(items || []).map((q) => cols.map((c) => esc(q[c])).join(','))].join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([body], { type: 'text/csv' }));
    a.download = `inquiries-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };

  return (
    <section>
      <header className="a-head">
        <h1>Inquiries</h1>
        <div className="a-row">
          <select className="a-input a-input--auto" value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="open">Open</option>
            {STATUSES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            <option value="all">All</option>
          </select>
          <button className="a-btn a-btn--ghost" onClick={() => reload().catch(() => {})}>Refresh</button>
          <button className="a-btn a-btn--ghost" onClick={csv} disabled={!items || !items.length}>Export CSV</button>
        </div>
      </header>
      {!items ? <span className="spinner" /> : list.length === 0 ? (
        <p className="a-muted a-empty">No inquiries here yet. Messages from the contact form appear in this list.</p>
      ) : (
        <div className="inq">
          <ul className="inq__list">
            {list.map((q) => (
              <li key={q.id}>
                <button className={q.id === open ? 'is-on' : ''} onClick={() => setOpen(q.id)}>
                  <span className={`a-dot a-dot--${q.status}`} />
                  <span className="inq__who"><b>{q.name}</b><small>{q.lang === 'zh' && <span className="a-pill">中文</span>} {q.mark ? `Mark: ${q.mark}` : q.service}</small></span>
                  <time>{new Date(q.created).toLocaleDateString()}</time>
                </button>
              </li>
            ))}
          </ul>
          <div className="inq__detail">
            {!cur ? <p className="a-muted">Select an inquiry to read it.</p> : (
              <div className="a-card">
                <div className="a-head a-head--sm">
                  <h2>{cur.name}</h2>
                  <select className="a-input a-input--auto" value={cur.status} onChange={(e) => patch({ id: cur.id, status: e.target.value })}>
                    {STATUSES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                  </select>
                </div>
                <dl className="inq__dl">
                  {[['Email', <a href={`mailto:${cur.email}?subject=${encodeURIComponent('Re: your inquiry to Trademark Global Search')}`}>{cur.email}</a>], ['Phone', cur.phone], ['Company', cur.company], ['Country', cur.country], ['Service', cur.service], ['Mark', cur.mark], ['Jurisdictions', cur.jurisdictions], ['Language', cur.lang === 'zh' ? 'Chinese (中文) — reply in Chinese' : 'English'], ['Received', new Date(cur.created).toLocaleString()], ['Email notification', cur.mail]]
                    .filter(([, v]) => v)
                    .map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
                </dl>
                {cur.message && <div className="inq__msg">{cur.message}</div>}
                <Field label="Internal notes">
                  <textarea className="a-input" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
                </Field>
                <div className="a-row">
                  <button className="a-btn a-btn--primary" onClick={() => patch({ id: cur.id, notes })} disabled={notes === (cur.notes || '')}>Save notes</button>
                  <a className="a-btn a-btn--ghost" href={`mailto:${cur.email}?subject=${encodeURIComponent('Re: your inquiry to Trademark Global Search')}`}>Reply by email</a>
                  <button className="a-btn a-btn--danger" onClick={() => del(cur.id)}>Delete</button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

/* ---------- services ---------- */
function ServicesAdmin({ save, saving, csrf, L }) {
  const { services, categories } = useContent().raw;
  return (
    <section>
      <header className="a-head"><h1>Services</h1></header>
      <ListEditor
        items={services}
        itemLabel="service"
        titleKey="title"
        saving={saving}
        onSave={(list) => save('services', list)}
        blank={{ title: 'New service', slug: '', category: categories[0] ? categories[0].key : '', summary: '', image: '', featured: false, body: '<p></p>' }}
        renderForm={(s, up) => (
          <div className="a-form">
            <div className="a-grid2">
              <Field label={`Title${zhTag(L)}`}><input className="a-input" value={s['title' + L] || ''} placeholder={L ? s.title : ''} onChange={(e) => up({ ['title' + L]: e.target.value })} /></Field>
              <Field label="URL slug" hint={`/services/${s.slug || '…'} — leave empty to generate`}><input className="a-input" value={s.slug} onChange={(e) => up({ slug: e.target.value })} /></Field>
            </div>
            <div className="a-grid2">
              <Field label="Category">
                <select className="a-input" value={s.category} onChange={(e) => up({ category: e.target.value })}>
                  {categories.map((c) => <option key={c.key} value={c.key}>{(L && c.label_zh) || c.label}</option>)}
                </select>
              </Field>
              <label className="a-check"><input type="checkbox" checked={!!s.featured} onChange={(e) => up({ featured: e.target.checked })} /> Show on homepage (“Most requested”)</label>
            </div>
            <Field label={`Summary (card text & search snippet)${zhTag(L)}`}><textarea className="a-input" rows={2} value={s['summary' + L] || ''} placeholder={L ? s.summary : ''} onChange={(e) => up({ ['summary' + L]: e.target.value })} /></Field>
            <Field label={`Button label on the service page${zhTag(L)}`} hint="Leave empty for “Get a quote”."><input className="a-input" value={s['ctaLabel' + L] || ''} placeholder={L ? s.ctaLabel : 'Get a quote'} onChange={(e) => up({ ['ctaLabel' + L]: e.target.value })} /></Field>
            <ImageField value={s.image} onChange={(v) => up({ image: v })} csrf={csrf} />
            <div className="a-field"><span>Description{zhTag(L)}</span><RichEditor key={s.id + L} value={s['body' + L] || ''} onChange={(v) => up({ ['body' + L]: v })} /></div>
          </div>
        )}
      />
    </section>
  );
}

/* ---------- team ---------- */
function TeamAdmin({ save, saving, csrf, L }) {
  const { team } = useContent().raw;
  return (
    <section>
      <header className="a-head"><h1>Professionals</h1></header>
      <ListEditor
        items={team}
        itemLabel="person"
        titleKey="name"
        saving={saving}
        onSave={(list) => save('team', list)}
        blank={{ name: 'New professional', slug: '', role: '', region: '', mapLabel: '', coords: null, image: '', featured: false, bio: '<p></p>' }}
        renderForm={(p, up) => (
          <div className="a-form">
            <div className="a-grid2">
              <Field label={`Name${zhTag(L)}`} hint={L ? 'Chinese name, if any (e.g. 汪涛). Leave empty to show the English name.' : null}>{L
                ? <input className="a-input" value={p.name_zh || ''} placeholder={p.name} onChange={(e) => up({ name_zh: e.target.value })} />
                : <input className="a-input" value={p.name} onChange={(e) => up({ name: e.target.value })} />}</Field>
              <Field label="URL slug" hint={`/team/${p.slug || '…'}`}><input className="a-input" value={p.slug} onChange={(e) => up({ slug: e.target.value })} /></Field>
            </div>
            <div className="a-grid2">
              <Field label={`Role / title${zhTag(L)}`}><input className="a-input" value={p['role' + L] || ''} placeholder={L ? p.role : ''} onChange={(e) => up({ ['role' + L]: e.target.value })} /></Field>
              <Field label={`Region (shown on card)${zhTag(L)}`}><input className="a-input" value={p['region' + L] || ''} placeholder={L ? p.region : ''} onChange={(e) => up({ ['region' + L]: e.target.value })} /></Field>
            </div>
            <div className="a-grid2">
              <Field label={`Globe label${zhTag(L)}`} hint="Short country name shown on the homepage globe"><input className="a-input" value={p['mapLabel' + L] || ''} placeholder={L ? p.mapLabel : ''} onChange={(e) => up({ ['mapLabel' + L]: e.target.value })} /></Field>
              <Field label="Globe position (longitude, latitude)" hint="e.g. 139.69, 35.68 for Tokyo. Leave empty to hide from globe.">
                <input
                  className="a-input"
                  defaultValue={p.coords ? p.coords.join(', ') : ''}
                  key={p.id}
                  onBlur={(e) => {
                    const m = e.target.value.split(',').map((x) => parseFloat(x));
                    up({ coords: m.length === 2 && m.every((n) => !isNaN(n)) ? m : null });
                  }}
                />
              </Field>
            </div>
            <div className="a-grid2">
              <Field label="Section on the Team page">
                <select className="a-input" value={p.group || 'partner'} onChange={(e) => up({ group: e.target.value })}>
                  <option value="team">TMSG Team</option>
                  <option value="partner">Local Counsel &amp; IP Partners</option>
                </select>
              </Field>
              <div>
                <label className="a-check"><input type="checkbox" checked={!!p.featured} onChange={(e) => up({ featured: e.target.checked })} /> Feature on homepage (founder / day-to-day contacts)</label>
                <label className="a-check"><input type="checkbox" checked={!!p.draft} onChange={(e) => up({ draft: e.target.checked })} /> Draft — hide from the public until approved</label>
              </div>
            </div>
            <Field label={`Homepage intro line${zhTag(L)}`} hint="One sentence shown under the photo on the homepage."><input className="a-input" value={p['homeBlurb' + L] || ''} placeholder={L ? p.homeBlurb : ''} onChange={(e) => up({ ['homeBlurb' + L]: e.target.value })} /></Field>
            <Field label={`Areas of expertise${zhTag(L)}`}><textarea className="a-input" rows={2} value={p['expertise' + L] || ''} placeholder={L ? p.expertise : ''} onChange={(e) => up({ ['expertise' + L]: e.target.value })} /></Field>
            <ImageField label="Photo" value={p.image} onChange={(v) => up({ image: v })} csrf={csrf} />
            <div className="a-field"><span>Biography{zhTag(L)}</span><RichEditor key={p.id + L} value={p['bio' + L] || ''} onChange={(v) => up({ ['bio' + L]: v })} minHeight={340} /></div>
          </div>
        )}
      />
    </section>
  );
}

/* ---------- pages ---------- */
function PagesAdmin({ save, saving, L }) {
  const { pages } = useContent().raw;
  const [draft, setDraft] = useState(pages);
  const [tab, setTab] = useState('about');
  useEffect(() => setDraft(pages), [pages]);
  const labels = { about: 'TMSG Profile (/about)', why: 'Why choose us (/why-choose-us)', contact: 'Contact (/contact)', cases: 'Case studies (/case-studies)', network: 'Global network (/global-network)', insights: 'Insights (/insights)' };
  const dirty = JSON.stringify(draft) !== JSON.stringify(pages);
  return (
    <section>
      <header className="a-head">
        <h1>Pages</h1>
        <button className="a-btn a-btn--primary" disabled={!dirty || saving} onClick={() => save('pages', draft).catch(() => {})}>{saving ? 'Saving…' : 'Save pages'}</button>
      </header>
      <div className="a-tabs">
        {Object.keys(draft).map((k) => <button key={k} className={tab === k ? 'is-on' : ''} onClick={() => setTab(k)}>{labels[k] || k}</button>)}
      </div>
      <div className="a-form">
        <Field label={`Title${zhTag(L)}`}><input className="a-input" value={draft[tab]['title' + L] || ''} placeholder={L ? draft[tab].title : ''} onChange={(e) => setDraft({ ...draft, [tab]: { ...draft[tab], ['title' + L]: e.target.value } })} /></Field>
        {tab === 'why' && <p className="a-muted">Tip: a paragraph that is entirely <b>bold</b> becomes a card heading on the “Why choose us” page and homepage.</p>}
        <div className="a-field"><span>Content{zhTag(L)}</span><RichEditor key={tab + L} value={draft[tab]['body' + L] || ''} onChange={(v) => setDraft((d) => ({ ...d, [tab]: { ...d[tab], ['body' + L]: v } }))} minHeight={380} /></div>
      </div>
    </section>
  );
}

/* ---------- settings ---------- */
// [key, label, type, translatable]
const SETTING_FIELDS = [
  ['siteName', 'Company name'],
  ['heroTitle', 'Homepage headline (page title)', 'input', true],
  ['description', 'Short description (homepage intro, search engines)', 'textarea', true],
  ['tagline', 'Services section heading', 'input', true],
  ['subTagline', 'Services section sub-heading', 'input', true],
  ['contactName', 'Contact person'],
  ['phone', 'Phone'],
  ['email', 'Email'],
  ['address', 'Office address'],
  ['emailDirect', 'Direct email (shown on Contact page)'],
  ['heroText', 'Homepage introduction', 'textarea', true],
  ['heroEmphasis', 'Highlighted words in the homepage heading', 'input', true],
  ['quoteNote', 'Quote note (footer, Contact page)', 'textarea', true],
  ['legalNote', 'Legal notice (footer)', 'textarea', true],
  ['privacyNote', 'Privacy notice (under the inquiry form)', 'textarea', true],
];

const zhTag = (L) => (L ? ' — 中文' : '');

function SettingsAdmin({ save, saving, csrf, L }) {
  const { settings, categories } = useContent().raw;
  const [d, setD] = useState(settings);
  const [cats, setCats] = useState(categories);
  useEffect(() => setD(settings), [settings]);
  useEffect(() => setCats(categories), [categories]);
  const dirty = JSON.stringify(d) !== JSON.stringify(settings);
  const catsDirty = JSON.stringify(cats) !== JSON.stringify(categories);
  const set = (k, v) => setD((x) => ({ ...x, [k]: v }));

  return (
    <section>
      <header className="a-head">
        <h1>Site settings</h1>
        <button className="a-btn a-btn--primary" disabled={!dirty || saving} onClick={() => save('settings', d).catch(() => {})}>{saving ? 'Saving…' : 'Save settings'}</button>
      </header>
      <div className="a-form">
        <div className="a-grid2">
          {SETTING_FIELDS.map(([k0, label, type, tr]) => {
            const k = tr ? k0 + L : k0;
            const ph = tr && L ? d[k0] : '';
            return (
              <Field key={k0} label={label + (tr ? zhTag(L) : '')}>
                {type === 'textarea'
                  ? <textarea className="a-input" rows={3} value={d[k] || ''} placeholder={ph} onChange={(e) => set(k, e.target.value)} />
                  : <input className="a-input" value={d[k] || ''} placeholder={ph} onChange={(e) => set(k, e.target.value)} />}
              </Field>
            );
          })}
        </div>
        <label className="a-check"><input type="checkbox" checked={!!d.showStats} onChange={(e) => set('showStats', e.target.checked)} /> Show homepage figures (only after management approves the numbers and wording)</label>
        <label className="a-check"><input type="checkbox" checked={!!d.showNamedAwards} onChange={(e) => set('showNamedAwards', e.target.checked)} /> Name the awards on the About page and show their images (only after public use is cleared; otherwise a generic “Recognition” card is shown and the award images are not served)</label>
        <label className="a-check"><input type="checkbox" checked={!!d.searchIndexing} onChange={(e) => set('searchIndexing', e.target.checked)} /> Allow search engines to index this site (tick only on the production release; leave off on staging)</label>
        <ImageField label="Logo" value={d.logo} onChange={(v) => set('logo', v)} csrf={csrf} />
        <div className="a-field">
          <span>Homepage figures{zhTag(L)}</span>
          <div className="a-stats">
            {(d.stats || []).map((s, i) => (
              <div key={i} className="a-row">
                <input className="a-input a-input--short" value={s['value' + L] || ''} placeholder={L ? s.value : ''} onChange={(e) => set('stats', d.stats.map((x, j) => (j === i ? { ...x, ['value' + L]: e.target.value } : x)))} />
                <input className="a-input" value={s['label' + L] || ''} placeholder={L ? s.label : ''} onChange={(e) => set('stats', d.stats.map((x, j) => (j === i ? { ...x, ['label' + L]: e.target.value } : x)))} />
              </div>
            ))}
          </div>
        </div>
      </div>

      <header className="a-head a-head--sub">
        <h2>Service categories</h2>
        <button className="a-btn a-btn--primary" disabled={!catsDirty || saving} onClick={() => save('categories', cats).catch(() => {})}>Save categories</button>
      </header>
      <div className="a-form">
        {cats.map((c, i) => (
          <div key={i} className="a-row">
            <input className="a-input" value={c['label' + L] || ''} placeholder={L ? c.label : ''} onChange={(e) => setCats(cats.map((x, j) => (j === i ? { ...x, ['label' + L]: e.target.value } : x)))} />
            <code className="a-muted">{c.key || '(new)'}</code>
            <button className="a-btn a-btn--sm a-btn--danger" onClick={() => setCats(cats.filter((_, j) => j !== i))}>Remove</button>
          </div>
        ))}
        <button className="a-btn a-btn--ghost" onClick={() => setCats([...cats, { key: '', label: 'New category' }])}>+ Add category</button>
      </div>
    </section>
  );
}

/* ---------- account ---------- */
function Account({ csrf, notify }) {
  const [cur, setCur] = useState('');
  const [next, setNext] = useState('');
  const [err, setErr] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    try {
      await api.admin('password', { method: 'POST', body: { current: cur, next }, csrf });
      setCur(''); setNext('');
      notify('Password changed.');
    } catch (e2) { setErr(e2.message); }
  };
  return (
    <section>
      <header className="a-head"><h1>Account</h1></header>
      <form className="a-card a-form a-narrow" onSubmit={submit}>
        <h2>Change password</h2>
        <Field label="Current password"><PasswordInput value={cur} onChange={(e) => setCur(e.target.value)} autoComplete="current-password" required /></Field>
        <Field label="New password" hint="At least 10 characters."><PasswordInput value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" minLength={10} required /></Field>
        {err && <p className="a-err">{err}</p>}
        <button className="a-btn a-btn--primary">Update password</button>
      </form>
      <div className="a-card a-narrow">
        <h2>Backup</h2>
        <p className="a-muted">Download all site content (services, professionals, pages, settings) as a JSON file.</p>
        <a className="a-btn a-btn--ghost" href="api/admin.php?action=backup">Download backup</a>
      </div>
    </section>
  );
}
