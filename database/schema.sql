-- PRELO Database Schema
-- Run this in pgAdmin 4: create a database named "prelo_db" then execute this file.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ─── Users (students + vendors) ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
    id                UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    name              VARCHAR(100) NOT NULL,
    email             VARCHAR(100) UNIQUE NOT NULL,
    password_hash     VARCHAR(255) NOT NULL,
    role              VARCHAR(20)  NOT NULL DEFAULT 'student'
                          CHECK (role IN ('student', 'vendor', 'admin')),
    cedula_number     VARCHAR(25),
    biometric_verified BOOLEAN     NOT NULL DEFAULT FALSE,
    is_plus_member    BOOLEAN      NOT NULL DEFAULT FALSE,
    photo_url         VARCHAR(500),
    strikes           INTEGER      NOT NULL DEFAULT 0,
    is_suspended      BOOLEAN      NOT NULL DEFAULT FALSE,
    vendor_commerce_id VARCHAR(10),
    created_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- ─── Commerces ─────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS commerces (
    id                VARCHAR(10)  PRIMARY KEY,
    name              VARCHAR(100) NOT NULL,
    description       TEXT         NOT NULL DEFAULT '',
    logo_url          VARCHAR(500),
    cover_url         VARCHAR(500),
    profile_photo_url VARCHAR(500),
    accent_color      VARCHAR(10)  NOT NULL DEFAULT '#0B3D91',
    category          VARCHAR(50)  NOT NULL DEFAULT 'General',
    is_open           BOOLEAN      NOT NULL DEFAULT TRUE,
    rating            DECIMAL(3,2) NOT NULL DEFAULT 4.5,
    review_count      INTEGER      NOT NULL DEFAULT 0,
    estimated_minutes INTEGER      NOT NULL DEFAULT 15,
    queue_level       VARCHAR(20)  NOT NULL DEFAULT 'Media',
    created_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- ─── Menu Items ────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS menu_items (
    id           VARCHAR(40)  PRIMARY KEY,
    commerce_id  VARCHAR(10)  NOT NULL REFERENCES commerces(id),
    name         VARCHAR(100) NOT NULL,
    description  TEXT         NOT NULL DEFAULT '',
    price        DECIMAL(8,2) NOT NULL,
    category     VARCHAR(50)  NOT NULL DEFAULT 'General',
    emoji        VARCHAR(10)  NOT NULL DEFAULT '',
    image_url    VARCHAR(500),
    is_available BOOLEAN      NOT NULL DEFAULT TRUE,
    is_featured  BOOLEAN      NOT NULL DEFAULT FALSE,
    calories     INTEGER,
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- ─── Orders ────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS orders (
    id                    VARCHAR(30)  PRIMARY KEY,
    user_id               UUID         NOT NULL REFERENCES users(id),
    user_name             VARCHAR(100) NOT NULL,
    user_strikes_at_order INTEGER      NOT NULL DEFAULT 0,
    commerce_id           VARCHAR(10)  NOT NULL REFERENCES commerces(id),
    commerce_name         VARCHAR(100) NOT NULL,
    commerce_logo_url     VARCHAR(500),
    customer_photo_url    VARCHAR(500),
    status                VARCHAR(20)  NOT NULL DEFAULT 'pending'
                              CHECK (status IN ('pending','preparing','ready','delivered','noShow','cancelled')),
    pickup_time           TIMESTAMPTZ,
    total                 DECIMAL(8,2) NOT NULL,
    notes                 TEXT         NOT NULL DEFAULT '',
    payment_method        VARCHAR(30)  NOT NULL DEFAULT '',
    cash_amount           DECIMAL(8,2),
    created_at            TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at            TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- ─── Order Items (snapshot at order time) ──────────────────────────────────────
CREATE TABLE IF NOT EXISTS order_items (
    id                  UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id            VARCHAR(30)  NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    menu_item_id        VARCHAR(40),
    menu_item_name      VARCHAR(100) NOT NULL,
    menu_item_price     DECIMAL(8,2) NOT NULL,
    menu_item_category  VARCHAR(50)  NOT NULL DEFAULT '',
    menu_item_emoji     VARCHAR(10)  NOT NULL DEFAULT '',
    menu_item_image_url VARCHAR(500),
    commerce_id         VARCHAR(10)  NOT NULL DEFAULT '',
    quantity            INTEGER      NOT NULL DEFAULT 1,
    notes               TEXT         NOT NULL DEFAULT ''
);

-- ─── Order Chat ─────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS order_messages (
    id          UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id    VARCHAR(30)  NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    sender_name VARCHAR(100) NOT NULL,
    content     TEXT         NOT NULL,
    from_vendor BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- ─── Coupons ───────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS coupons (
    id           VARCHAR(40)  PRIMARY KEY,
    code         VARCHAR(20)  UNIQUE NOT NULL,
    title        VARCHAR(100) NOT NULL,
    description  TEXT         NOT NULL DEFAULT '',
    commerce_id  VARCHAR(10)  REFERENCES commerces(id),
    percent      DECIMAL(5,2) NOT NULL DEFAULT 10,
    is_active    BOOLEAN      NOT NULL DEFAULT TRUE,
    is_plus_only BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- ─── Reviews ──────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS reviews (
    id          UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    commerce_id VARCHAR(10)  NOT NULL REFERENCES commerces(id),
    order_id    VARCHAR(30),
    user_id     UUID         REFERENCES users(id),
    user_name   VARCHAR(100) NOT NULL,
    rating      INTEGER      NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment     TEXT         NOT NULL DEFAULT '',
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- ─── Support Tickets ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS support_tickets (
    id           UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id     VARCHAR(30),
    commerce_id  VARCHAR(10)  REFERENCES commerces(id),
    commerce_name VARCHAR(100),
    user_id      UUID         REFERENCES users(id),
    user_name    VARCHAR(100) NOT NULL,
    issue        TEXT         NOT NULL,
    priority     VARCHAR(20)  NOT NULL DEFAULT 'normal'
                     CHECK (priority IN ('normal','urgent','admin')),
    is_escalated BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- ─── Notifications ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS notifications (
    id         UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    UUID         NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title      VARCHAR(100) NOT NULL,
    message    TEXT         NOT NULL,
    is_read    BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- ─── Refresh Tokens ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS refresh_tokens (
    id         UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    UUID         NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token      TEXT         UNIQUE NOT NULL,
    expires_at TIMESTAMPTZ  NOT NULL,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- ─── Indexes ──────────────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_menu_items_commerce    ON menu_items(commerce_id);
CREATE INDEX IF NOT EXISTS idx_orders_user            ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_commerce        ON orders(commerce_id);
CREATE INDEX IF NOT EXISTS idx_orders_status          ON orders(status);
CREATE INDEX IF NOT EXISTS idx_order_items_order      ON order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_order_messages_order   ON order_messages(order_id);
CREATE INDEX IF NOT EXISTS idx_reviews_commerce       ON reviews(commerce_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user     ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_unread   ON notifications(user_id, is_read);
