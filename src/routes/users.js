const express = require('express');
const bcrypt  = require('bcryptjs');
const pool    = require('../db');
const { requireAuth } = require('../middleware/auth');
const { sanitizeUser } = require('./auth');

const router = express.Router();

// ─── GET /api/users/me ────────────────────────────────────────────────────────
router.get('/me', requireAuth, (req, res) => res.json(sanitizeUser(req.user)));

// ─── PATCH /api/users/plus ────────────────────────────────────────────────────
router.patch('/plus', requireAuth, async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      'UPDATE users SET is_plus_member = NOT is_plus_member WHERE id = $1 RETURNING *',
      [req.user.id]
    );
    const active = rows[0].is_plus_member;
    await pool.query(
      'INSERT INTO notifications (user_id, title, message) VALUES ($1,$2,$3)',
      [req.user.id,
       active ? 'Miembro Plus activado' : 'Membresía Plus cancelada',
       active
         ? 'Tienes acceso a cola prioritaria, cupones exclusivos y soporte express.'
         : 'Tu membresía fue cancelada. Puedes reactivarla cuando quieras.']
    );
    res.json(sanitizeUser(rows[0]));
  } catch (err) { next(err); }
});

// ─── PATCH /api/users/profile ─────────────────────────────────────────────────
router.patch('/profile', requireAuth, async (req, res, next) => {
  try {
    const { name, photoUrl } = req.body;
    const { rows } = await pool.query(
      `UPDATE users SET
         name      = COALESCE($1, name),
         photo_url = COALESCE($2, photo_url),
         updated_at = NOW()
       WHERE id = $3 RETURNING *`,
      [name?.trim() || null, photoUrl || null, req.user.id]
    );
    res.json(sanitizeUser(rows[0]));
  } catch (err) { next(err); }
});

// ─── PATCH /api/users/password ────────────────────────────────────────────────
router.patch('/password', requireAuth, async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Contraseña actual y nueva son requeridas' });
    }
    const { rows } = await pool.query('SELECT password_hash FROM users WHERE id = $1', [req.user.id]);
    const ok = await bcrypt.compare(currentPassword.trim(), rows[0].password_hash);
    if (!ok) return res.status(401).json({ error: 'Contraseña actual incorrecta' });

    const hash = await bcrypt.hash(newPassword.trim(), 10);
    await pool.query('UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2', [hash, req.user.id]);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ─── POST /api/users/support-ticket ──────────────────────────────────────────
router.post('/support-ticket', requireAuth, async (req, res, next) => {
  try {
    const { orderId, commerceId, commerceName, issue, priority } = req.body;
    if (!issue) return res.status(400).json({ error: 'El problema es requerido' });
    const { rows } = await pool.query(
      `INSERT INTO support_tickets (order_id, commerce_id, commerce_name, user_id, user_name, issue, priority, is_escalated)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [orderId || null, commerceId || null, commerceName || null,
       req.user.id, req.user.name, issue,
       ['normal','urgent','admin'].includes(priority) ? priority : 'normal',
       priority === 'admin']
    );
    res.status(201).json(rows[0]);
  } catch (err) { next(err); }
});

module.exports = router;
