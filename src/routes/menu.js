const express = require('express');
const pool    = require('../db');
const { requireAuth, requireVendor } = require('../middleware/auth');

const router = express.Router();

// ─── GET /api/menu (all items) ────────────────────────────────────────────────
router.get('/', async (_req, res, next) => {
  try {
    const { rows } = await pool.query(
      'SELECT * FROM menu_items ORDER BY commerce_id, is_featured DESC, created_at'
    );
    res.json(rows.map(mapItem));
  } catch (err) { next(err); }
});

// ─── GET /api/menu/:commerceId ────────────────────────────────────────────────
router.get('/:commerceId', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      'SELECT * FROM menu_items WHERE commerce_id = $1 ORDER BY is_featured DESC, created_at',
      [req.params.commerceId]
    );
    res.json(rows.map(mapItem));
  } catch (err) { next(err); }
});

// ─── POST /api/menu ───────────────────────────────────────────────────────────
router.post('/', requireAuth, requireVendor, async (req, res, next) => {
  try {
    const { name, description, price, category, imageUrl, emoji, calories } = req.body;
    if (!name || !price) return res.status(400).json({ error: 'Nombre y precio son requeridos' });
    const commerceId = req.user.vendor_commerce_id;
    const id = `m-${Date.now()}-${Math.random().toString(36).slice(2,7)}`;
    const { rows } = await pool.query(
      `INSERT INTO menu_items (id, commerce_id, name, description, price, category, emoji, image_url, calories)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [id, commerceId, name.trim(), description || '', parseFloat(price),
       category || 'General', emoji || '', imageUrl || null, calories || null]
    );
    res.status(201).json(mapItem(rows[0]));
  } catch (err) { next(err); }
});

// ─── PATCH /api/menu/:id ──────────────────────────────────────────────────────
router.patch('/:id', requireAuth, requireVendor, async (req, res, next) => {
  try {
    const { name, description, price, category, imageUrl, emoji, calories, isFeatured } = req.body;
    const { rows } = await pool.query(
      `UPDATE menu_items SET
         name         = COALESCE($1, name),
         description  = COALESCE($2, description),
         price        = COALESCE($3, price),
         category     = COALESCE($4, category),
         image_url    = COALESCE($5, image_url),
         emoji        = COALESCE($6, emoji),
         calories     = COALESCE($7, calories),
         is_featured  = COALESCE($8, is_featured)
       WHERE id = $9 AND commerce_id = $10 RETURNING *`,
      [name, description, price ? parseFloat(price) : null, category,
       imageUrl, emoji, calories, isFeatured, req.params.id, req.user.vendor_commerce_id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Ítem no encontrado' });
    res.json(mapItem(rows[0]));
  } catch (err) { next(err); }
});

// ─── PATCH /api/menu/:id/toggle-available ─────────────────────────────────────
router.patch('/:id/toggle-available', requireAuth, requireVendor, async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      'UPDATE menu_items SET is_available = NOT is_available WHERE id = $1 AND commerce_id = $2 RETURNING *',
      [req.params.id, req.user.vendor_commerce_id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Ítem no encontrado' });
    res.json(mapItem(rows[0]));
  } catch (err) { next(err); }
});

// ─── DELETE /api/menu/:id ─────────────────────────────────────────────────────
router.delete('/:id', requireAuth, requireVendor, async (req, res, next) => {
  try {
    await pool.query(
      'DELETE FROM menu_items WHERE id = $1 AND commerce_id = $2',
      [req.params.id, req.user.vendor_commerce_id]
    );
    res.json({ ok: true });
  } catch (err) { next(err); }
});

function mapItem(r) {
  return {
    id:          r.id,
    commerceId:  r.commerce_id,
    name:        r.name,
    description: r.description,
    price:       parseFloat(r.price),
    category:    r.category,
    emoji:       r.emoji,
    imageURL:    r.image_url,
    isAvailable: r.is_available,
    isFeatured:  r.is_featured,
    calories:    r.calories,
  };
}

module.exports = router;
module.exports.mapItem = mapItem;
