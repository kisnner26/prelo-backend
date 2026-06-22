const express = require('express');
const multer  = require('multer');
const path    = require('path');
const fs      = require('fs');
const { requireAuth } = require('../middleware/auth');
const pool    = require('../db');

const router = express.Router();

// Store uploads in public/uploads/
const uploadsDir = path.join(__dirname, '../../public/uploads');
fs.mkdirSync(uploadsDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename:    (_req, file, cb) => {
    const ext  = path.extname(file.originalname).toLowerCase() || '.jpg';
    const name = `${Date.now()}-${Math.random().toString(36).slice(2,7)}${ext}`;
    cb(null, name);
  },
});

const upload = multer({
  storage,
  limits:    { fileSize: 5 * 1024 * 1024 }, // 5 MB max
  fileFilter: (_req, file, cb) => {
    const ok = /^image\/(jpeg|png|webp|heic)$/i.test(file.mimetype);
    cb(ok ? null : new Error('Solo se aceptan imágenes (JPEG, PNG, WebP)'), ok);
  },
});

// ─── POST /api/upload/photo ───────────────────────────────────────────────────
// Body: multipart/form-data  { photo: <file>, type: "commerce" | "menu" | "profile", targetId: "c1" }
router.post('/photo', requireAuth, upload.single('photo'), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No se recibió ningún archivo' });

    const host    = `${req.protocol}://${req.get('host')}`;
    const fileURL = `${host}/uploads/${req.file.filename}`;
    const { type, targetId } = req.body;

    // Update DB if a targetId was provided
    if (type === 'commerce' && targetId) {
      if (req.user.role !== 'vendor' || req.user.vendor_commerce_id !== targetId) {
        return res.status(403).json({ error: 'No puedes modificar este comercio' });
      }
      await pool.query(
        'UPDATE commerces SET profile_photo_url = $1 WHERE id = $2',
        [fileURL, targetId]
      );
    } else if (type === 'menu' && targetId) {
      await pool.query(
        'UPDATE menu_items SET image_url = $1 WHERE id = $2 AND commerce_id = $3',
        [fileURL, targetId, req.user.vendor_commerce_id]
      );
    } else if (type === 'profile') {
      await pool.query(
        'UPDATE users SET photo_url = $1 WHERE id = $2',
        [fileURL, req.user.id]
      );
    }

    res.json({ url: fileURL });
  } catch (err) { next(err); }
});

module.exports = router;
