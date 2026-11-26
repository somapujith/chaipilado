// Thin fetch client for the ChaiPilaDo API. See docs/PLAN.md "API contract".
// All requests are same-origin (Vite proxies /api in dev) and carry the HttpOnly session cookie.
//
// Shapes (JSDoc):
// PublicCreator = { handle, name, tagline, about, avatar, cover, category, chaiPrice, links:[{label,url}],
//                   thankYou, featured, createdAt, stats:{ supporters:number, chais:number } }
// Me            = PublicCreator & { email, upiId, onboarding:{ completed:boolean, steps:{...} } }
// Avatar        = { kind:'emoji', emoji, bg } | { kind:'image', dataUrl }
// PublicSupport = { id, name, message|null, chais, amount, createdAt, confirmed:boolean }
// Support (me)  = PublicSupport & { status:'pending'|'claimed'|'confirmed'|'rejected', isPrivate, rawName }

export class ApiError extends Error {
  constructor(status, body) {
    super(body?.error?.message || `Request failed (${status})`);
    this.name = 'ApiError';
    this.status = status;
    this.code = body?.error?.code || 'error';
    this.fields = body?.error?.fields || null; // { fieldName: 'message' }
  }
}

async function request(path, { method = 'GET', body, signal } = {}) {
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      signal,
      credentials: 'same-origin',
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (e) {
    if (e.name === 'AbortError') throw e;
    throw new ApiError(0, { error: { code: 'network', message: "Can't reach the server. Check your connection." } });
  }
  let data = null;
  if (res.status !== 204) {
    try { data = await res.json(); } catch { data = null; }
  }
  if (!res.ok) throw new ApiError(res.status, data);
  return data;
}

const qs = (o = {}) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(o)) if (v !== undefined && v !== null && v !== '') p.set(k, v);
  const s = p.toString();
  return s ? `?${s}` : '';
};

export const api = {
  health: () => request('/health'),

  // --- public ---
  creators: {
    list: (params, signal) => request(`/creators${qs(params)}`, { signal }), // {query,category,sort,limit,offset} -> {items,total}
    featured: (signal) => request('/creators/featured', { signal }), // -> {items}
    get: (handle, signal) => request(`/creators/${encodeURIComponent(handle)}`, { signal }), // -> PublicCreator
    supports: (handle, params, signal) => request(`/creators/${encodeURIComponent(handle)}/supports${qs(params)}`, { signal }), // -> {items,total}
    createSupport: (handle, payload) => request(`/creators/${encodeURIComponent(handle)}/supports`, { method: 'POST', body: payload }),
    // payload {name, message, chais, isPrivate} -> {support:{id,chais,amount,status}, claimToken, upi:{uri, links:{any,gpay,phonepe,paytm}, pa, pn, am, tn, tr}}
  },
  handleAvailable: (handle, signal) => request(`/handles/${encodeURIComponent(handle)}/available`, { signal }), // -> {available, reason?}
  claimSupport: (id, claimToken) => request(`/supports/${encodeURIComponent(id)}/claim`, { method: 'POST', body: { claimToken } }), // -> {ok:true}

  // --- auth ---
  auth: {
    session: (signal) => request('/auth/session', { signal }), // -> {creator: Me | null}  (never 401; used on app load)
    signup: (payload) => request('/auth/signup', { method: 'POST', body: payload }), // {email,password,handle,name} -> {creator: Me}
    login: (payload) => request('/auth/login', { method: 'POST', body: payload }), // {identifier (email|handle), password} -> {creator: Me}
    logout: () => request('/auth/logout', { method: 'POST' }),
  },

  // --- creator (authenticated) ---
  me: {
    get: (signal) => request('/me', { signal }), // -> {creator: Me}  (401 if signed out)
    update: (patch) => request('/me', { method: 'PATCH', body: patch }), // partial profile -> {creator: Me}
    supports: (params, signal) => request(`/me/supports${qs(params)}`, { signal }), // {status,limit,offset} -> {items:Support[], total}
    confirm: (id) => request(`/me/supports/${encodeURIComponent(id)}/confirm`, { method: 'POST' }), // -> {support}
    reject: (id) => request(`/me/supports/${encodeURIComponent(id)}/reject`, { method: 'POST' }), // -> {support}
    stats: (signal) => request('/me/stats', { signal }),
    // -> {confirmedAmount, confirmedChais, supporters, awaitingConfirmation, thisMonthAmount, last30:[{date:'YYYY-MM-DD', amount}]}
    changePassword: (payload) => request('/me/password', { method: 'POST', body: payload }), // {currentPassword,newPassword} -> {ok:true}
    deleteAccount: (payload) => request('/me', { method: 'DELETE', body: payload }), // {password} -> 204
  },

  // --- QR / embeds (also usable as plain <img src>) ---
  qrUrl: ({ pa, pn, am, tn, format = 'svg', size, style } = {}) =>
    `/api/qr.${format}${qs({ pa, pn, am, tn, size, style })}`,
  buttonUrl: (handle, theme = 'yellow') => `/api/embed/${encodeURIComponent(handle)}/button.svg${qs({ theme })}`,
};
