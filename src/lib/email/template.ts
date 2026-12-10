// Template HTML dos emails da Volare. Tabelas + estilos inline para
// funcionar em Gmail, Outlook e Apple Mail.

export type EmailContent = {
  preheader?: string | null
  heading?: string | null
  body: string
  imageUrl?: string | null
  ctaText?: string | null
  ctaUrl?: string | null
}

const BRAND = {
  wine: "#8c1a3c",
  gold: "#c9a055",
  cream: "#fdf9f0",
  text: "#3a2a2e",
  muted: "#8a7a7e",
}

// Logo hospedado no Supabase Storage (bucket volare-erp, pasta email/).
// Cópia local em public/logo-email.png.
const LOGO_URL =
  process.env.EMAIL_LOGO_URL ||
  "https://zoxasopzxqsofyqfnqzq.supabase.co/storage/v1/object/public/volare-erp/email/logo-volare.png"

function escapeHtml(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
}

/** Substitui {nome} e {primeiro_nome} pelos dados da cliente. */
export function personalize(text: string, name: string | null | undefined) {
  const full = (name ?? "").trim()
  const first = full.split(/\s+/)[0] ?? ""
  return text
    .replace(/\{primeiro_nome\}/gi, first || "cliente")
    .replace(/\{nome\}/gi, full || "cliente")
}

/** Texto simples → parágrafos HTML (linha em branco separa parágrafos). */
function bodyToHtml(body: string) {
  return body
    .trim()
    .split(/\n\s*\n/)
    .map(
      (p) =>
        `<p style="margin:0 0 16px;font-size:16px;line-height:1.6;color:${BRAND.text};">${escapeHtml(p).replace(/\n/g, "<br>")}</p>`
    )
    .join("")
}

export function renderEmail(
  content: EmailContent,
  opts: { name?: string | null; unsubscribeUrl?: string | null } = {}
) {
  const p = (s: string) => personalize(s, opts.name)
  const heading = content.heading ? p(content.heading) : ""
  const preheader = content.preheader ? p(content.preheader) : ""

  const image = content.imageUrl
    ? `<tr><td style="padding:0;"><img src="${escapeHtml(content.imageUrl)}" alt="" width="600" style="display:block;width:100%;max-width:600px;height:auto;border:0;"></td></tr>`
    : ""

  const cta =
    content.ctaText && content.ctaUrl
      ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px auto 8px;"><tr><td style="border-radius:999px;background:${BRAND.wine};">
          <a href="${escapeHtml(content.ctaUrl)}" style="display:inline-block;padding:14px 32px;font-size:14px;letter-spacing:0.08em;text-transform:uppercase;color:#ffffff;text-decoration:none;font-weight:600;">${escapeHtml(p(content.ctaText))}</a>
        </td></tr></table>`
      : ""

  const unsubscribe = opts.unsubscribeUrl
    ? `<p style="margin:12px 0 0;font-size:12px;color:${BRAND.muted};">Não quer mais receber nossos emails? <a href="${escapeHtml(opts.unsubscribeUrl)}" style="color:${BRAND.muted};text-decoration:underline;">Descadastrar</a></p>`
    : ""

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(heading || "Volare")}</title>
</head>
<body style="margin:0;padding:0;background:${BRAND.cream};font-family:Georgia,'Times New Roman',serif;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${BRAND.cream};">
<tr><td align="center" style="padding:32px 12px;">
  <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background:#ffffff;border-radius:12px;overflow:hidden;">
    <tr><td align="center" style="padding:28px 24px 22px;border-bottom:1px solid #f3e6d0;">
      <img src="${LOGO_URL}" alt="Volare Acessórios" width="170" style="display:block;width:170px;max-width:60%;height:auto;border:0;margin:0 auto;font-family:Georgia,serif;font-size:22px;letter-spacing:0.2em;color:#6b6b6b;">
    </td></tr>
    ${image}
    <tr><td style="padding:32px 36px 24px;font-family:Helvetica,Arial,sans-serif;">
      ${heading ? `<h1 style="margin:0 0 20px;font-family:Georgia,'Times New Roman',serif;font-weight:normal;font-size:26px;line-height:1.3;color:${BRAND.wine};text-align:center;">${escapeHtml(heading)}</h1>` : ""}
      ${bodyToHtml(p(content.body))}
      ${cta}
    </td></tr>
    <tr><td align="center" style="padding:20px 24px 28px;border-top:1px solid #f3e6d0;font-family:Helvetica,Arial,sans-serif;">
      <p style="margin:0;font-size:13px;color:${BRAND.muted};">Com carinho, equipe Volare ✨</p>
      <p style="margin:6px 0 0;font-size:12px;"><a href="https://usevolare.com" style="color:${BRAND.gold};text-decoration:none;">usevolare.com</a></p>
      ${unsubscribe}
    </td></tr>
  </table>
</td></tr>
</table>
</body>
</html>`
}

/** Versão texto puro (melhora entregabilidade). */
export function renderText(content: EmailContent, opts: { name?: string | null; unsubscribeUrl?: string | null } = {}) {
  const p = (s: string) => personalize(s, opts.name)
  return [
    content.heading ? p(content.heading) : "",
    p(content.body),
    content.ctaText && content.ctaUrl ? `${p(content.ctaText)}: ${content.ctaUrl}` : "",
    "Com carinho, equipe Volare",
    opts.unsubscribeUrl ? `Descadastrar: ${opts.unsubscribeUrl}` : "",
  ]
    .filter(Boolean)
    .join("\n\n")
}
