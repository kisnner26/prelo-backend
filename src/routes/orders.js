const express = require('express');
const pool    = require('../db');
const { requireAuth, requireVendor } = require('../middleware/auth');

const router = express.Router();

// ─── POST /api/orders ─────────────────────────────────────────────────────────
router.post('/', requireAuth, async (req, res, next) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { commerceId, commerceName, commerceLogoUrl, items, pickupTime,
            total, notes, paymentMethod, cashAmount } = req.body;

    if (!items?.length) return res.status(400).json({ error: 'El pedido necesita al menos un ítem' });

    const orderId = `PRE-${Date.now().toString(36).toUpperCase().slice(-6)}${Math.random().toString(36).slice(2,4).toUpperCase()}`;

    const { rows: [order] } = await client.query(
      `INSERT INTO orders (id, user_id, user_name, user_strikes_at_order, commerce_id, commerce_name,
         commerce_logo_url, customer_photo_url, pickup_time, total, notes, payment_method, cash_amount)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING *`,
      [orderId, req.user.id, req.user.name, req.user.strikes,
       commerceId, commerceName, commerceLogoUrl || null,
       req.user.photo_url || null,
       pickupTime ? new Date(pickupTime) : null,
       parseFloat(total), notes || '', paymentMethod || '', cashAmount ? parseFloat(cashAmount) : null]
    );

    for (const ci of items) {
      await client.query(
        `INSERT INTO order_items (order_id, menu_item_id, menu_item_name, menu_item_price,
           menu_item_category, menu_item_emoji, menu_item_image_url, commerce_id, quantity, notes)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        [orderId, ci.menuItem.id, ci.menuItem.name, ci.menuItem.price,
         ci.menuItem.category || '', ci.menuItem.emoji || '',
         ci.menuItem.imageURL || null, ci.menuItem.commerceId || commerceId,
         ci.quantity, ci.notes || '']
      );
    }

    // Notify user
    await client.query(
      `INSERT INTO notifications (user_id, title, message) VALUES ($1,$2,$3)`,
      [req.user.id, 'Pedido confirmado',
       `${commerceName} recibió tu pedido #${orderId.slice(-6)}. Ya están en eso.`]
    );

    await client.query('COMMIT');
    res.status(201).json(await fetchFullOrder(orderId));
  } catch (err) { await client.query('ROLLBACK'); next(err); }
  finally { client.release(); }
});

// ─── GET /api/orders ──────────────────────────────────────────────────────────
// Student: their own orders.  Vendor: orders for their commerce.
router.get('/', requireAuth, async (req, res, next) => {
  try {
    let query, params;
    if (req.user.role === 'vendor') {
      query  = 'SELECT id FROM orders WHERE commerce_id = $1 ORDER BY created_at DESC';
      params = [req.user.vendor_commerce_id];
    } else {
      query  = 'SELECT id FROM orders WHERE user_id = $1 ORDER BY created_at DESC';
      params = [req.user.id];
    }
    const { rows } = await pool.query(query, params);
    const full = await Promise.all(rows.map(r => fetchFullOrder(r.id)));
    res.json(full);
  } catch (err) { next(err); }
});

// ─── GET /api/orders/:id ──────────────────────────────────────────────────────
router.get('/:id', requireAuth, async (req, res, next) => {
  try {
    const order = await fetchFullOrder(req.params.id);
    if (!order) return res.status(404).json({ error: 'Pedido no encontrado' });
    res.json(order);
  } catch (err) { next(err); }
});

