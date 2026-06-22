import { api } from './api.js';

// ── Toast ────────────────────────────────────────────────────────────────────
const toast = document.getElementById('toast');
let toastTimer;
function showToast(msg, type = 'ok') {
  toast.textContent = msg;
  toast.className = `show ${type}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.className = '', 3000);
}

// ── Router ───────────────────────────────────────────────────────────────────
const pages  = document.querySelectorAll('.page');
const navItems = document.querySelectorAll('.nav-item[data-page]');

function navigate(pageId) {
  pages.forEach(p => p.classList.toggle('active', p.id === `page-${pageId}`));
  navItems.forEach(n => n.classList.toggle('active', n.dataset.page === pageId));
  document.querySelector('.topbar h2').textContent = {
    dashboard: 'Dashboard', users: 'Usuarios', commerces: 'Comercios',
    orders: 'Pedidos', coupons: 'Cupones',
  }[pageId] || pageId;
  loadPage(pageId);
}

navItems.forEach(n => n.addEventListener('click', () => navigate(n.dataset.page)));

// ── Auth ─────────────────────────────────────────────────────────────────────
const loginScreen = document.getElementById('login-screen');
const app         = document.getElementById('app');
const loginForm   = document.getElementById('login-form');
const loginError  = document.getElementById('login-error');
const adminName   = document.getElementById('admin-name');

loginForm.addEventListener('submit', async e => {
  e.preventDefault();
  const btn = loginForm.querySelector('button');
  btn.disabled = true; btn.textContent = 'Entrando…';
  loginError.classList.remove('show');
  try {
    const { token, user } = await api.login(
      document.getElementById('email').value.trim(),
      document.getElementById('password').value.trim()
    );
    if (user.role !== 'admin') throw new Error('Acceso solo para administradores');
    api.setToken(token);
    bootApp(user);
  } catch (err) {
    loginError.textContent = err.message;
    loginError.classList.add('show');
  }
  btn.disabled = false; btn.textContent = 'Entrar';
});

function bootApp(user) {
  loginScreen.style.display = 'none';
  app.style.display = 'block';
  adminName.textContent = user.name;
  navigate('dashboard');
}

document.getElementById('btn-logout').addEventListener('click', () => {
  api.clearToken();
  location.reload();
});

// ── Auto-login ────────────────────────────────────────────────────────────────
(async () => {
  if (!api.getToken()) return;
  try {
    const { user } = await api.me();
    if (user.role === 'admin') bootApp(user);
    else api.clearToken();
  } catch { api.clearToken(); }
})();

// ── Helpers ──────────────────────────────────────────────────────────────────
function loading(containerId) {
  document.getElementById(containerId).innerHTML =
    `<div class="loading"><div class="spinner"></div><br>Cargando…</div>`;
}

function statusBadge(s) {
  const map = {
    pending: ['badge-amber', '⏳ Pendiente'],
    accepted: ['badge-blue', '✅ Aceptado'],
    preparing: ['badge-blue', '👨‍🍳 Preparando'],
    ready: ['badge-green', '🔔 Listo'],
    delivered: ['badge-gray', '✓ Entregado'],
    cancelled: ['badge-red', '✗ Cancelado'],
    no_show: ['badge-red', '⚠ No show'],
  };
  const [cls, label] = map[s] || ['badge-gray', s];
  return `<span class="badge ${cls}">${label}</span>`;
}

function fmt(dateStr) {
  return new Date(dateStr).toLocaleString('es-NI', { dateStyle: 'short', timeStyle: 'short' });
}

function money(n) { return `C$ ${parseFloat(n).toFixed(2)}`; }

function filterTable(tableId, query) {
  const q = query.toLowerCase();
  document.querySelectorAll(`#${tableId} tbody tr`).forEach(tr => {
    tr.style.display = tr.textContent.toLowerCase().includes(q) ? '' : 'none';
  });
}

// ── Pages ────────────────────────────────────────────────────────────────────
async function loadPage(page) {
  const loaders = { dashboard: loadDashboard, users: loadUsers, commerces: loadCommerces, orders: loadOrders, coupons: loadCoupons };
  if (loaders[page]) await loaders[page]();
}

