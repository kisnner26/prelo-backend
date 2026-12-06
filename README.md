# PRELO backend

API REST de PRELO: pedidos de comida por adelantado para el campus de la UAM.
Node.js + Express + PostgreSQL, sin ORM.

hermano de [PRELO iOS](https://github.com/kisnner26/prelo-ios), la app SwiftUI
que consume esta API.

## qué hace

- **auth** — registro/login de estudiantes (JWT), sesión persistente
- **pedidos** — ciclo completo: recibido → preparando → listo → entregado /
  no-show, con notificaciones
- **menú y comercios** — cada vendor administra su propio menú, cupones y
  horarios de retiro
- **cupones** — validación y aplicación de promociones por pedido
- **email** — confirmaciones y notificaciones vía SMTP (Gmail)
- **uploads** — imágenes de menú/comercios

## correr localmente

```bash
git clone https://github.com/kisnner26/prelo-backend.git
cd prelo-backend
npm install
cp .env.example .env   # completar con tu Postgres local y un JWT_SECRET propio
npm run seed           # datos de ejemplo
npm run dev
```

requiere PostgreSQL corriendo (local vía pgAdmin, o `DATABASE_URL` apuntando
a Render/Railway/Neon/Supabase en producción).

## variables de entorno

ver [`.env.example`](.env.example) para la lista completa. el servidor requiere
un `JWT_SECRET` propio de al menos 32 bytes. render lo genera al aprovisionar
el servicio; en local se puede generar con `openssl rand -hex 32`. nunca comitear
`.env` — está en `.gitignore` por una razón.
