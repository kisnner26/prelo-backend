const express = require('express');
const pool    = require('../db');
const { requireAuth, requireVendor } = require('../middleware/auth');

const router = express.Router();

// ─── GET /api/commerces ────────────────────────────────────────────────────────
router.get('/', async (_req, res, next) => {
  try {
    const { rows } = await pool.query('SELECT * FROM commerces ORDER BY name');
    res.json(rows.map(mapCommerce));
  } catch (err) { next(err); }
});

// ─── GET /api/commerces/:id ───────────────────────────────────────────────────
router.get('/:id', async (req, res, next) => {
  try {
    const { rows } = await pool.query('SELECT * FROM commerces WHERE id = $1', [req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: 'Comercio no encontrado' });
    res.json(mapCommerce(rows[0]));
  } catch (err) { next(err); }
});

// ─── PATCH /api/commerces/:id/toggle-open ─────────────────────────────────────
router.patch('/:id/toggle-open', requireAuth, requireVendor, async (req, res, next) => {
  try {
    if (req.user.vendor_commerce_id !== req.params.id) {
      return res.status(403).json({ error: 'No puedes modificar otro comercio' });
    }
    const { rows } = await pool.query(
      'UPDATE commerces SET is_open = NOT is_open WHERE id = $1 RETURNING *',
      [req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Comercio no encontrado' });
    res.json(mapCommerce(rows[0]));
  } catch (err) { next(err); }
});

// ─── GET /api/commerces/:id/reviews ──────────────────────────────────────────
router.get('/:id/reviews', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      'SELECT * FROM reviews WHERE commerce_id = $1 ORDER BY created_at DESC',
      [req.params.id]
    );
    res.json(rows.map(mapReview));
  } catch (err) { next(err); }
});

// ─── POST /api/commerces/:id/reviews ─────────────────────────────────────────
router.post('/:id/reviews', requireAuth, async (req, res, next) => {
  try {
    const { orderId, rating, comment } = req.body;
    if (!rating || rating < 1 || rating > 5) {
      return res.status(400).json({ error: 'Rating debe ser entre 1 y 5' });
    }
    const { rows } = await pool.query(
      `INSERT INTO reviews (commerce_id, order_id, user_id, user_name, rating, comment)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [req.params.id, orderId || null, req.user.id, req.user.name, rating, comment || '']
    );
    // Update running average
    await pool.query(
      `UPDATE commerces SET
         rating       = (SELECT AVG(rating)::DECIMAL(3,2) FROM reviews WHERE commerce_id = $1),
         review_count = (SELECT COUNT(*) FROM reviews WHERE commerce_id = $1)
       WHERE id = $1`,
      [req.params.id]
    );
    res.status(201).json(mapReview(rows[0]));
  } catch (err) { next(err); }
});

function mapCommerce(r) {
  return {
    id:               r.id,
    name:             r.name,
    description:      r.description,
    logoURL:          r.logo_url,
    coverURL:         r.cover_url,
    profilePhotoURL:  r.profile_photo_url,
    accentColor:      r.accent_color,
    category:         r.category,
    isOpen:           r.is_open,
    rating:           parseFloat(r.rating),
    reviewCount:      r.review_count,
    estimatedMinutes: r.estimated_minutes,
    queueLevel:       r.queue_level,
  };
}

function mapReview(r) {
  return {
    id:          r.id,
    commerceId:  r.commerce_id,
    orderId:     r.order_id,
    userName:    r.user_name,
    rating:      r.rating,
    comment:     r.comment,
    createdAt:   r.created_at,
  };
}

module.exports = router;