// Dashboard
async function loadDashboard() {
  try {
    const s = await api.stats();
    document.getElementById('stat-students').textContent  = s.totalStudents.toLocaleString();
    document.getElementById('stat-orders').textContent    = s.totalOrders.toLocaleString();
    document.getElementById('stat-today').textContent     = s.ordersToday.toLocaleString();
    document.getElementById('stat-revenue').textContent   = money(s.totalRevenue);
    document.getElementById('stat-open').textContent      = s.openCommerces;
  } catch (err) { showToast(err.message, 'err'); }
  // Load recent orders into dashboard
  try {
    const orders = await api.orders();
    const tbody = document.querySelector('#dash-orders-table tbody');
    tbody.innerHTML = orders.slice(0, 15).map(o => `
      <tr>
        <td><span style="font-family:monospace;color:var(--text3);font-size:11px;">#${o.id.slice(0,8)}</span></td>
        <td>${o.customer_name}</td>
        <td>${o.commerce_name}</td>
        <td>${statusBadge(o.status)}</td>
        <td>${money(o.total)}</td>
        <td style="color:var(--text3)">${fmt(o.created_at)}</td>
      </tr>`).join('');
  } catch {}
}

// Users
async function loadUsers() {
  loading('page-users');
  try {
    const users = await api.users();
    document.getElementById('page-users').innerHTML = `
      <div class="section-header">
        <h3>Usuarios registrados <span style="color:var(--text3);font-weight:400">(${users.length})</span></h3>
        <input class="search-input" placeholder="🔍 Buscar…" oninput="filterTable('users-table', this.value)">
      </div>
      <div class="table-wrap">
        <table id="users-table">
          <thead><tr><th>Nombre</th><th>Email</th><th>Rol</th><th>Plus</th><th>Strikes</th><th>Estado</th><th>Registro</th><th>Acciones</th></tr></thead>
          <tbody>
            ${users.map(u => `
              <tr id="user-row-${u.id}">
                <td><strong>${u.name}</strong></td>
                <td style="color:var(--text2)">${u.email}</td>
                <td>${roleBadge(u.role)}</td>
                <td>${u.is_plus_member ? '<span class="badge badge-amber">⭐ Plus</span>' : '<span style="color:var(--text3)">—</span>'}</td>
                <td style="text-align:center">${u.strikes > 0 ? `<span style="color:var(--red)">${u.strikes}</span>` : '0'}</td>
                <td>${u.is_suspended ? '<span class="badge badge-red">Suspendido</span>' : '<span class="badge badge-green">Activo</span>'}</td>
                <td style="color:var(--text3)">${fmt(u.created_at)}</td>
                <td>
                  ${u.role !== 'admin' ? `
                  <button class="btn-action ${u.is_suspended ? 'btn-activate' : 'btn-suspend'}"
                    onclick="toggleSuspend('${u.id}', ${u.is_suspended})">
                    ${u.is_suspended ? 'Activar' : 'Suspender'}
                  </button>` : ''}
                </td>
              </tr>`).join('') || '<tr class="empty-row"><td colspan="8">No hay usuarios</td></tr>'}
          </tbody>
        </table>
      </div>`;
  } catch (err) { document.getElementById('page-users').innerHTML = `<p style="color:var(--red)">${err.message}</p>`; }
}

function roleBadge(r) {
  const map = { student: ['badge-blue','Estudiante'], vendor: ['badge-amber','Comercio'], admin: ['badge-red','Admin'] };
  const [cls, lbl] = map[r] || ['badge-gray', r];
  return `<span class="badge ${cls}">${lbl}</span>`;
}

window.toggleSuspend = async (id, currentlySuspended) => {
  try {
    const u = await api.suspendUser(id);
    showToast(`${u.name} ${u.is_suspended ? 'suspendido' : 'activado'}`, 'ok');
    loadUsers();
  } catch (err) { showToast(err.message, 'err'); }
};

