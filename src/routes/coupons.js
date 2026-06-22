const express = require('express');
const pool    = require('../db');
const { requireAuth, requireVendor } = require('../middleware/auth');

const router = express.Router();

// ─── GET /api/coupons ─────────────────────────────────────────────────────────
router.get('/', async (_req, res, next) => {
  try {
    const { rows } = await pool.query(
      "SELECT * FROM coupons WHERE is_active = TRUE ORDER BY created_at DESC"
    );
    res.json(rows.map(mapCoupon));
  } catch (err) { next(err); }
});

// ─── POST /api/coupons/validate ───────────────────────────────────────────────
router.post('/validate', requireAuth, async (req, res, next) => {
  try {
    const { code, commerceId } = req.body;
    if (!code) return res.status(400).json({ error: 'Código requerido' });
    const { rows } = await pool.query(
      "SELECT * FROM coupons WHERE UPPER(code) = UPPER($1) AND is_active = TRUE",
      [code.trim()]
    );
    const c = rows[0];
    if (!c) return res.status(404).json({ error: 'Cupón no válido o expirado' });
    if (c.is_plus_only && !req.user.is_plus_member) {
      return res.status(403).json({ error: 'Este cupón es exclusivo para miembros Plus' });
    }
    if (c.commerce_id && commerceId && c.commerce_id !== commerceId) {
      return res.status(400).json({ error: 'Este cupón no aplica para este comercio' });
    }
    res.json(mapCoupon(c));
  } catch (err) { next(err); }
});

// ─── POST /api/coupons ────────────────────────────────────────────────────────
router.post('/', requireAuth, requireVendor, async (req, res, next) => {
  try {
    const { code, title, description, percent, isPlusOnly } = req.body;
    if (!code || !percent) return res.status(400).json({ error: 'Código y porcentaje requeridos' });
    const clean = code.trim().toUpperCase();
    const id    = `cp-${Date.now().toString(36)}`;
    const { rows } = await pool.query(
      `INSERT INTO coupons (id, code, title, description, commerce_id, percent, is_plus_only)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [id, clean, title || clean, description || 'Promoción del comercio.',
       req.user.vendor_commerce_id, Math.min(Math.max(parseFloat(percent), 1), 80), !!isPlusOnly]
    );
    res.status(201).json(mapCoupon(rows[0]));
  } catch (err) { next(err); }
});

// ─── PATCH /api/coupons/:id/deactivate ───────────────────────────────────────
router.patch('/:id/deactivate', requireAuth, requireVendor, async (req, res, next) => {
  try {
    await pool.query(
      'UPDATE coupons SET is_active = FALSE WHERE id = $1 AND commerce_id = $2',
      [req.params.id, req.user.vendor_commerce_id]
    );
    res.json({ ok: true });
  } catch (err) { next(err); }
});

function mapCoupon(r) {
  return {
    id:          r.id,
    code:        r.code,
    title:       r.title,
    description: r.description,
    commerceId:  r.commerce_id,
    percent:     parseFloat(r.percent),
    isActive:    r.is_active,
    isPlusOnly:  r.is_plus_only,
  };
}

module.exports = router;
