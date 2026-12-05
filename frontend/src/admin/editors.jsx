import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';

/* ---------- Rich text (contentEditable + HTML source toggle) ---------- */
export function RichEditor({ value, onChange, minHeight = 260 }) {
  const ref = useRef(null);
  const [source, setSource] = useState(false);

  // only push external value into the DOM when it differs (keeps caret position while typing)
  useEffect(() => {
    if (!source && ref.current && ref.current.innerHTML !== (value || '')) ref.current.innerHTML = value || '';
  }, [value, source]);

  const exec = (cmd, arg) => {
    ref.current.focus();
    document.execCommand(cmd, false, arg);
    onChange(ref.current.innerHTML);
  };
  const link = () => {
    const url = window.prompt('Link URL (https://… or /page)');
    if (url) exec('createLink', url);
  };

  return (
    <div className="rte">
      <div className="rte__bar">
        {!source && (
          <>
            <button type="button" onClick={() => exec('bold')} title="Bold"><b>B</b></button>
            <button type="button" onClick={() => exec('italic')} title="Italic"><i>I</i></button>
            <button type="button" onClick={() => exec('formatBlock', 'H3')} title="Heading">H</button>
            <button type="button" onClick={() => exec('formatBlock', 'P')} title="Paragraph">¶</button>
            <button type="button" onClick={() => exec('insertUnorderedList')} title="Bullet list">• List</button>
            <button type="button" onClick={() => exec('insertOrderedList')} title="Numbered list">1. List</button>
            <button type="button" onClick={link} title="Link">Link</button>
            <button type="button" onClick={() => exec('removeFormat')} title="Clear formatting">Clear</button>
          </>
        )}
        <button type="button" className="rte__toggle" onClick={() => setSource((s) => !s)}>{source ? 'Visual' : 'HTML'}</button>
      </div>
      {source ? (
        <textarea className="rte__src" style={{ minHeight }} value={value || ''} onChange={(e) => onChange(e.target.value)} spellCheck={false} />
      ) : (
        <div
          ref={ref}
          className="rte__area prose"
          style={{ minHeight }}
          contentEditable
          suppressContentEditableWarning
          onInput={(e) => onChange(e.currentTarget.innerHTML)}
          onPaste={(e) => {
            // paste as plain text to avoid importing Word/website styling
            e.preventDefault();
            const text = e.clipboardData.getData('text/plain');
            document.execCommand('insertText', false, text);
          }}
        />
      )}
    </div>
  );
}

/* ---------- Image picker with upload ---------- */
export function ImageField({ value, onChange, csrf, label = 'Image' }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const upload = async (file) => {
    if (!file) return;
    setBusy(true);
    setErr('');
    const form = new FormData();
    form.append('file', file);
    try {
      const r = await api.admin('upload', { method: 'POST', form, csrf });
      onChange(r.url);
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="a-field">
      <span>{label}</span>
      <div className="imgfield">
        {value ? <img src={value} alt="" /> : <div className="imgfield__empty">No image</div>}
        <div className="imgfield__ctl">
          <label className="a-btn a-btn--sm">
            {busy ? 'Uploading…' : 'Upload new'}
            <input type="file" accept="image/png,image/jpeg,image/gif,image/webp" hidden onChange={(e) => upload(e.target.files[0])} />
          </label>
          <input className="a-input" value={value || ''} onChange={(e) => onChange(e.target.value)} placeholder="uploads/…" />
          {err && <small className="a-err">{err}</small>}
        </div>
      </div>
    </div>
  );
}

/* ---------- Generic list editor (services, team) ---------- */
export function ListEditor({ items, onSave, titleKey, renderForm, blank, saving, itemLabel }) {
  const [list, setList] = useState(items);
  const [sel, setSel] = useState(items[0] ? items[0].id : null);
  const [dirty, setDirty] = useState(false);
  const [filter, setFilter] = useState('');

  useEffect(() => { setList(items); setDirty(false); }, [items]);

  // warn before leaving with unsaved changes
  useEffect(() => {
    const h = (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);

  const current = list.find((x) => x.id === sel);
  const update = (patch) => { setList((l) => l.map((x) => (x.id === sel ? { ...x, ...patch } : x))); setDirty(true); };
  const move = (dir) => {
    const i = list.findIndex((x) => x.id === sel);
    const j = i + dir;
    if (j < 0 || j >= list.length) return;
    const next = [...list];
    [next[i], next[j]] = [next[j], next[i]];
    setList(next);
    setDirty(true);
  };
  const add = () => {
    const id = Math.max(0, ...list.map((x) => +x.id || 0)) + 1;
    setList((l) => [...l, { ...blank, id }]);
    setSel(id);
    setDirty(true);
  };
  const remove = () => {
    if (!current || !window.confirm(`Delete “${current[titleKey] || 'untitled'}”? This takes effect when you click Save.`)) return;
    const i = list.findIndex((x) => x.id === sel);
    const next = list.filter((x) => x.id !== sel);
    setList(next);
    setSel(next[Math.max(0, i - 1)] ? next[Math.max(0, i - 1)].id : null);
    setDirty(true);
  };

  const shown = list.filter((x) => !filter || (x[titleKey] || '').toLowerCase().includes(filter.toLowerCase()));

  return (
    <div className="listed">
      <div className="listed__side">
        <input className="a-input" placeholder={`Filter ${itemLabel}s…`} value={filter} onChange={(e) => setFilter(e.target.value)} />
        <ul>
          {shown.map((x) => (
            <li key={x.id}>
              <button className={x.id === sel ? 'is-on' : ''} onClick={() => setSel(x.id)}>
                {x[titleKey] || <em>Untitled</em>}
                {x.featured && <span className="a-pill">Home</span>}
                {x.draft && <span className="a-pill a-pill--draft">Draft</span>}
              </button>
            </li>
          ))}
        </ul>
        <button className="a-btn a-btn--ghost" onClick={add}>+ Add {itemLabel}</button>
      </div>
      <div className="listed__main">
        <div className="a-savebar">
          <span>{dirty ? 'Unsaved changes' : 'All changes saved'}</span>
          <div>
            <button className="a-btn a-btn--sm a-btn--ghost" onClick={() => move(-1)} disabled={!current} title="Move up">↑</button>
            <button className="a-btn a-btn--sm a-btn--ghost" onClick={() => move(1)} disabled={!current} title="Move down">↓</button>
            <button className="a-btn a-btn--sm a-btn--danger" onClick={remove} disabled={!current}>Delete</button>
            <button className="a-btn a-btn--primary" disabled={!dirty || saving} onClick={() => onSave(list).then(() => setDirty(false)).catch(() => {})}>
              {saving ? 'Saving…' : 'Save all'}
            </button>
          </div>
        </div>
        {current ? renderForm(current, update) : <p className="a-muted">Select an item on the left, or add a new one.</p>}
      </div>
    </div>
  );
}

export function Field({ label, children, hint }) {
  return (
    <label className="a-field">
      <span>{label}</span>
      {children}
      {hint && <small className="a-muted">{hint}</small>}
    </label>
  );
}
