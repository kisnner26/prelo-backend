const express = require('express');
const bcrypt   = require('bcryptjs');
const pool     = require('../db');
const { requireAuth } = require('../middleware/auth');
const { sendWelcomeEmail } = require('../emailService');

const router = express.Router();

function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') return res.status(403).json({ error: 'Solo administradores' });
  next();
}

// ─── Stats ────────────────────────────────────────────────────────────────────
router.get('/stats', requireAuth, requireAdmin, async (_req, res, next) => {
  try {
    const [users, orders, commerces, revenue, todayOrders] = await Promise.all([
      pool.query(`SELECT COUNT(*) FROM users WHERE role = 'student'`),
      pool.query(`SELECT COUNT(*) FROM orders`),
      pool.query(`SELECT COUNT(*) FROM commerces WHERE is_open = true`),
      pool.query(`SELECT COALESCE(SUM(total),0) AS total FROM orders WHERE status NOT IN ('cancelled','noShow')`),
      pool.query(`SELECT COUNT(*) FROM orders WHERE created_at >= CURRENT_DATE`),
    ]);
    res.json({
      totalStudents:    parseInt(users.rows[0].count),
      totalOrders:      parseInt(orders.rows[0].count),
      openCommerces:    parseInt(commerces.rows[0].count),
      totalRevenue:     parseFloat(revenue.rows[0].total),
      ordersToday:      parseInt(todayOrders.rows[0].count),
    });
  } catch (err) { next(err); }
});

// ─── Users ────────────────────────────────────────────────────────────────────
router.get('/users', requireAuth, requireAdmin, async (_req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, name, email, role, is_plus_member, strikes, is_suspended, created_at
       FROM users ORDER BY created_at DESC`
    );
    res.json(rows);
  } catch (err) { next(err); }
});

router.patch('/users/:id/suspend', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `UPDATE users SET is_suspended = NOT is_suspended WHERE id = $1 RETURNING id, name, is_suspended`,
      [req.params.id]
    );
    res.json(rows[0]);
  } catch (err) { next(err); }
});

router.delete('/users/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    await pool.query(`DELETE FROM users WHERE id = $1`, [req.params.id]);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ─── Orders ───────────────────────────────────────────────────────────────────
router.get('/orders', requireAuth, requireAdmin, async (_req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT o.id, o.status, o.total, o.created_at,
              o.user_name AS customer_name, o.commerce_name,
              u.email AS customer_email
       FROM orders o
       LEFT JOIN users u ON o.user_id = u.id
       ORDER BY o.created_at DESC LIMIT 200`
    );
    res.json(rows);
  } catch (err) { next(err); }
});

// ─── Commerces ────────────────────────────────────────────────────────────────
router.get('/commerces', requireAuth, requireAdmin, async (_req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT c.*, u.name AS vendor_name, u.email AS vendor_email,
              (SELECT COUNT(*) FROM orders o WHERE o.commerce_id = c.id) AS total_orders
       FROM commerces c
       LEFT JOIN users u ON u.vendor_commerce_id = c.id AND u.role = 'vendor'
       ORDER BY c.name`
    );
    res.json(rows);
  } catch (err) { next(err); }
});

// ─── Coupons ──────────────────────────────────────────────────────────────────
router.get('/coupons', requireAuth, requireAdmin, async (_req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT cp.*, c.name AS commerce_name
       FROM coupons cp
       LEFT JOIN commerces c ON cp.commerce_id = c.id
       ORDER BY cp.created_at DESC`
    );
    res.json(rows);
  } catch (err) { next(err); }
});

// ─── Create student user ─────────────────────────────────────────────────────
router.post('/users', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const { name, email, password, cedula } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Nombre, correo y contraseña son requeridos' });
    }
    const clean = email.trim().toLowerCase();
    const { rows: existing } = await pool.query('SELECT id FROM users WHERE email = $1', [clean]);
    if (existing.length) return res.status(409).json({ error: 'Este correo ya está registrado' });

    const hash = await bcrypt.hash(password.trim(), 10);
    const { rows } = await pool.query(
      `INSERT INTO users (name, email, password_hash, role, cedula_number)
       VALUES ($1, $2, $3, 'student', $4)
       RETURNING id, name, email, role, created_at`,
      [name.trim(), clean, hash, cedula?.trim() || null]
    );
    sendWelcomeEmail({ name: rows[0].name, email: rows[0].email, password: password.trim() }).catch(() => {});
    res.status(201).json(rows[0]);
  } catch (err) { next(err); }
});

// ─── Create commerce + vendor account ────────────────────────────────────────
router.post('/commerces', requireAuth, requireAdmin, async (req, res, next) => {
  const client = await pool.connect();
  try {
    const {
      name, category, description, accentColor,
      vendorName, vendorEmail, vendorPassword,
    } = req.body;

    if (!name || !vendorEmail || !vendorPassword || !vendorName) {
      return res.status(400).json({ error: 'Nombre del comercio y datos del encargado son requeridos' });
    }

    const cleanEmail = vendorEmail.trim().toLowerCase();
    const { rows: existing } = await pool.query('SELECT id FROM users WHERE email = $1', [cleanEmail]);
    if (existing.length) return res.status(409).json({ error: 'El correo del encargado ya está en uso' });

    // Auto-generate next commerce ID (c7, c8, …)
    const { rows: ids } = await pool.query(
      `SELECT id FROM commerces WHERE id ~ '^c[0-9]+$' ORDER BY CAST(substring(id,2) AS INT) DESC LIMIT 1`
    );
    const nextNum = ids.length ? parseInt(ids[0].id.slice(1)) + 1 : 1;
    const commerceId = `c${nextNum}`;

    await client.query('BEGIN');

    const { rows: [commerce] } = await client.query(
      `INSERT INTO commerces (id, name, category, description, accent_color, is_open)
       VALUES ($1, $2, $3, $4, $5, false)
       RETURNING *`,
      [commerceId, name.trim(), category?.trim() || 'General', description?.trim() || '', accentColor || '#357991']
    );

    const hash = await bcrypt.hash(vendorPassword.trim(), 10);
    const { rows: [vendor] } = await client.query(
      `INSERT INTO users (name, email, password_hash, role, vendor_commerce_id)
       VALUES ($1, $2, $3, 'vendor', $4)
       RETURNING id, name, email, role, vendor_commerce_id`,
      [vendorName.trim(), cleanEmail, hash, commerceId]
    );

    await client.query('COMMIT');
    sendWelcomeEmail({ name: vendor.name, email: vendor.email, password: vendorPassword.trim() }).catch(() => {});
    res.status(201).json({ commerce, vendor });
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
});

// ─── Create admin user ────────────────────────────────────────────────────────
router.post('/create-admin', async (req, res, next) => {
  try {
    const { name, email, password, secret } = req.body;
    if (secret !== process.env.ADMIN_SECRET) {
      return res.status(403).json({ error: 'Secret incorrecto' });
    }
    const hash = await bcrypt.hash(password, 10);
    const { rows } = await pool.query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, 'admin')
       ON CONFLICT (email) DO UPDATE SET role = 'admin'
       RETURNING id, name, email, role`,
      [name, email.toLowerCase(), hash]
    );
    sendWelcomeEmail({ name: rows[0].name, email: rows[0].email, password: password.trim() }).catch(() => {});
    res.json(rows[0]);
  } catch (err) { next(err); }
});

module.exports = router;
