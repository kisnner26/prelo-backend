import { api } from './api.js';

// ── Theme toggle ──────────────────────────────────────────────────────────────
const html = document.documentElement;
const THEME_KEY = 'prelo_admin_theme';

function applyTheme(theme) {
  html.setAttribute('data-theme', theme);
  localStorage.setItem(THEME_KEY, theme);
}

// Restore saved preference
applyTheme(localStorage.getItem(THEME_KEY) || 'light');

document.getElementById('btn-theme').addEventListener('click', () => {
  applyTheme(html.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
});

// ── Toast ─────────────────────────────────────────────────────────────────────
const toastEl = document.getElementById('toast');
let toastTimer;
function showToast(msg, type = 'ok') {
  toastEl.textContent = msg;
  toastEl.className = `show ${type}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.className = '', 3200);
}

// ── Router ────────────────────────────────────────────────────────────────────
const pages    = document.querySelectorAll('.page');
const navItems = document.querySelectorAll('.nav-item[data-page]');
const PAGE_TITLES = {
  dashboard: 'Dashboard', users: 'Usuarios',
  commerces: 'Comercios', orders: 'Pedidos', coupons: 'Cupones',
};

function navigate(pageId) {
  pages.forEach(p => p.classList.toggle('active', p.id === `page-${pageId}`));
  navItems.forEach(n => n.classList.toggle('active', n.dataset.page === pageId));
  document.getElementById('page-title').textContent = PAGE_TITLES[pageId] || pageId;
  loadPage(pageId);
}

navItems.forEach(n => n.addEventListener('click', () => navigate(n.dataset.page)));

// ── Auth ──────────────────────────────────────────────────────────────────────
const loginScreen = document.getElementById('login-screen');
const appEl       = document.getElementById('app');
const loginForm   = document.getElementById('login-form');
const loginError  = document.getElementById('login-error');

loginForm.addEventListener('submit', async e => {
  e.preventDefault();
  const btn = loginForm.querySelector('button');
  btn.disabled = true; btn.textContent = 'Verificando...';
  loginError.classList.remove('show');
  try {
    const { token, user } = await api.login(
      document.getElementById('email').value.trim(),
      document.getElementById('password').value.trim()
    );
    if (user.role !== 'admin') throw new Error('Acceso restringido a administradores.');
    api.setToken(token);
    bootApp(user);
  } catch (err) {
    loginError.textContent = err.message;
    loginError.classList.add('show');
    btn.disabled = false; btn.textContent = 'Iniciar sesión';
  }
});

function bootApp(user) {
  loginScreen.style.display = 'none';
  appEl.style.display = 'block';
  document.getElementById('admin-name').textContent = user.name;
  navigate('dashboard');
}

document.getElementById('btn-logout').addEventListener('click', () => {
  api.clearToken(); location.reload();
});

(async () => {
  if (!api.getToken()) return;
  try {
    const { user } = await api.me();
    if (user.role === 'admin') bootApp(user); else api.clearToken();
  } catch { api.clearToken(); }
})();

// ── Helpers ───────────────────────────────────────────────────────────────────
function loading(id) {
  document.getElementById(id).innerHTML =
    `<div class="loading"><div class="spinner"></div>Cargando...</div>`;
}

function fmt(d) {
  return new Date(d).toLocaleString('es-NI', { dateStyle: 'short', timeStyle: 'short' });
}

function money(n) { return `C$ ${parseFloat(n || 0).toFixed(2)}`; }

function statusBadge(s) {
  const map = {
    pending:    ['badge-yellow', 'Pendiente'],
    preparing:  ['badge-teal',   'Preparando'],
    ready:      ['badge-green',  'Listo'],
    delivered:  ['badge-gray',   'Entregado'],
    cancelled:  ['badge-red',    'Cancelado'],
    noShow:     ['badge-red',    'No show'],
  };
  const [cls, lbl] = map[s] || ['badge-gray', s];
  return `<span class="badge ${cls}">${lbl}</span>`;
}

function roleBadge(r) {
  const map = {
    student: ['badge-teal',  'Estudiante'],
    vendor:  ['badge-yellow','Comercio'],
    admin:   ['badge-red',   'Admin'],
  };
  const [cls, lbl] = map[r] || ['badge-gray', r];
  return `<span class="badge ${cls}">${lbl}</span>`;
}

// ── Modals ────────────────────────────────────────────────────────────────────
function openModal(id) {
  const el = document.getElementById(id);
  el.classList.add('open');
  el.querySelector('form')?.reset();
  el.querySelector('.modal-error')?.classList.remove('show');
}
function closeModal(id) {
  document.getElementById(id).classList.remove('open');
}

// Close on backdrop click or [data-close] buttons
document.querySelectorAll('.modal-backdrop').forEach(bd => {
  bd.addEventListener('click', e => { if (e.target === bd) closeModal(bd.id); });
});
document.querySelectorAll('[data-close]').forEach(btn => {
  btn.addEventListener('click', () => closeModal(btn.dataset.close));
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') document.querySelectorAll('.modal-backdrop.open').forEach(m => m.classList.remove('open'));
});

// ── Form: create user ─────────────────────────────────────────────────────────
document.getElementById('form-user').addEventListener('submit', async e => {
  e.preventDefault();
  const btn = document.getElementById('btn-user-submit');
  const errEl = document.getElementById('modal-user-error');
  const fd = new FormData(e.target);
  btn.disabled = true; btn.textContent = 'Creando...'; errEl.classList.remove('show');
  try {
    await api.createUser({
      name:     fd.get('name'),
      email:    fd.get('email'),
      password: fd.get('password'),
      cedula:   fd.get('cedula') || undefined,
    });
    closeModal('modal-user');
    showToast(`Usuario ${fd.get('name')} creado`, 'ok');
    loadUsers();
  } catch (err) {
    errEl.textContent = err.message; errEl.classList.add('show');
  }
  btn.disabled = false; btn.textContent = 'Crear usuario';
});

// ── Form: create commerce ─────────────────────────────────────────────────────
document.getElementById('form-commerce').addEventListener('submit', async e => {
  e.preventDefault();
  const btn = document.getElementById('btn-commerce-submit');
  const errEl = document.getElementById('modal-commerce-error');
  const fd = new FormData(e.target);
  btn.disabled = true; btn.textContent = 'Creando...'; errEl.classList.remove('show');
  try {
    const { commerce } = await api.createCommerce({
      name:           fd.get('name'),
      category:       fd.get('category') || 'General',
      description:    fd.get('description') || '',
      vendorName:     fd.get('vendorName'),
      vendorEmail:    fd.get('vendorEmail'),
      vendorPassword: fd.get('vendorPassword'),
    });
    closeModal('modal-commerce');
    showToast(`Comercio "${commerce.name}" creado`, 'ok');
    loadCommerces();
  } catch (err) {
    errEl.textContent = err.message; errEl.classList.add('show');
  }
  btn.disabled = false; btn.textContent = 'Crear comercio';
});

window.openModal = openModal;

window.filterTable = (tableId, q) => {
  const lq = q.toLowerCase();
  document.querySelectorAll(`#${tableId} tbody tr:not(.empty-row)`).forEach(tr => {
    tr.style.display = tr.textContent.toLowerCase().includes(lq) ? '' : 'none';
  });
};