// Commerces
async function loadCommerces() {
  loading('page-commerces');
  try {
    const data = await api.commerces();
    document.getElementById('page-commerces').innerHTML = `
      <div class="section-header">
        <h3>Comercios <span style="color:var(--text3);font-weight:400">(${data.length})</span></h3>
        <input class="search-input" placeholder="🔍 Buscar…" oninput="filterTable('comm-table', this.value)">
      </div>
      <div class="table-wrap">
        <table id="comm-table">
          <thead><tr><th>Comercio</th><th>Categoría</th><th>Vendedor</th><th>Estado</th><th>Pedidos</th><th>Rating</th></tr></thead>
          <tbody>
            ${data.map(c => `
              <tr>
                <td><strong>${c.name}</strong></td>
                <td style="color:var(--text2)">${c.category || '—'}</td>
                <td style="color:var(--text2)">${c.vendor_name || '—'}</td>
                <td>${c.is_open ? '<span class="badge badge-green">Abierto</span>' : '<span class="badge badge-red">Cerrado</span>'}</td>
                <td style="text-align:center">${c.total_orders}</td>
                <td>${c.rating ? `⭐ ${parseFloat(c.rating).toFixed(1)}` : '—'}</td>
              </tr>`).join('') || '<tr class="empty-row"><td colspan="6">No hay comercios</td></tr>'}
          </tbody>
        </table>
      </div>`;
  } catch (err) { document.getElementById('page-commerces').innerHTML = `<p style="color:var(--red)">${err.message}</p>`; }
}

// Orders
async function loadOrders() {
  loading('page-orders');
  try {
    const data = await api.orders();
    document.getElementById('page-orders').innerHTML = `
      <div class="section-header">
        <h3>Todos los pedidos <span style="color:var(--text3);font-weight:400">(${data.length})</span></h3>
        <input class="search-input" placeholder="🔍 Buscar…" oninput="filterTable('ord-table', this.value)">
      </div>
      <div class="table-wrap">
        <table id="ord-table">
          <thead><tr><th>ID</th><th>Cliente</th><th>Comercio</th><th>Estado</th><th>Total</th><th>Fecha</th></tr></thead>
          <tbody>
            ${data.map(o => `
              <tr>
                <td><span style="font-family:monospace;color:var(--text3);font-size:11px;">#${o.id.slice(0,8)}</span></td>
                <td>${o.customer_name}<br><span style="color:var(--text3);font-size:11px">${o.customer_email}</span></td>
                <td>${o.commerce_name}</td>
                <td>${statusBadge(o.status)}</td>
                <td><strong>${money(o.total)}</strong></td>
                <td style="color:var(--text3)">${fmt(o.created_at)}</td>
              </tr>`).join('') || '<tr class="empty-row"><td colspan="6">No hay pedidos</td></tr>'}
          </tbody>
        </table>
      </div>`;
  } catch (err) { document.getElementById('page-orders').innerHTML = `<p style="color:var(--red)">${err.message}</p>`; }
}

// Coupons
async function loadCoupons() {
  loading('page-coupons');
  try {
    const data = await api.coupons();
    document.getElementById('page-coupons').innerHTML = `
      <div class="section-header">
        <h3>Cupones <span style="color:var(--text3);font-weight:400">(${data.length})</span></h3>
        <input class="search-input" placeholder="🔍 Buscar…" oninput="filterTable('cup-table', this.value)">
      </div>
      <div class="table-wrap">
        <table id="cup-table">
          <thead><tr><th>Código</th><th>Descuento</th><th>Comercio</th><th>Plus</th><th>Usos</th><th>Estado</th><th>Vence</th></tr></thead>
          <tbody>
            ${data.map(c => `
              <tr>
                <td><code style="background:var(--bg3);padding:3px 8px;border-radius:6px;font-size:12px;color:var(--amber)">${c.code}</code></td>
                <td><strong>${c.percent}%</strong></td>
                <td style="color:var(--text2)">${c.commerce_name || 'Global'}</td>
                <td>${c.is_plus_only ? '<span class="badge badge-amber">⭐ Solo Plus</span>' : '—'}</td>
                <td style="text-align:center">—</td>
                <td>${c.is_active ? '<span class="badge badge-green">Activo</span>' : '<span class="badge badge-red">Inactivo</span>'}</td>
                <td style="color:var(--text3)">${c.expires_at ? fmt(c.expires_at) : 'Sin vencimiento'}</td>
              </tr>`).join('') || '<tr class="empty-row"><td colspan="7">No hay cupones</td></tr>'}
          </tbody>
        </table>
      </div>`;
  } catch (err) { document.getElementById('page-coupons').innerHTML = `<p style="color:var(--red)">${err.message}</p>`; }
}

window.filterTable = filterTable;
