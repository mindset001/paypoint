// The HTML for a campaign email: a table layout with inline styles, which is
// what email apps handle reliably. All text is escaped; only https links and
// images from our own site are allowed.
const SITE = 'https://www.paycen.ng';

const escapeHtml = (text) => String(text)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const fail = (message) => Object.assign(new Error(message), { statusCode: 400 });

const clean = (payload = {}) => {
  const text = (v, max) => String(v ?? '').trim().slice(0, max);
  const subject = text(payload.subject, 120);
  const heading = text(payload.heading, 120);
  const paragraphs = String(payload.message ?? '').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean).slice(0, 8)
    .map((p) => p.slice(0, 1200));
  if (!subject || !heading || paragraphs.length === 0) throw fail('Add a subject, a heading and a message');

  const buttonText = text(payload.buttonText, 40);
  const buttonUrl = text(payload.buttonUrl, 300);
  if ((buttonText && !buttonUrl) || (!buttonText && buttonUrl)) throw fail('A button needs both its text and its link');
  if (buttonUrl && !/^https:\/\/[^\s]+$/.test(buttonUrl)) throw fail('The button link must start with https://');

  const imagePath = text(payload.imagePath, 100);
  if (imagePath && !/^\/email\/[a-z0-9-]+\.png$/.test(imagePath)) throw fail('Choose one of the email pictures');

  return { subject, heading, paragraphs, buttonText, buttonUrl, imageUrl: imagePath ? `${SITE}${imagePath}` : '' };
};

const personalise = (text, firstName) => text.replace(/\{firstName\}/g, firstName || 'there');

const render = (payload, { firstName } = {}) => {
  const c = clean(payload);
  const heading = personalise(c.heading, firstName);
  const paragraphs = c.paragraphs.map((p) => personalise(p, firstName));

  const html = `<!doctype html>
<html><body style="margin:0;padding:0;background:#f1f5f9;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f1f5f9;padding:24px 12px;">
<tr><td align="center">
<table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:20px;overflow:hidden;font-family:Arial,Helvetica,sans-serif;">
${c.imageUrl ? `<tr><td><img src="${escapeHtml(c.imageUrl)}" width="600" alt="${escapeHtml(c.subject)}" style="display:block;width:100%;height:auto;border:0;"></td></tr>` : ''}
<tr><td style="padding:32px 32px 8px;">
<h1 style="margin:0 0 16px;font-size:26px;line-height:1.25;color:#0f172a;">${escapeHtml(heading)}</h1>
${paragraphs.map((p) => `<p style="margin:0 0 16px;font-size:16px;line-height:1.6;color:#334155;">${escapeHtml(p).replace(/\n/g, '<br>')}</p>`).join('\n')}
</td></tr>
${c.buttonText ? `<tr><td align="left" style="padding:8px 32px 24px;">
<a href="${escapeHtml(c.buttonUrl)}" style="display:inline-block;background:#4f46e5;color:#ffffff;text-decoration:none;font-weight:bold;font-size:16px;padding:14px 28px;border-radius:14px;">${escapeHtml(c.buttonText)}</a>
</td></tr>` : ''}
<tr><td style="padding:16px 32px 32px;border-top:1px solid #e2e8f0;font-size:12px;line-height:1.6;color:#94a3b8;">
You're receiving this because you have a Paycen account. Questions? Write to support@paycen.ng.<br>
Don't want occasional updates like this? Reply with "unsubscribe" and we'll stop.
</td></tr>
</table>
</td></tr></table>
</body></html>`;

  const text = [heading, '', ...paragraphs.flatMap((p) => [p, '']), c.buttonText ? `${c.buttonText}: ${c.buttonUrl}` : '', '',
    "You're receiving this because you have a Paycen account. Reply with \"unsubscribe\" to stop updates like this."]
    .filter((line, i, all) => !(line === '' && all[i - 1] === '')).join('\n');

  return { subject: personalise(c.subject, firstName), html, text };
};

module.exports = { render, clean, escapeHtml };