// ── Pages ─────────────────────────────────────────────────────────────────────
async function loadPage(page) {
  const map = { dashboard: loadDashboard, users: loadUsers, commerces: loadCommerces, orders: loadOrders, coupons: loadCoupons };
  if (map[page]) await map[page]();
}

// Dashboard
async function loadDashboard() {
  try {
    const s = await api.stats();
    document.getElementById('stat-students').textContent = s.totalStudents.toLocaleString();
    document.getElementById('stat-orders').textContent   = s.totalOrders.toLocaleString();
    document.getElementById('stat-today').textContent    = s.ordersToday.toLocaleString();
    document.getElementById('stat-revenue').textContent  = money(s.totalRevenue);
    document.getElementById('stat-open').textContent     = s.openCommerces;
  } catch (err) { showToast(err.message, 'err'); }

  try {
    const orders = await api.orders();
    document.querySelector('#dash-orders-table tbody').innerHTML = orders.slice(0, 15).map(o => `
      <tr>
        <td><span style="font-family:'SF Mono',monospace;font-size:11px;color:var(--ink3)">#${o.id.slice(0,8)}</span></td>
        <td>${o.customer_name}</td>
        <td>${o.commerce_name}</td>
        <td>${statusBadge(o.status)}</td>
        <td style="font-variant-numeric:tabular-nums">${money(o.total)}</td>
        <td style="color:var(--ink3)">${fmt(o.created_at)}</td>
      </tr>`).join('') || `<tr class="empty-row"><td colspan="6">Sin pedidos registrados</td></tr>`;
  } catch {}
}

