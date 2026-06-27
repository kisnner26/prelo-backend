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
<body style="margin:0;padding:0;background:#EAF4F7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;color:#102A34;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#EAF4F7;padding:28px 14px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#FFFFFF;border-radius:28px;overflow:hidden;border:1px solid #D8E9EE;box-shadow:0 18px 48px rgba(38,94,115,0.18);">

        <!-- ── Header ── -->
        <tr>
          <td style="background:#265E73;padding:38px 34px 34px;text-align:left;">
            <table width="100%" cellpadding="0" cellspacing="0">
              <tr>
                <td style="vertical-align:middle;width:68px;">
                  <div style="background:#4A9AB5;border-radius:20px;width:58px;height:58px;text-align:center;line-height:58px;color:#FFFFFF;font-size:34px;font-weight:900;box-shadow:inset 0 0 0 1px rgba(255,255,255,0.28);">P</div>
                </td>
                <td style="vertical-align:middle;">
                  <div style="font-size:34px;font-weight:950;color:#FFFFFF;letter-spacing:-1px;line-height:1;">PRELO</div>
                  <div style="font-size:11px;color:#B9E5EF;letter-spacing:2.4px;text-transform:uppercase;margin-top:8px;font-weight:800;">Campus UAM · pedidos sin fila</div>
                </td>
              </tr>
            </table>
          </td>
        </tr>

        <!-- ── Hero message ── -->
        <tr>
          <td style="padding:42px 38px 22px;text-align:left;">
            <div style="display:inline-block;background:#E6F5F8;color:#357991;border:1px solid #C9E7EF;border-radius:999px;padding:8px 12px;font-size:11px;font-weight:900;letter-spacing:1.5px;text-transform:uppercase;margin-bottom:18px;">Cuenta activada</div>
            <div style="font-size:31px;font-weight:950;color:#102A34;line-height:1.15;margin-bottom:12px;letter-spacing:-0.8px;">
              ¡Bienvenido,&nbsp;${safeName}!
            </div>
            <div style="font-size:15px;color:#5C6B73;line-height:1.75;">
              Tu cuenta estudiantil está activa. Ya puedes explorar los comercios del campus&nbsp;UAM y hacer pedidos sin esperar en fila.
            </div>
          </td>
        </tr>

        <!-- ── Divider ── -->
        <tr>
          <td style="padding:0 38px;">
            <div style="height:1px;background:#DCECEF;"></div>
          </td>
        </tr>

        <!-- ── Features ── -->
        <tr>
          <td style="padding:30px 38px 6px;">
            <div style="font-size:11px;font-weight:900;color:#7E939B;letter-spacing:2.4px;text-transform:uppercase;margin-bottom:18px;">Tu campus en PRELO</div>

            ${featureRow('01', 'Pedidos express', 'Ordena desde la app y recoge cuando esté listo. Sin cola, sin esperas.')}
            ${featureRow('02', 'Comercios del campus', 'Subway, Starbucks, Green Bowl, Pizza Studio, Tacos El Inge y The Campus Grill.')}
            ${featureRow('03', 'Cupones y beneficios', 'Accede a promociones semanales directamente desde la sección de cupones.')}
            ${featureRow('04', 'PRELO Plus', 'Cola prioritaria, soporte express y acceso anticipado al menú cuando actives tu membresía.')}
          </td>
        </tr>

        <!-- ── Divider ── -->
        <tr>
          <td style="padding:26px 38px 0;">
            <div style="height:1px;background:#DCECEF;"></div>
          </td>
        </tr>

        <!-- ── Credentials ── -->
        <tr>
          <td style="padding:26px 38px 10px;text-align:center;">
            <table width="100%" cellpadding="0" cellspacing="0" style="background:#F3FAFC;border:1px solid #BFE2EA;border-radius:22px;padding:0;overflow:hidden;">
              <tr>
                <td style="background:#357991;padding:15px 22px;text-align:left;">
                  <div style="font-size:12px;font-weight:950;color:#FFFFFF;letter-spacing:2px;text-transform:uppercase;">Credenciales de acceso</div>
                </td>
              </tr>
              <tr>
                <td style="padding:22px;text-align:left;">
                  <table width="100%" cellpadding="0" cellspacing="0">
                    <tr>
                      <td style="padding:0 0 16px;">
                        <div style="font-size:12px;color:#6F838B;font-weight:700;margin-bottom:6px;">Usuario</div>
                        <div style="font-size:18px;font-weight:950;color:#265E73;word-break:break-word;line-height:1.35;">${safeEmail}</div>
                      </td>
                    </tr>
                    <tr>
                      <td style="height:1px;background:#D8E9EE;"></td>
                    </tr>
                    <tr>
                      <td style="padding:16px 0 0;">
                        <div style="font-size:12px;color:#6F838B;font-weight:700;margin-bottom:6px;">Contraseña temporal</div>
                        <div style="display:inline-block;background:#FFFFFF;border:1px solid #BFE2EA;border-radius:14px;padding:11px 14px;font-size:20px;font-weight:950;color:#102A34;letter-spacing:0.8px;word-break:break-word;">${safePassword}</div>
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>
            </table>
            <div style="font-size:12px;color:#7B8E95;line-height:1.7;margin-top:16px;">
              Guarda estas credenciales en un lugar seguro. Si cambias tu contraseña en la app, usa la nueva para iniciar sesión.
            </div>
          </td>
        </tr>

        <!-- ── Footer ── -->
        <tr>
          <td style="background:#F7FBFC;border-top:1px solid #DCECEF;padding:26px 38px;text-align:center;">
            <div style="font-size:11px;color:#8AA0A8;line-height:2;">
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

function featureRow(number, title, text) {
  return `
    <table cellpadding="0" cellspacing="0" style="width:100%;margin-bottom:12px;background:#FFFFFF;border:1px solid #E0EEF2;border-radius:18px;">
      <tr>
        <td style="width:52px;vertical-align:middle;padding:14px 0 14px 14px;">
          <div style="width:42px;height:42px;border-radius:14px;background:#E6F5F8;color:#357991;text-align:center;line-height:42px;font-size:13px;font-weight:950;letter-spacing:0.4px;border:1px solid #C9E7EF;">${number}</div>
        </td>
        <td style="vertical-align:middle;padding:14px 16px 14px 10px;">
          <div style="font-size:15px;font-weight:950;color:#102A34;margin-bottom:4px;line-height:1.25;">${title}</div>
          <div style="font-size:12px;color:#6A7C84;line-height:1.55;">${text}</div>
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
