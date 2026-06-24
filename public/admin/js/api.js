const BASE = '/api';

function getToken() { return localStorage.getItem('prelo_admin_token'); }
function setToken(t) { localStorage.setItem('prelo_admin_token', t); }
function clearToken() { localStorage.removeItem('prelo_admin_token'); }

async function request(path, options = {}) {
  const token = getToken();
  const res = await fetch(BASE + path, {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Error ${res.status}`);
  return data;
}

export const api = {
  login:          (email, password)  => request('/auth/login',    { method: 'POST', body: JSON.stringify({ email, password }) }),
  me:             ()                 => request('/auth/me'),
  stats:          ()                 => request('/admin/stats'),
  users:          ()                 => request('/admin/users'),
  suspendUser:    (id)               => request(`/admin/users/${id}/suspend`, { method: 'PATCH' }),
  deleteUser:     (id)               => request(`/admin/users/${id}`,         { method: 'DELETE' }),
  orders:         ()                 => request('/admin/orders'),
  commerces:      ()                 => request('/admin/commerces'),
  coupons:        ()                 => request('/admin/coupons'),
  createUser:     (data)             => request('/admin/users',     { method: 'POST', body: JSON.stringify(data) }),
  createCommerce: (data)             => request('/admin/commerces', { method: 'POST', body: JSON.stringify(data) }),
  getToken, setToken, clearToken,
};