// Users
async function loadUsers() {
  loading('page-users');
  try {
    const users = await api.users();
    document.getElementById('page-users').innerHTML = `
      <div class="section-header">
        <div class="section-title">Usuarios<span class="section-count">${users.length}</span></div>
        <div style="display:flex;gap:10px;align-items:center">
          <input class="search-input" placeholder="Buscar usuario..." oninput="filterTable('tbl-users', this.value)">
          <button class="btn-outline" onclick="openModal('modal-user')">+ Nuevo usuario</button>
        </div>
      </div>
      <div class="table-wrap">
        <table id="tbl-users">
          <thead><tr>
            <th>Nombre</th><th>Correo</th><th>Rol</th><th>Plus</th>
            <th>Strikes</th><th>Estado</th><th>Registro</th><th>Acciones</th>
          </tr></thead>
          <tbody>
            ${users.map(u => `
              <tr>
                <td><strong>${u.name}</strong></td>
                <td style="color:var(--ink2)">${u.email}</td>
                <td>${roleBadge(u.role)}</td>
                <td>${u.is_plus_member ? '<span class="badge badge-teal">Plus</span>' : '<span style="color:var(--ink3)">—</span>'}</td>
                <td style="text-align:center;color:${u.strikes > 0 ? 'var(--red)' : 'var(--ink3)'}">${u.strikes}</td>
                <td>${u.is_suspended
                  ? '<span class="badge badge-red">Suspendido</span>'
                  : '<span class="badge badge-green">Activo</span>'}</td>
                <td style="color:var(--ink3)">${fmt(u.created_at)}</td>
                <td>${u.role !== 'admin' ? `
                  <div style="display:flex;gap:8px;align-items:center">
                    <button class="btn-sm ${u.is_suspended ? 'btn-success' : 'btn-danger'}"
                      onclick="toggleSuspend('${u.id}',${u.is_suspended})">
                      ${u.is_suspended ? 'Activar' : 'Suspender'}
                    </button>
                    <button class="btn-sm btn-danger"
                      onclick="deleteUser('${u.id}','${u.email.replace(/'/g, "\\'")}')">
                      Eliminar
                    </button>
                  </div>` : '—'}
                </td>
              </tr>`).join('') || `<tr class="empty-row"><td colspan="8">Sin usuarios</td></tr>`}
          </tbody>
        </table>
      </div>`;
  } catch (err) {
    document.getElementById('page-users').innerHTML =
      `<p style="color:var(--red);padding:20px">${err.message}</p>`;
  }
}

window.toggleSuspend = async (id, suspended) => {
  try {
    const u = await api.suspendUser(id);
    showToast(`${u.name}: ${u.is_suspended ? 'suspendido' : 'activado'}`, 'ok');
    loadUsers();
  } catch (err) { showToast(err.message, 'err'); }
};

