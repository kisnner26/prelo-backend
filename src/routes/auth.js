const express  = require('express');
const bcrypt   = require('bcryptjs');
const crypto   = require('crypto');
const pool     = require('../db');
const { signToken, requireAuth } = require('../middleware/auth');
const { sendWelcomeEmail }       = require('../emailService');

const router = express.Router();

// ─── POST /api/auth/register ───────────────────────────────────────────────────
router.post('/register', async (req, res, next) => {
  try {
    const { name, email, password, cedula, biometricVerified } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Nombre, email y contraseña son requeridos' });
    }
    const clean = email.trim().toLowerCase();
    const { rows: existing } = await pool.query('SELECT id FROM users WHERE email = $1', [clean]);
    if (existing.length) return res.status(409).json({ error: 'Este email ya está registrado' });

    const hash = await bcrypt.hash(password.trim(), 10);
    const { rows } = await pool.query(
      `INSERT INTO users (name, email, password_hash, role, cedula_number, biometric_verified)
       VALUES ($1, $2, $3, 'student', $4, $5) RETURNING *`,
      [name.trim(), clean, hash, cedula?.trim() || null, biometricVerified === true]
    );
    const user  = rows[0];
    const token = signToken(user.id);
    // Send branded welcome email (non-blocking)
    sendWelcomeEmail({ name: user.name, email: user.email, password: password.trim() }).catch(() => {});
    res.status(201).json({ token, user: sanitizeUser(user) });
  } catch (err) { next(err); }
});

// ─── POST /api/auth/login ──────────────────────────────────────────────────────
router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'Email y contraseña requeridos' });

    const clean = email.trim().toLowerCase();
    const { rows } = await pool.query('SELECT * FROM users WHERE email = $1', [clean]);
    const user = rows[0];
    if (!user) return res.status(401).json({ error: 'Usuario o contraseña incorrectos' });

    const ok = await bcrypt.compare(password.trim(), user.password_hash);
    if (!ok) return res.status(401).json({ error: 'Usuario o contraseña incorrectos' });

    if (user.is_suspended) return res.status(403).json({ error: 'Cuenta suspendida por 3 strikes' });

    const token = signToken(user.id);
    res.json({ token, user: sanitizeUser(user) });
  } catch (err) { next(err); }
});

// ─── GET /api/auth/me ─────────────────────────────────────────────────────────
router.get('/me', requireAuth, (req, res) => {
  res.json({ user: sanitizeUser(req.user) });
});

// ─── POST /api/auth/moodle ────────────────────────────────────────────────────
// Called from the iOS app after Moodle authentication succeeds.
// Finds or auto-creates a PRELO account linked to the Moodle identity.
// The Moodle token is never sent here — only the extracted profile data.
router.post('/moodle', async (req, res, next) => {
  try {
    const { moodleId, name, email, pictureUrl } = req.body;
    if (!moodleId || !name || !email) {
      return res.status(400).json({ error: 'Datos de perfil UAM incompletos' });
    }

    const cleanEmail  = email.trim().toLowerCase();
    const moodleIdStr = String(moodleId);

    let user;

    // 1. Find by moodle_id (returning user)
    const byMoodle = await pool.query('SELECT * FROM users WHERE moodle_id = $1', [moodleIdStr]);
    if (byMoodle.rows.length) {
      user = byMoodle.rows[0];
      // Keep name and photo in sync with Moodle profile
      const { rows } = await pool.query(
        'UPDATE users SET name = $1, photo_url = COALESCE($2, photo_url) WHERE id = $3 RETURNING *',
        [name.trim(), pictureUrl || null, user.id]
      );
      user = rows[0];
    } else {
      // 2. Find by email (user previously registered manually)
      const byEmail = await pool.query('SELECT * FROM users WHERE email = $1', [cleanEmail]);
      if (byEmail.rows.length) {
        const { rows } = await pool.query(
          'UPDATE users SET moodle_id = $1, photo_url = COALESCE($2, photo_url) WHERE id = $3 RETURNING *',
          [moodleIdStr, pictureUrl || null, byEmail.rows[0].id]
        );
        user = rows[0];
      } else {
        // 3. Auto-register: create account from Moodle profile
        // Store a random unguessable hash so password_hash stays NOT NULL
        // but the account can never be accessed via regular password login.
        const placeholderHash = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10);
        const { rows } = await pool.query(
          `INSERT INTO users (name, email, password_hash, role, moodle_id, photo_url, biometric_verified)
           VALUES ($1, $2, $3, 'student', $4, $5, false) RETURNING *`,
          [name.trim(), cleanEmail, placeholderHash, moodleIdStr, pictureUrl || null]
        );
        user = rows[0];
      }
    }

    if (user.is_suspended) {
      return res.status(403).json({ error: 'Cuenta suspendida por 3 strikes' });
    }

    const token = signToken(user.id);
    res.json({ token, user: sanitizeUser(user) });
  } catch (err) { next(err); }
});

// Strip password_hash from user object before sending
function sanitizeUser(u) {
  return {
    id:               u.id,
    name:             u.name,
    email:            u.email,
    role:             u.role,
    photoUrl:         u.photo_url,
    strikes:          u.strikes,
    isSuspended:      u.is_suspended,
    cedulaNumber:     u.cedula_number,
    biometricVerified: u.biometric_verified,
    isPlusMember:     u.is_plus_member,
    vendorCommerceId: u.vendor_commerce_id,
  };
}

module.exports = router;
module.exports.sanitizeUser = sanitizeUser;
