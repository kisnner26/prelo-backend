const jwt  = require('jsonwebtoken');
const pool = require('../db');

const SECRET = process.env.JWT_SECRET;
const knownPlaceholders = [
  'prelo_dev_secret_change_in_production',
  'replace_with_a_strong_random_secret_at_least_64_chars',
];
if (!SECRET || Buffer.byteLength(SECRET.trim()) < 32 || knownPlaceholders.includes(SECRET.trim())) {
  throw new Error('JWT_SECRET debe ser un secreto propio de al menos 32 bytes.');
}

// Middleware: verify JWT and attach req.user
async function requireAuth(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Token requerido' });
  }
  const token = header.slice(7);
  try {
    const payload = jwt.verify(token, SECRET);
    const { rows } = await pool.query(
      'SELECT id, name, email, role, photo_url, strikes, is_suspended, cedula_number, is_plus_member, vendor_commerce_id FROM users WHERE id = $1',
      [payload.userId]
    );
    if (!rows[0]) return res.status(401).json({ error: 'Usuario no encontrado' });
    req.user = rows[0];
    next();
  } catch {
    return res.status(401).json({ error: 'Token inválido o expirado' });
  }
}

// Middleware: vendor only
function requireVendor(req, res, next) {
  if (req.user?.role !== 'vendor') {
    return res.status(403).json({ error: 'Acceso solo para comercios' });
  }
  next();
}

function signToken(userId) {
  return jwt.sign({ userId }, SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });
}

module.exports = { requireAuth, requireVendor, signToken };
