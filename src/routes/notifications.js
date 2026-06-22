const express = require('express');
const pool    = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// ─── GET /api/notifications ───────────────────────────────────────────────────
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      'SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50',
      [req.user.id]
    );
    res.json(rows.map(mapNotif));
  } catch (err) { next(err); }
});

// ─── PATCH /api/notifications/read-all ───────────────────────────────────────
router.patch('/read-all', requireAuth, async (req, res, next) => {
  try {
    await pool.query('UPDATE notifications SET is_read = TRUE WHERE user_id = $1', [req.user.id]);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ─── DELETE /api/notifications/:id ───────────────────────────────────────────
router.delete('/:id', requireAuth, async (req, res, next) => {
  try {
    await pool.query('DELETE FROM notifications WHERE id = $1 AND user_id = $2',
      [req.params.id, req.user.id]);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ─── POST /api/notifications (internal use / support) ────────────────────────
router.post('/', requireAuth, async (req, res, next) => {
  try {
    const { title, message } = req.body;
    if (!title || !message) return res.status(400).json({ error: 'Título y mensaje requeridos' });
    const { rows } = await pool.query(
      'INSERT INTO notifications (user_id, title, message) VALUES ($1,$2,$3) RETURNING *',
      [req.user.id, title, message]
    );
    res.status(201).json(mapNotif(rows[0]));
  } catch (err) { next(err); }
});

function mapNotif(r) {
  return { id: r.id, title: r.title, message: r.message, isRead: r.is_read, createdAt: r.created_at };
}

module.exports = router;
