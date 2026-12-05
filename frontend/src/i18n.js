// Language handling. English lives at /..., Chinese at /zh/... (relative to the install folder).
// The language is fixed per page load: React Router's basename includes "/zh", so every in-app
// link automatically stays in the current language. The toggle switches with a full page load,
// which also lets index.php serve the right <title>/<meta> for search engines.

export const BASE = window.__BASE__ || '/'; // install folder, always ends with "/"
const rest = window.location.pathname.slice(BASE.length - 1); // path inside the install folder
export const LANG = /^\/zh(\/|$)/.test(rest) ? 'zh' : 'en';
export const ROUTER_BASE = BASE.slice(0, -1) + (LANG === 'zh' ? '/zh' : '') || undefined;

document.documentElement.lang = LANG === 'zh' ? 'zh-CN' : 'en';

/** Pick the string for the current language: t('Home', '首页'). */
export const t = (en, zh) => (LANG === 'zh' && zh ? zh : en);

/** URL of the current page in the other language (path is router-relative, e.g. "/services"). */
export function switchUrl(to, pathname, search = '') {
  return BASE.slice(0, -1) + (to === 'zh' ? '/zh' : '') + (pathname === '/' && to === 'zh' ? '' : pathname) + search || '/';
}

/**
 * Returns a copy where every field "x_zh" (when non-empty) replaces "x".
 * Applied recursively, so nested objects/arrays (settings.hq, stats, services…) are covered.
 */
export function localize(value) {
  if (LANG !== 'zh') return value;
  if (Array.isArray(value)) return value.map(localize);
  if (!value || typeof value !== 'object') return value;
  const out = {};
  for (const [k, v] of Object.entries(value)) {
    if (k.endsWith('_zh')) continue;
    const zh = value[k + '_zh'];
    out[k] = typeof zh === 'string' && zh.trim() !== '' ? zh : localize(v);
  }
  return out;
}

/** True when an item may be shown publicly. Drafts are never public (the server also leaves them out). */
export const isVisible = (item) => !item || !item.draft;
try { sessionStorage.removeItem('tmsg-preview'); } catch { /* ignore */ }
