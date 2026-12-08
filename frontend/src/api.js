// Thin client for the PHP API.
async function request(url, { method = 'GET', body, csrf, form } = {}) {
  const headers = { Accept: 'application/json' };
  if (csrf) headers['X-CSRF-Token'] = csrf;
  let payload;
  if (form) payload = form;
  else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  let res;
  try {
    res = await fetch(url, { method, headers, body: payload, credentials: 'same-origin' });
  } catch {
    throw Object.assign(new Error('Network error — check your connection and try again.'), { status: 0 });
  }
  let data = null;
  try { data = await res.json(); } catch { /* non-JSON */ }
  if (!res.ok || (data && data.ok === false)) {
    const err = new Error((data && data.error) || `Request failed (${res.status})`);
    err.status = res.status;
    err.fields = data && data.fields;
    throw err;
  }
  return data;
}

/**
 * E-mails an enquiry to the team without a form backend (static hosting):
 *  - Web3Forms (https://web3forms.com) when relay.web3formsKeys has keys: each key belongs to one recipient (support@ first) and is public by design.
 *    With several keys the enquiry goes to every recipient; it counts as sent when at least one accepts it.
 *  - otherwise FormSubmit (https://formsubmit.co), which needs a one-time activation click by the recipient.
 * Gives up after 20 seconds, so visitors are never left waiting.
 */
async function relayOne(body, relay) {
  if (body.website) return { ok: true }; // honeypot: bots fill the hidden field
  const zh = body.lang === 'zh';
  const fields = {
    Name: body.name, Email: body.email, Phone: body.phone, Company: body.company, Country: body.country,
    Service: body.service, Mark: body.mark, Jurisdictions: body.jurisdictions, Message: body.message,
    Language: zh ? 'Chinese (reply in Chinese) / 中文' : 'English', Page: relay.page,
  };
  const payload = Object.fromEntries(Object.entries(fields).filter(([, v]) => v && String(v).trim()));
  const subject = `New website inquiry${zh ? ' (中文)' : ''}${body.mark ? ` — mark "${body.mark}"` : ''} from ${body.name}`;
  let url;
  const key = (relay.web3formsKeys || [])[0];
  if (key) {
    url = 'https://api.web3forms.com/submit';
    Object.assign(payload, { access_key: key, subject, from_name: 'TMSG website', replyto: body.email });
  } else {
    url = `https://formsubmit.co/ajax/${encodeURIComponent(relay.to)}`;
    Object.assign(payload, { _subject: subject, _replyto: body.email, _template: 'table', _captcha: 'false' });
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20000);
  let res, data = null;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
      signal: ctrl.signal,
    });
    data = await res.json().catch(() => null);
  } catch {
    throw Object.assign(new Error(relay.failMsg), { status: 0 });
  } finally {
    clearTimeout(timer);
  }
  const ok = res.ok && data && (data.success === true || data.success === 'true');
  if (!ok) {
    if (data && data.message) console.warn('Form relay:', data.message);
    throw Object.assign(new Error(relay.failMsg), { status: res.status });
  }
  return { ok: true };
}

async function relayContact(body, relay) {
  const keys = (relay.web3formsKeys || []).filter(Boolean);
  if (keys.length < 2) return relayOne(body, { ...relay, web3formsKeys: keys });
  const results = await Promise.allSettled(keys.map((k) => relayOne(body, { ...relay, web3formsKeys: [k] })));
  const sent = results.find((r) => r.status === 'fulfilled');
  if (sent) return sent.value;
  throw results[0].reason;
}

export const api = {
  // Static hosting without a backend: fall back to the content.json snapshot shipped with the build.
  content: () => request('api/content.php').catch((e) => (e.status === 403 || e.status === 405 ? Promise.reject(e) : request('content.json').catch(() => Promise.reject(e)))),
  // Server-side form handler (Node.js/PHP) when the host has one; on static hosting (404/405) the enquiry is
  // e-mailed through the FormSubmit relay instead.
  contact: (body, relay) => request('api/contact.php', { method: 'POST', body })
    .catch((e) => (relay && [404, 405, 501, 502, 503].includes(e.status) ? relayContact(body, relay) : Promise.reject(e))),
  admin: (action, opts = {}) => request(`api/admin.php?action=${action}`, opts),
};
