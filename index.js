require('dotenv').config();
const express = require('express');
const cors    = require('cors');
const path    = require('path');

const authRoutes          = require('./src/routes/auth');
const commerceRoutes      = require('./src/routes/commerces');
const menuRoutes          = require('./src/routes/menu');
const orderRoutes         = require('./src/routes/orders');
const couponRoutes        = require('./src/routes/coupons');
const notificationRoutes  = require('./src/routes/notifications');
const userRoutes          = require('./src/routes/users');
const uploadRoutes        = require('./src/routes/upload');
const adminRoutes         = require('./src/routes/admin');
const initDb              = require('./src/initDb');

const app  = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
// Serve uploaded photos as static files → http://localhost:3000/uploads/filename.jpg
app.use('/uploads', express.static(path.join(__dirname, 'public/uploads')));

app.get('/api/health', (_req, res) =>
  res.json({ status: 'ok', service: 'PRELO API', ts: new Date().toISOString() })
);

app.use('/api/auth',          authRoutes);
app.use('/api/commerces',     commerceRoutes);
app.use('/api/menu',          menuRoutes);
app.use('/api/orders',        orderRoutes);
app.use('/api/coupons',       couponRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/users',         userRoutes);
app.use('/api/upload',        uploadRoutes);
app.use('/api/admin',         adminRoutes);
// Serve admin panel at /admin
app.use('/admin', express.static(path.join(__dirname, 'public/admin')));

// Global error handler
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: err.message || 'Error interno del servidor' });
});

async function start() {
  try {
    await initDb();
    app.listen(PORT, () => console.log(`PRELO API → http://localhost:${PORT}/api/health`));
  } catch (err) {
    console.error('[Startup] Error inicializando PRELO:', err);
    process.exit(1);
  }
}

start();