// ─── PATCH /api/orders/:id/status ────────────────────────────────────────────
router.patch('/:id/status', requireAuth, async (req, res, next) => {
  try {
    const { status } = req.body;
    const validStatuses = ['pending','preparing','ready','delivered','noShow','cancelled'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ error: 'Estado inválido' });
    }

    const { rows } = await pool.query(
      'UPDATE orders SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING *',
      [status, req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Pedido no encontrado' });

    // Add strike if noShow
    if (status === 'noShow') {
      await pool.query(
        'UPDATE users SET strikes = strikes + 1 WHERE id = $1',
        [rows[0].user_id]
      );
      await pool.query(
        `UPDATE users SET is_suspended = TRUE WHERE id = $1 AND strikes >= 3`,
        [rows[0].user_id]
      );
    }

    // Notify relevant parties
    const notifyUserId = rows[0].user_id;
    const msgs = {
      preparing: { title: 'Comercio preparando', msg: `${rows[0].commerce_name} aceptó el pedido #${req.params.id.slice(-6)}.` },
      ready:     { title: 'Pedido listo', msg: `Muestra el ID #${req.params.id.slice(-6)} para retirar en ${rows[0].commerce_name}.` },
      delivered: { title: 'Pedido entregado', msg: `Tu pedido #${req.params.id.slice(-6)} fue completado. ¡Gracias!` },
      noShow:    { title: 'No presentado', msg: `Strike registrado por no retirar el pedido #${req.params.id.slice(-6)}.` },
    };
    if (msgs[status]) {
      await pool.query(
        'INSERT INTO notifications (user_id, title, message) VALUES ($1,$2,$3)',
        [notifyUserId, msgs[status].title, msgs[status].msg]
      );
    }

    res.json(await fetchFullOrder(req.params.id));
  } catch (err) { next(err); }
});

// ─── GET /api/orders/:id/messages ────────────────────────────────────────────
router.get('/:id/messages', requireAuth, async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      'SELECT * FROM order_messages WHERE order_id = $1 ORDER BY created_at',
      [req.params.id]
    );
    res.json(rows.map(r => ({
      id:          r.id,
      orderId:     r.order_id,
      senderName:  r.sender_name,
      text:        r.content,
      fromVendor:  r.from_vendor,
      createdAt:   r.created_at,
    })));
  } catch (err) { next(err); }
});

// ─── POST /api/orders/:id/messages ───────────────────────────────────────────
router.post('/:id/messages', requireAuth, async (req, res, next) => {
  try {
    const { text, fromVendor } = req.body;
    if (!text?.trim()) return res.status(400).json({ error: 'Mensaje vacío' });
    const senderName = req.user.name;
    const { rows } = await pool.query(
      'INSERT INTO order_messages (order_id, sender_name, content, from_vendor) VALUES ($1,$2,$3,$4) RETURNING *',
      [req.params.id, senderName, text.trim(), !!fromVendor]
    );
    res.status(201).json({
      id:         rows[0].id,
      orderId:    rows[0].order_id,
      senderName: rows[0].sender_name,
      text:       rows[0].content,
      fromVendor: rows[0].from_vendor,
      createdAt:  rows[0].created_at,
    });
  } catch (err) { next(err); }
});

// ─── Helper: fetch order with nested items ────────────────────────────────────
async function fetchFullOrder(orderId) {
  const { rows: [o] } = await pool.query('SELECT * FROM orders WHERE id = $1', [orderId]);
  if (!o) return null;
  const { rows: items } = await pool.query(
    'SELECT * FROM order_items WHERE order_id = $1', [orderId]
  );
  return {
    id:                 o.id,
    userId:             o.user_id,
    userName:           o.user_name,
    userStrikesAtOrder: o.user_strikes_at_order,
    commerceId:         o.commerce_id,
    commerceName:       o.commerce_name,
    commerceLogoURL:    o.commerce_logo_url,
    customerPhotoURL:   o.customer_photo_url,
    status:             o.status,
    pickupTime:         o.pickup_time,
    createdAt:          o.created_at,
    total:              parseFloat(o.total),
    notes:              o.notes,
    paymentMethod:      o.payment_method,
    cashAmount:         o.cash_amount ? parseFloat(o.cash_amount) : null,
    items: items.map(i => ({
      id:       i.id,
      quantity: i.quantity,
      notes:    i.notes,
      menuItem: {
        id:          i.menu_item_id || i.id,
        commerceId:  i.commerce_id,
        name:        i.menu_item_name,
        description: '',
        price:       parseFloat(i.menu_item_price),
        category:    i.menu_item_category,
        emoji:       i.menu_item_emoji,
        imageURL:    i.menu_item_image_url,
        isAvailable: true,
        isFeatured:  false,
        calories:    null,
      },
    })),
  };
}

module.exports = router;