window.deleteUser = async (id, email) => {
  if (!confirm(`¿Eliminar definitivamente la cuenta ${email}?`)) return;
  try {
    await api.deleteUser(id);
    showToast(`Cuenta eliminada: ${email}`, 'ok');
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
        <div class="section-title">Comercios<span class="section-count">${data.length}</span></div>
        <div style="display:flex;gap:10px;align-items:center">
          <input class="search-input" placeholder="Buscar comercio..." oninput="filterTable('tbl-comm', this.value)">
          <button class="btn-outline" onclick="openModal('modal-commerce')">+ Nuevo comercio</button>
        </div>
      </div>
      <div class="table-wrap">
        <table id="tbl-comm">
          <thead><tr>
            <th>Nombre</th><th>Categoria</th><th>Encargado</th>
            <th>Estado</th><th>Pedidos</th><th>Rating</th>
          </tr></thead>
          <tbody>
            ${data.map(c => `
              <tr>
                <td><strong>${c.name}</strong></td>
                <td style="color:var(--ink2)">${c.category || '—'}</td>
                <td style="color:var(--ink2)">${c.vendor_name || '—'}</td>
                <td>${c.is_open
                  ? '<span class="badge badge-green">Abierto</span>'
                  : '<span class="badge badge-gray">Cerrado</span>'}</td>
                <td style="text-align:center">${c.total_orders}</td>
                <td>${c.rating ? parseFloat(c.rating).toFixed(1) : '—'}</td>
              </tr>`).join('') || `<tr class="empty-row"><td colspan="6">Sin comercios</td></tr>`}
          </tbody>
        </table>
      </div>`;
  } catch (err) {
    document.getElementById('page-commerces').innerHTML =
      `<p style="color:var(--red);padding:20px">${err.message}</p>`;
  }
}

// Orders
async function loadOrders() {
  loading('page-orders');
  try {
    const data = await api.orders();
    document.getElementById('page-orders').innerHTML = `
      <div class="section-header">
        <div class="section-title">Pedidos<span class="section-count">${data.length}</span></div>
        <input class="search-input" placeholder="Buscar pedido..." oninput="filterTable('tbl-ord', this.value)">
      </div>
      <div class="table-wrap">
        <table id="tbl-ord">
          <thead><tr>
            <th>ID</th><th>Cliente</th><th>Comercio</th>
            <th>Estado</th><th>Total</th><th>Fecha</th>
          </tr></thead>
          <tbody>
            ${data.map(o => `
              <tr>
                <td><span style="font-family:'SF Mono',monospace;font-size:11px;color:var(--ink3)">#${o.id.slice(0,8)}</span></td>
                <td>
                  <div style="font-weight:600">${o.customer_name}</div>
                  <div style="font-size:11px;color:var(--ink3)">${o.customer_email || ''}</div>
                </td>
                <td>${o.commerce_name}</td>
                <td>${statusBadge(o.status)}</td>
                <td style="font-variant-numeric:tabular-nums"><strong>${money(o.total)}</strong></td>
                <td style="color:var(--ink3)">${fmt(o.created_at)}</td>
              </tr>`).join('') || `<tr class="empty-row"><td colspan="6">Sin pedidos</td></tr>`}
          </tbody>
        </table>
      </div>`;
  } catch (err) {
    document.getElementById('page-orders').innerHTML =
      `<p style="color:var(--red);padding:20px">${err.message}</p>`;
  }
}

// Coupons
async function loadCoupons() {
  loading('page-coupons');
  try {
    const data = await api.coupons();
    document.getElementById('page-coupons').innerHTML = `
      <div class="section-header">
        <div class="section-title">Cupones<span class="section-count">${data.length}</span></div>
        <input class="search-input" placeholder="Buscar cupón..." oninput="filterTable('tbl-cup', this.value)">
      </div>
      <div class="table-wrap">
        <table id="tbl-cup">
          <thead><tr>
            <th>Codigo</th><th>Titulo</th><th>Descuento</th><th>Comercio</th>
            <th>Solo Plus</th><th>Estado</th><th>Vencimiento</th>
          </tr></thead>
          <tbody>
            ${data.map(c => `
              <tr>
                <td><span class="code-chip">${c.code}</span></td>
                <td>${c.title}</td>
                <td><strong>${c.percent}%</strong></td>
                <td style="color:var(--ink2)">${c.commerce_name || 'Global'}</td>
                <td>${c.is_plus_only ? '<span class="badge badge-teal">Plus</span>' : '—'}</td>
                <td>${c.is_active
                  ? '<span class="badge badge-green">Activo</span>'
                  : '<span class="badge badge-gray">Inactivo</span>'}</td>
                <td style="color:var(--ink3)">${c.expires_at ? fmt(c.expires_at) : 'Sin vencimiento'}</td>
              </tr>`).join('') || `<tr class="empty-row"><td colspan="7">Sin cupones</td></tr>`}
          </tbody>
        </table>
      </div>`;
  } catch (err) {
    document.getElementById('page-coupons').innerHTML =
      `<p style="color:var(--red);padding:20px">${err.message}</p>`;
  }
}
