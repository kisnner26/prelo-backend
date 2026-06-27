/**
 * PRELO Seed Script
 * Migrates all MockData → PostgreSQL.
 * Run: node src/seed.js
 */
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const bcrypt = require('bcryptjs');
const pool   = require('./db');

async function seed({ endPool = true } = {}) {
  console.log('🌱 Iniciando seed PRELO...\n');

  // ── Commerces ──────────────────────────────────────────────────────────────
  const commerces = [
    { id:'c1', name:'Subway UAM',        description:'Subs, wraps y ensaladas listas para recoger en campus.',
      logoUrl:'https://images.unsplash.com/photo-1539252554453-80ab65ce3586?w=300&q=80',
      coverUrl:'https://images.unsplash.com/photo-1509722747041-616f39b57569?w=900&q=80',
      profilePhotoUrl:'https://images.unsplash.com/photo-1539252554453-80ab65ce3586?w=300&q=80',
      accentColor:'#0B3D91', category:'Sandwiches', isOpen:true, rating:4.8, reviewCount:512, estimatedMinutes:10, queueLevel:'Alta demanda' },
    { id:'c2', name:'Starbucks Central', description:'Café, frappés, paninis y postres rápidos.',
      logoUrl:'https://images.unsplash.com/photo-1541167760496-1628856ab772?w=300&q=80',
      coverUrl:'https://images.unsplash.com/photo-1509042239860-f550ce710b93?w=900&q=80',
      profilePhotoUrl:'https://images.unsplash.com/photo-1541167760496-1628856ab772?w=300&q=80',
      accentColor:'#0A2540', category:'Café', isOpen:true, rating:4.9, reviewCount:344, estimatedMinutes:8, queueLevel:'Media' },
    { id:'c3', name:'Green Bowl',        description:'Bowls saludables, wraps y bebidas naturales.',
      logoUrl:'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=300&q=80',
      coverUrl:'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=900&q=80',
      profilePhotoUrl:'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=300&q=80',
      accentColor:'#334155', category:'Saludable', isOpen:true, rating:4.6, reviewCount:190, estimatedMinutes:15, queueLevel:'Alta demanda' },
    { id:'c4', name:'Pizza Studio',      description:'Pizza personal, focaccias y combos express.',
      logoUrl:'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=300&q=80',
      coverUrl:'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=900&q=80',
      profilePhotoUrl:'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=300&q=80',
      accentColor:'#1E293B', category:'Italiana', isOpen:true, rating:4.5, reviewCount:221, estimatedMinutes:18, queueLevel:'Baja' },
    { id:'c5', name:'Tacos El Inge',     description:'Tacos, quesadillas y nachos para almuerzo.',
      logoUrl:'https://images.unsplash.com/photo-1565299585323-38d6b0865b47?w=300&q=80',
      coverUrl:'https://images.unsplash.com/photo-1565299585323-38d6b0865b47?w=900&q=80',
      profilePhotoUrl:'https://images.unsplash.com/photo-1565299585323-38d6b0865b47?w=300&q=80',
      accentColor:'#0F172A', category:'Mexicana', isOpen:true, rating:4.7, reviewCount:278, estimatedMinutes:12, queueLevel:'Media' },
    { id:'c6', name:'The Campus Grill',  description:'Hamburguesas, papas y combos rápidos de almuerzo.',
      logoUrl:'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=300&q=80',
      coverUrl:'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=900&q=80',
      profilePhotoUrl:'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=300&q=80',
      accentColor:'#0B1220', category:'Hamburguesas', isOpen:true, rating:4.7, reviewCount:391, estimatedMinutes:14, queueLevel:'Alta demanda' },
  ];

  for (const c of commerces) {
    await pool.query(
      `INSERT INTO commerces (id,name,description,logo_url,cover_url,profile_photo_url,accent_color,category,is_open,rating,review_count,estimated_minutes,queue_level)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
       ON CONFLICT (id) DO UPDATE SET name=EXCLUDED.name, is_open=EXCLUDED.is_open`,
      [c.id,c.name,c.description,c.logoUrl,c.coverUrl,c.profilePhotoUrl,c.accentColor,c.category,c.isOpen,c.rating,c.reviewCount,c.estimatedMinutes,c.queueLevel]
    );
  }
  console.log(`✅ ${commerces.length} comercios insertados`);

  // ── Vendor accounts ────────────────────────────────────────────────────────
  const vendorHash = await bcrypt.hash('123456', 10);
  const vendors = [
    { email:'subway',    commerceId:'c1', name:'Subway UAM' },
    { email:'cafe',      commerceId:'c2', name:'Starbucks Central' },
    { email:'saludable', commerceId:'c3', name:'Green Bowl' },
    { email:'pizza',     commerceId:'c4', name:'Pizza Studio' },
    { email:'tacos',     commerceId:'c5', name:'Tacos El Inge' },
    { email:'burguer',   commerceId:'c6', name:'The Campus Grill' },
  ];
  for (const v of vendors) {
    await pool.query(
      `INSERT INTO users (name, email, password_hash, role, vendor_commerce_id)
       VALUES ($1,$2,$3,'vendor',$4)
       ON CONFLICT (email) DO UPDATE SET password_hash=EXCLUDED.password_hash`,
      [v.name, v.email, vendorHash, v.commerceId]
    );
  }
  console.log(`✅ ${vendors.length} cuentas de comercio insertadas (password: 123456)`);

  // ── Students ───────────────────────────────────────────────────────────────
  const studentHash = await bcrypt.hash('123456', 10);
  const students = [
    { name: 'Hoowerts Gross',  email: 'usuario',                   photo: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=300&q=80' },
    { name: 'Alondra Soza',    email: 'alonssoza@uamv.edu.ni',     photo: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=300&q=80' },
    { name: 'Norman Martínez', email: 'kisglasses8@gmail.com',     photo: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=300&q=80' },
    { name: 'Carlos Rugama',   email: 'carlosrugama@uamv.edu.ni',  photo: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=300&q=80' },
    { name: 'María López',     email: 'marialopez@uamv.edu.ni',    photo: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=300&q=80' },
  ];
  for (const s of students) {
    await pool.query(
      `INSERT INTO users (name, email, password_hash, role, photo_url)
       VALUES ($1,$2,$3,'student',$4)
       ON CONFLICT (email) DO UPDATE SET name=EXCLUDED.name, password_hash=EXCLUDED.password_hash`,
      [s.name, s.email, studentHash, s.photo]
    );
  }
  console.log(`✅ ${students.length} estudiantes seeded (password: 123456)`);

  // ── Menu items ─────────────────────────────────────────────────────────────
  const items = [
    // c1 Subway
    {id:'m1', cid:'c1', name:'Italiano B.M.T.', desc:'Pepperoni, salami, jamón, queso y vegetales frescos.', price:185, cat:'Destacados', emoji:'', img:'https://images.unsplash.com/photo-1539252554453-80ab65ce3586?w=500&q=80', featured:true, cal:680},
    {id:'m2', cid:'c1', name:'Pollo Teriyaki',   desc:'Pollo a la parrilla con salsa teriyaki y vegetales.', price:175, cat:'Subs', emoji:'🥙', img:'https://images.unsplash.com/photo-1553909489-cd47e0907980?w=500&q=80', featured:true, cal:540},
    {id:'m3', cid:'c1', name:'Subway Melt',       desc:'Pavo, jamón, queso fundido y vegetales.', price:195, cat:'Subs', emoji:'', img:'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?w=500&q=80', featured:false, cal:620},
    {id:'m4', cid:'c1', name:'Galleta Macadamia', desc:'Galleta suave recién horneada.', price:45, cat:'Complementos', emoji:'🍪', img:'https://images.unsplash.com/photo-1499636136210-6f4ee915583e?w=500&q=80', featured:false, cal:180},
    {id:'m5', cid:'c1', name:'Limonada',          desc:'Bebida fría 16 oz.', price:55, cat:'Bebidas', emoji:'🥤', img:'https://images.unsplash.com/photo-1621263764928-df1444c5e859?w=500&q=80', featured:false, cal:120},
    // c2 Starbucks
    {id:'m6',  cid:'c2', name:'Iced Latte',           desc:'Espresso, leche fría y hielo.', price:125, cat:'Café', emoji:'☕️', img:'https://images.unsplash.com/photo-1517701550927-30cf4ba1dba5?w=500&q=80', featured:true, cal:180},
    {id:'m7',  cid:'c2', name:'Caramel Frappé',        desc:'Frappé de caramelo con crema batida.', price:155, cat:'Frappés', emoji:'🥤', img:'https://images.unsplash.com/photo-1572490122747-3968b75cc699?w=500&q=80', featured:true, cal:350},
    {id:'m13', cid:'c2', name:'Americano',              desc:'Espresso intenso, servido caliente.', price:85, cat:'Café', emoji:'☕️', img:'https://images.unsplash.com/photo-1521302200778-33500795e128?w=500&q=80', featured:false, cal:15},
    {id:'m14', cid:'c2', name:'Matcha Latte',           desc:'Matcha cremoso con leche fría y un toque dulce.', price:145, cat:'Bebidas frías', emoji:'🍵', img:'https://images.unsplash.com/photo-1515823064-d6e0c04616a7?w=500&q=80', featured:true, cal:240},
    {id:'m15', cid:'c2', name:'Bagel con Cream Cheese', desc:'Bagel tostado con queso crema suave.', price:110, cat:'Panadería', emoji:'🥯', img:'https://images.unsplash.com/photo-1541014741259-de529411b96a?w=500&q=80', featured:false, cal:390},
    {id:'m16', cid:'c2', name:'Banana Bread',           desc:'Pan de banano artesanal, húmedo y recién horneado.', price:95, cat:'Panadería', emoji:'🍌', img:'https://images.unsplash.com/photo-1609855990891-03e3a1f4a4d0?w=500&q=80', featured:false, cal:320},
    // c3 Green Bowl
    {id:'m8',  cid:'c3', name:'Avocado Bowl',   desc:'Arroz integral, aguacate, pollo y vegetales.', price:210, cat:'Bowls', emoji:'🥗', img:'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=500&q=80', featured:true, cal:520},
    {id:'m17', cid:'c3', name:'Smoothie Verde', desc:'Piña, espinaca, banano y jengibre natural.', price:125, cat:'Bebidas', emoji:'🥤', img:'https://images.unsplash.com/photo-1610970881699-d51e7b97f15a?w=500&q=80', featured:true, cal:190},
    {id:'m18', cid:'c3', name:'Wrap Quinoa',    desc:'Quinoa, pollo, aguacate y vegetales frescos.', price:205, cat:'Wraps', emoji:'🌯', img:'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=500&q=80', featured:false, cal:510},
    {id:'m19', cid:'c3', name:'Ensalada César', desc:'Lechuga romana, pollo a la parrilla y parmesano.', price:185, cat:'Ensaladas', emoji:'🥗', img:'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=500&q=80', featured:false, cal:430},
    {id:'m20', cid:'c3', name:'Jugo Natural',   desc:'Fruta de temporada recién licuada, sin jarabes.', price:80, cat:'Bebidas', emoji:'🧃', img:'https://images.unsplash.com/photo-1621263764928-df1444c5e859?w=500&q=80', featured:false, cal:150},
    // c4 Pizza Studio
    {id:'m9',  cid:'c4', name:'Pizza Pepperoni', desc:'Pizza personal con pepperoni y mozzarella.', price:190, cat:'Pizzas', emoji:'🍕', img:'https://images.unsplash.com/photo-1628840042765-356cda07504e?w=500&q=80', featured:true, cal:760},
    {id:'m21', cid:'c4', name:'Pizza Margherita', desc:'Mozzarella, albahaca fresca y salsa de tomate.', price:180, cat:'Pizzas', emoji:'🍕', img:'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?w=500&q=80', featured:true, cal:680},
    {id:'m22', cid:'c4', name:'Garlic Bread',    desc:'Pan artesanal con mantequilla de ajo y parmesano.', price:75, cat:'Entradas', emoji:'🥖', img:'https://images.unsplash.com/photo-1619985632461-f33748ef4bff?w=500&q=80', featured:false, cal:300},
    {id:'m23', cid:'c4', name:'Tiramisú',        desc:'Postre italiano cremoso con café y cacao.', price:120, cat:'Postres', emoji:'🍰', img:'https://images.unsplash.com/photo-1571877227200-a0d98ea607e9?w=500&q=80', featured:false, cal:420},
    {id:'m24', cid:'c4', name:'Agua Pellegrino', desc:'Agua mineral italiana con gas.', price:65, cat:'Bebidas', emoji:'💧', img:'https://images.unsplash.com/photo-1548839140-29a749e1cf4d?w=500&q=80', featured:false, cal:0},
    // c5 Tacos El Inge
    {id:'m10', cid:'c5', name:'Tacos Mixtos x3', desc:'Carne, pollo y cerdo con salsas de la casa.', price:165, cat:'Tacos', emoji:'🌮', img:'https://images.unsplash.com/photo-1551504734-5ee1c4a1479b?w=500&q=80', featured:true, cal:690},
    {id:'m25', cid:'c5', name:'Quesadilla',      desc:'Tortilla dorada con queso fundido y pico de gallo.', price:140, cat:'Antojitos', emoji:'🫓', img:'https://images.unsplash.com/photo-1565299585323-38d6b0865b47?w=500&q=80', featured:true, cal:560},
    {id:'m26', cid:'c5', name:'Nachos con Guac', desc:'Totopos, guacamole, frijoles y queso fundido.', price:155, cat:'Antojitos', emoji:'🧀', img:'https://images.unsplash.com/photo-1513456852971-30c0b8199d4d?w=500&q=80', featured:false, cal:710},
    {id:'m27', cid:'c5', name:'Horchata',        desc:'Bebida de arroz, canela y vainilla bien fría.', price:60, cat:'Bebidas', emoji:'🥛', img:'https://images.unsplash.com/photo-1621263764928-df1444c5e859?w=500&q=80', featured:false, cal:220},
    {id:'m28', cid:'c5', name:'Burrito Express', desc:'Pollo, arroz, frijoles y salsa de la casa.', price:175, cat:'Burritos', emoji:'🌯', img:'https://images.unsplash.com/photo-1626700051175-6818013e1d4f?w=500&q=80', featured:true, cal:720},
    // c6 The Campus Grill
    {id:'m11', cid:'c6', name:'Smash Burger',       desc:'Hamburguesa doble queso, salsa PRELO y papas crujientes.', price:220, cat:'Hamburguesas', emoji:'🍔', img:'https://images.unsplash.com/photo-1550547660-d9450f859349?w=500&q=80', featured:true, cal:820},
    {id:'m29', cid:'c6', name:'Cheeseburger Clásica', desc:'Carne a la parrilla, cheddar, pepinillos y papas.', price:210, cat:'Hamburguesas', emoji:'🍔', img:'https://images.unsplash.com/photo-1550547660-d9450f859349?w=500&q=80', featured:false, cal:790},
    {id:'m30', cid:'c6', name:'Wings BBQ',          desc:'Alitas glaseadas en salsa BBQ con dip ranch.', price:195, cat:'Para compartir', emoji:'🍗', img:'https://images.unsplash.com/photo-1527477396000-e27163b481c2?w=500&q=80', featured:true, cal:760},
    {id:'m31', cid:'c6', name:'Milkshake Chocolate', desc:'Batido espeso de chocolate con crema batida.', price:120, cat:'Bebidas', emoji:'🥤', img:'https://images.unsplash.com/photo-1572490122747-3968b75cc699?w=500&q=80', featured:false, cal:540},
    {id:'m12', cid:'c6', name:'Papas Trufadas',     desc:'Papas doradas con parmesano y toque de trufa.', price:95, cat:'Acompañamientos', emoji:'🍟', img:'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=500&q=80', featured:false, cal:460},
    {id:'m32', cid:'c6', name:'Onion Rings',        desc:'Aros de cebolla crujientes con salsa especial.', price:90, cat:'Acompañamientos', emoji:'🧅', img:'https://images.unsplash.com/photo-1639024471283-03518883512d?w=500&q=80', featured:false, cal:410},
  ];

  for (const i of items) {
    await pool.query(
      `INSERT INTO menu_items (id,commerce_id,name,description,price,category,emoji,image_url,is_featured,calories)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       ON CONFLICT (id) DO UPDATE SET name=EXCLUDED.name, price=EXCLUDED.price`,
      [i.id, i.cid, i.name, i.desc, i.price, i.cat, i.emoji, i.img, i.featured, i.cal]
    );
  }
  console.log(`✅ ${items.length} ítems de menú insertados`);

  // ── Coupons ────────────────────────────────────────────────────────────────
  const coupons = [
    { id:'cp1', code:'FINAL20', title:'Finales con 20%',  desc:'20% de descuento en combos seleccionados para estudiantes.', cid:null, pct:20 },
    { id:'cp2', code:'SUB15',   title:'Subway Express',   desc:'15% en Subway UAM entre 11:30 AM y 1:00 PM.', cid:'c1', pct:15 },
    { id:'cp3', code:'CAFE10',  title:'Café rápido',      desc:'10% en bebidas frías de Starbucks Central.', cid:'c2', pct:10 },
  ];
  for (const c of coupons) {
    await pool.query(
      `INSERT INTO coupons (id,code,title,description,commerce_id,percent)
       VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT (code) DO NOTHING`,
      [c.id, c.code, c.title, c.desc, c.cid, c.pct]
    );
  }
  console.log(`✅ ${coupons.length} cupones insertados`);

  console.log('\n🎉 Seed completado. Base de datos PRELO lista.\n');
  if (endPool) await pool.end();
}

if (require.main === module) {
  seed().catch(err => { console.error('❌ Error en seed:', err.message); process.exit(1); });
}

module.exports = seed;
