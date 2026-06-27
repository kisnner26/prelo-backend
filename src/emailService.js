const nodemailer = require('nodemailer');
const dns = require('dns');

dns.setDefaultResultOrder('ipv4first');

// Configure in .env:
//   GMAIL_CLIENT_ID=...
//   GMAIL_CLIENT_SECRET=...
//   GMAIL_REFRESH_TOKEN=...
//   GMAIL_USER=kisnnerobando50@gmail.com
//   EMAIL_FROM="PRELO <kisnnerobando50@gmail.com>"
//
// Optional Resend fallback:
//   RESEND_API_KEY=re_...
//   EMAIL_FROM="PRELO <onboarding@resend.dev>"
//
// Optional Gmail SMTP fallback:
//   SMTP_USER=kisnnerobando50@gmail.com
//   SMTP_PASS=your_gmail_app_password   (Google → Account → Security → App passwords)
//   SMTP_FROM="PRELO 🍔 <kisnnerobando50@gmail.com>"

function smtpConfig() {
  const user = (process.env.SMTP_USER || '').trim();
  const pass = (process.env.SMTP_PASS || '').replace(/\s+/g, '');
  const from = (process.env.SMTP_FROM || `PRELO <${user}>`).trim();
  return { user, pass, from };
}

function createTransporter() {
  const { user, pass } = smtpConfig();
  return nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    family: 4,
    connectionTimeout: 15000,
    greetingTimeout: 15000,
    socketTimeout: 30000,
    auth: { user, pass },
    tls: { servername: 'smtp.gmail.com' },
  });
}

function resendConfig() {
  const apiKey = (process.env.RESEND_API_KEY || '').trim();
  const from = (process.env.EMAIL_FROM || process.env.SMTP_FROM || 'PRELO <onboarding@resend.dev>').trim();
  return { apiKey, from };
}

