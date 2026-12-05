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

export const api = {
  content: () => request('api/content.php'),
  contact: (body) => request('api/contact.php', { method: 'POST', body }),
  admin: (action, opts = {}) => request(`api/admin.php?action=${action}`, opts),
};
