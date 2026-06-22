const express = require('express');
const bcrypt   = require('bcryptjs');
const pool     = require('../db');
const { requireAuth } = require('../middleware/auth');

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
    res.json(rows[0]);
  } catch (err) { next(err); }
});

module.exports = router;