function cleanSecret(value) {
  return String(value || '')
    .trim()
    .replace(/^["']|["']$/g, '')
    .replace(/[,\s.]+$/g, '');
}

function cleanToken(value) {
  const raw = cleanSecret(value).replace(/\s+/g, '');
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

function describeGmailConfig(config) {
  return [
    `clientId=${config.clientId ? `${config.clientId.slice(0, 12)}...` : 'missing'}`,
    `secret=${config.clientSecret ? 'set' : 'missing'}`,
    `refresh=${config.refreshToken ? `${config.refreshToken.slice(0, 5)}...` : 'missing'}`,
    `user=${config.user || 'missing'}`,
  ].join(' ');
}

function gmailConfig() {
  const clientId = cleanSecret(process.env.GMAIL_CLIENT_ID);
  const clientSecret = cleanSecret(process.env.GMAIL_CLIENT_SECRET);
  const refreshToken = cleanToken(process.env.GMAIL_REFRESH_TOKEN);
  const user = cleanSecret(process.env.GMAIL_USER || process.env.SMTP_USER);
  const from = (process.env.EMAIL_FROM || `PRELO <${user}>`).trim();
  return { clientId, clientSecret, refreshToken, user, from };
}

function welcomeHTML({ name, email, password }) {
  const safeName = escapeHTML(name);
  const safeEmail = escapeHTML(email);
  const safePassword = escapeHTML(password);

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1.0">
  <title>Bienvenido a PRELO</title>
</head>
<body style="margin:0;padding:0;background:#09090F;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#09090F;padding:32px 16px;">
    <tr><td align="center">
      <table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#111118;border-radius:24px;overflow:hidden;border:1px solid rgba(255,255,255,0.07);">

        <!-- ── Header ── -->
        <tr>
          <td style="background:linear-gradient(150deg,#0F0F1E 0%,#13132B 100%);padding:48px 40px 36px;text-align:center;border-bottom:1px solid rgba(245,158,11,0.15);">
            <table cellpadding="0" cellspacing="0" style="margin:0 auto 20px;">
              <tr>
                <td style="background:#F59E0B;border-radius:18px;width:56px;height:56px;text-align:center;vertical-align:middle;">
                  <span style="font-size:26px;line-height:56px;">🍔</span>
                </td>
              </tr>
            </table>
            <div style="font-size:32px;font-weight:900;color:#F59E0B;letter-spacing:-1px;line-height:1;">PRELO</div>
            <div style="font-size:11px;color:rgba(255,255,255,0.35);letter-spacing:3px;text-transform:uppercase;margin-top:8px;">Campus UAM · Sin filas</div>
          </td>
        </tr>

        <!-- ── Hero message ── -->
        <tr>
          <td style="padding:44px 40px 28px;text-align:center;">
            <div style="font-size:28px;font-weight:900;color:#FFFFFF;line-height:1.2;margin-bottom:14px;">
              ¡Bienvenido,&nbsp;${safeName}!
            </div>
            <div style="font-size:15px;color:rgba(255,255,255,0.55);line-height:1.7;">
              Tu cuenta estudiantil está activa. Ya puedes explorar los comercios del campus&nbsp;UAM y hacer pedidos sin esperar en fila.
            </div>
          </td>
        </tr>

        <!-- ── Divider ── -->
        <tr>
          <td style="padding:0 40px;">
            <div style="height:1px;background:linear-gradient(90deg,transparent,rgba(245,158,11,0.35),transparent);"></div>
          </td>
        </tr>

        <!-- ── Features ── -->
        <tr>
          <td style="padding:28px 40px 8px;">
            <div style="font-size:11px;font-weight:800;color:rgba(255,255,255,0.3);letter-spacing:2.5px;text-transform:uppercase;margin-bottom:20px;">Lo que puedes hacer</div>

            ${featureRow('⚡', '#F59E0B', 'rgba(245,158,11,0.12)', 'Pedidos express', 'Ordena desde la app y recoge cuando esté listo. Sin cola, sin esperas.')}
            ${featureRow('🏪', '#10B981', 'rgba(16,185,129,0.12)', '6 comercios en campus', 'Subway, Starbucks, Green Bowl, Pizza Studio, Tacos El Inge y The Campus Grill.')}
            ${featureRow('🎫', '#6366F1', 'rgba(99,102,241,0.12)', 'Cupones y descuentos', 'Accede a promociones semanales directamente desde la sección de cupones.')}
            ${featureRow('⭐', '#F59E0B', 'rgba(245,158,11,0.12)', 'PRELO Plus disponible', 'Activa tu membresía Plus para cola prioritaria, soporte express y acceso anticipado al menú.')}
          </td>
        </tr>

        <!-- ── Divider ── -->
        <tr>
          <td style="padding:28px 40px 0;">
            <div style="height:1px;background:rgba(255,255,255,0.06);"></div>
          </td>
        </tr>

        <!-- ── Credentials ── -->
        <tr>
          <td style="padding:24px 40px;text-align:center;">
            <table width="100%" cellpadding="0" cellspacing="0" style="background:rgba(245,158,11,0.08);border:1px solid rgba(245,158,11,0.18);border-radius:16px;padding:0;">
              <tr>
                <td style="padding:20px 24px;text-align:left;">
                  <div style="font-size:11px;font-weight:800;color:rgba(245,158,11,0.72);letter-spacing:1.8px;text-transform:uppercase;margin-bottom:14px;">Tus credenciales de acceso</div>
                  <div style="font-size:12px;color:rgba(255,255,255,0.42);margin-bottom:5px;">Usuario</div>
                  <div style="font-size:16px;font-weight:900;color:#FFFFFF;word-break:break-word;margin-bottom:16px;">${safeEmail}</div>
                  <div style="font-size:12px;color:rgba(255,255,255,0.42);margin-bottom:5px;">Contraseña</div>
                  <div style="font-size:16px;font-weight:900;color:#F59E0B;word-break:break-word;">${safePassword}</div>
                </td>
              </tr>
            </table>
            <div style="font-size:12px;color:rgba(255,255,255,0.35);line-height:1.6;margin-top:14px;">
              Guarda estas credenciales en un lugar seguro. Si cambias tu contraseña en la app, usa la nueva para iniciar sesión.
            </div>
          </td>
        </tr>

        <!-- ── Footer ── -->
        <tr>
          <td style="background:#0C0C16;border-top:1px solid rgba(255,255,255,0.05);padding:28px 40px;text-align:center;">
            <div style="font-size:11px;color:rgba(255,255,255,0.2);line-height:2;">
              PRELO · Universidad Americana (UAM) · Managua, Nicaragua<br>
              Este correo fue generado al crear tu cuenta. No necesitas responderlo.<br>
              © 2026 PRELO. Todos los derechos reservados.
            </div>
          </td>
        </tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

function featureRow(emoji, iconColor, bgColor, title, text) {
  return `
    <table cellpadding="0" cellspacing="0" style="width:100%;margin-bottom:14px;">
      <tr>
        <td style="width:44px;vertical-align:top;padding-right:14px;">
          <div style="width:44px;height:44px;border-radius:14px;background:${bgColor};text-align:center;line-height:44px;font-size:20px;">${emoji}</div>
        </td>
        <td style="vertical-align:middle;">
          <div style="font-size:14px;font-weight:800;color:#FFFFFF;margin-bottom:3px;">${title}</div>
          <div style="font-size:12px;color:rgba(255,255,255,0.45);line-height:1.5;">${text}</div>
        </td>
      </tr>
    </table>`;
}

function escapeHTML(str) {
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function welcomeText({ name, email, password }) {
  return [
    `Bienvenido a PRELO, ${name}.`,
    '',
    'Tu cuenta estudiantil esta activa.',
    '',
    'Credenciales de acceso:',
    `Usuario: ${email}`,
    `Contrasena: ${password}`,
    '',
    'PRELO - Campus UAM sin filas',
  ].join('\n');
}

function encodeHeader(value) {
  return `=?UTF-8?B?${Buffer.from(String(value), 'utf8').toString('base64')}?=`;
}

function sanitizeHeader(value) {
  return String(value).replace(/[\r\n]+/g, ' ').trim();
}

function foldBase64(value) {
  return Buffer.from(String(value), 'utf8')
    .toString('base64')
    .replace(/.{1,76}/g, '$&\r\n')
    .trim();
}

function base64Url(value) {
  return Buffer.from(value, 'utf8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function buildMimeMessage({ from, to, subject, text, html }) {
  const boundary = `prelo_${Date.now()}_${Math.random().toString(16).slice(2)}`;
  const safeFrom = sanitizeHeader(from);
  const safeTo = sanitizeHeader(to);
  const safeSubject = encodeHeader(subject);

  return [
    `From: ${safeFrom}`,
    `To: ${safeTo}`,
    `Subject: ${safeSubject}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    foldBase64(text),
    '',
    `--${boundary}`,
    'Content-Type: text/html; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    foldBase64(html),
    '',
    `--${boundary}--`,
    '',
  ].join('\r\n');
}

async function getGmailAccessToken({ clientId, clientSecret, refreshToken }) {
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.access_token) {
    const reason = data.error_description || data.error || `OAuth HTTP ${response.status}`;
    throw new Error(`OAuth token failed: ${reason}`);
  }
  return data.access_token;
}

async function sendWithGmailAPI({ to, subject, text, html }) {
  const gmail = gmailConfig();
  if (!gmail.clientId || !gmail.clientSecret || !gmail.refreshToken || !gmail.user) {
    return false;
  }

  const accessToken = await getGmailAccessToken(gmail);
  const raw = base64Url(buildMimeMessage({
    from: gmail.from,
    to,
    subject,
    text,
    html,
  }));

  const response = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ raw }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(`Gmail send failed: ${data.error?.message || `HTTP ${response.status}`}`);
  }
  console.log(`[Email] Bienvenida enviada por Gmail API → ${to}`);
  return true;
}

async function sendWelcomeEmail({ name, email, password }) {
  const subject = `¡Bienvenido a PRELO, ${name}!`;
  const text = welcomeText({ name, email, password });
  const html = welcomeHTML({ name, email, password });

  try {
    const sentWithGmail = await sendWithGmailAPI({ to: email, subject, text, html });
    if (sentWithGmail) return;
  } catch (err) {
    console.error('[Email] Gmail API error:', err.message, `(${describeGmailConfig(gmailConfig())})`);
    return;
  }

  const resend = resendConfig();

  if (resend.apiKey) {
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resend.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: resend.from,
          to: email,
          subject,
          text,
          html,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.message || data.error || `Resend HTTP ${response.status}`);
      }
      console.log(`[Email] Bienvenida enviada por Resend → ${email}`);
      return;
    } catch (err) {
      console.error('[Email] Resend error:', err.message);
      return;
    }
  }

  const { user, pass, from } = smtpConfig();
  if (!user || !pass) {
    console.warn('[Email] RESEND_API_KEY no configurado y SMTP_USER/SMTP_PASS no configurados — email omitido');
    return;
  }
  try {
    const transporter = createTransporter();
    await transporter.sendMail({
      from,
      to:   email,
      subject,
      text,
      html,
    });
    console.log(`[Email] Bienvenida enviada → ${email} desde ${user}`);
  } catch (err) {
    console.error('[Email] Error al enviar:', err.code || err.responseCode || '', err.message);
  }
}

module.exports = { sendWelcomeEmail };
