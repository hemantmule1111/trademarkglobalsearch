import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { api } from './api.js';
import { localize } from './i18n.js';

const Ctx = createContext(null);

export function ContentProvider({ children }) {
  // index.php embeds the content as window.__TMSG__, so normally there is no loading state.
  const [content, setContent] = useState(() => window.__TMSG__ || null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (content) return;
    api.content().then(setContent).catch((e) => setError(e.message));
  }, [content]);

  // Public pages get content in the current language; the admin uses `raw` (both languages).
  const value = useMemo(() => (content ? { ...localize(content), raw: content, setContent } : null), [content]);

  if (error) return <div className="boot-msg">Could not load the site content. {error}</div>;
  if (!value) return <div className="boot-msg"><span className="spinner" /></div>;
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useContent = () => useContext(Ctx);
