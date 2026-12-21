// Template HTML dos emails da Volare. Tabelas + estilos inline para
// funcionar em Gmail, Outlook e Apple Mail.

export type EmailContent = {
  preheader?: string | null
  heading?: string | null
  body: string
  imageUrl?: string | null
  ctaText?: string | null
  ctaUrl?: string | null
  /** Fotos em grade de 2 colunas (links públicos, idealmente quadradas). */
  gallery?: string[] | null
  /** "instagram" = visual de perfil do Instagram (avatar, bio, Seguir, grade 3x3). */
  layout?: "default" | "instagram" | null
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

const INSTAGRAM_URL = "https://www.instagram.com/_usevolare/"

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
  if (content.layout === "instagram") return renderInstagramEmail(content, opts)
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

  const photos = (content.gallery ?? []).filter(Boolean)
  const galleryHtml = photos.length
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 20px;">${Array.from(
        { length: Math.ceil(photos.length / 2) },
        (_, r) =>
          `<tr>${[0, 1]
            .map((c) => {
              const src = photos[r * 2 + c]
              const img = src
                ? `<a href="${escapeHtml(content.ctaUrl || "https://usevolare.com")}"><img src="${escapeHtml(src)}" alt="Peça Volare" width="256" style="display:block;width:100%;max-width:256px;height:auto;border:0;border-radius:8px;"></a>`
                : ""
              return `<td width="50%" valign="top" style="padding:4px;">${img}</td>`
            })
            .join("")}</tr>`
      ).join("")}</table>`
    : ""

  // Se o botão principal já leva ao Instagram, o rodapé não repete links
  const ctaIsInstagram = /instagram\.com/i.test(content.ctaUrl ?? "")
  const footerLinks = ctaIsInstagram
    ? ""
    : `<p style="margin:14px 0 0;"><a href="${INSTAGRAM_URL}" style="display:inline-block;padding:9px 20px;border:1px solid ${BRAND.wine};border-radius:999px;font-size:13px;color:${BRAND.wine};text-decoration:none;font-weight:600;">Siga no Instagram @_usevolare</a></p>
      <p style="margin:10px 0 0;font-size:12px;"><a href="https://usevolare.com" style="color:${BRAND.gold};text-decoration:none;">usevolare.com</a></p>`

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
      ${galleryHtml}
      ${cta}
    </td></tr>
    <tr><td align="center" style="padding:20px 24px 28px;border-top:1px solid #f3e6d0;font-family:Helvetica,Arial,sans-serif;">
      <p style="margin:0;font-size:13px;color:${BRAND.muted};">Com carinho, equipe Volare ✨</p>
      ${footerLinks}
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
    `Instagram: @_usevolare (${INSTAGRAM_URL})`,
    opts.unsubscribeUrl ? `Descadastrar: ${opts.unsubscribeUrl}` : "",
  ]
    .filter(Boolean)
    .join("\n\n")
}

// ── Layout "perfil do Instagram" ─────────────

const AVATAR_URL =
  "https://zoxasopzxqsofyqfnqzq.supabase.co/storage/v1/object/public/volare-erp/email/avatar-volare.png"
const IG = { text: "#262626", muted: "#737373", border: "#dbdbdb", blue: "#0095f6", chip: "#efefef" }
const SANS = "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif"

function renderInstagramEmail(
  content: EmailContent,
  opts: { name?: string | null; unsubscribeUrl?: string | null } = {}
) {
  const p = (s: string) => personalize(s, opts.name)
  const heading = content.heading ? p(content.heading) : ""
  const preheader = content.preheader ? p(content.preheader) : ""
  const link = escapeHtml(content.ctaUrl || INSTAGRAM_URL)
  const dm = "https://ig.me/m/_usevolare"
  const photos = (content.gallery ?? []).filter(Boolean).slice(0, 9)

  const paragraphs = p(content.body)
    .trim()
    .split(/\n\s*\n/)
    .map((t) => `<p style="margin:0 0 10px;font-size:15px;line-height:1.5;color:${IG.text};">${escapeHtml(t).replace(/\n/g, "<br>")}</p>`)
    .join("")

  // Grade 3 colunas; se sobrar espaço, último quadrado vira "Ver mais"
  const tiles: string[] = photos.map(
    (src) =>
      `<a href="${link}"><img src="${escapeHtml(src)}" alt="Peça Volare" width="198" style="display:block;width:100%;height:auto;border:0;"></a>`
  )
  while (tiles.length % 3 !== 0) {
    tiles.push(
      `<a href="${link}" style="display:block;text-decoration:none;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td height="198" align="center" valign="middle" style="height:198px;background:${BRAND.wine};font-family:${SANS};font-size:14px;font-weight:600;color:#ffffff;line-height:1.4;">Ver mais<br>no Instagram&nbsp;&rarr;</td></tr></table></a>`
    )
  }
  const grid = tiles.length
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${Array.from(
        { length: tiles.length / 3 },
        (_, r) =>
          `<tr>${[0, 1, 2]
            .map((c) => `<td width="33.33%" valign="top" style="padding:${r === 0 ? 0 : 3}px ${c === 2 ? 0 : 3}px 0 0;">${tiles[r * 3 + c]}</td>`)
            .join("")}</tr>`
      ).join("")}</table>`
    : ""

  const unsubscribe = opts.unsubscribeUrl
    ? `<p style="margin:10px 0 0;font-size:12px;color:${IG.muted};">Não quer mais receber nossos emails? <a href="${escapeHtml(opts.unsubscribeUrl)}" style="color:${IG.muted};text-decoration:underline;">Descadastrar</a></p>`
    : ""

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(heading || "Volare")}</title></head>
<body style="margin:0;padding:0;background:#fafafa;font-family:${SANS};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#fafafa;">
<tr><td align="center" style="padding:24px 8px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background:#ffffff;border:1px solid ${IG.border};border-radius:12px;overflow:hidden;">

  <tr><td style="padding:14px 18px;border-bottom:1px solid ${IG.border};font-family:${SANS};">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
      <td style="font-size:18px;font-weight:700;color:${IG.text};">_usevolare</td>
      <td align="right" style="font-size:13px;font-weight:600;"><a href="${link}" style="color:${IG.blue};text-decoration:none;">Abrir no Instagram</a></td>
    </tr></table>
  </td></tr>

  <tr><td style="padding:20px 18px 6px;font-family:${SANS};">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
      <td width="96" valign="top">
        <a href="${link}" style="text-decoration:none;"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td style="padding:3px;border-radius:50%;background:#d62976;background-image:linear-gradient(45deg,#feda75,#fa7e1e,#d62976,#962fbf,#4f5bd5);">
          <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td style="padding:3px;border-radius:50%;background:#ffffff;">
            <img src="${AVATAR_URL}" alt="Volare" width="78" height="78" style="display:block;width:78px;height:78px;border-radius:50%;border:1px solid ${IG.border};">
          </td></tr></table>
        </td></tr></table></a>
      </td>
      <td valign="middle" style="padding-left:16px;">
        <div style="font-size:16px;font-weight:600;color:${IG.text};">Volare Acessórios</div>
        <div style="font-size:13px;color:${IG.muted};margin-top:2px;">Loja de acessórios</div>
        <div style="font-size:14px;color:${IG.text};margin-top:6px;line-height:1.45;">Acessórios diferentes para quem foge do óbvio ✨<br>📍 Bauru · SP</div>
      </td>
    </tr></table>
  </td></tr>

  <tr><td style="padding:12px 18px 4px;font-family:${SANS};">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
      <td width="50%" style="padding-right:4px;"><a href="${link}" style="display:block;background:${IG.blue};color:#ffffff;text-align:center;border-radius:8px;padding:9px 0;font-size:14px;font-weight:600;text-decoration:none;">Seguir</a></td>
      <td width="50%" style="padding-left:4px;"><a href="${dm}" style="display:block;background:${IG.chip};color:${IG.text};text-align:center;border-radius:8px;padding:9px 0;font-size:14px;font-weight:600;text-decoration:none;">Enviar mensagem</a></td>
    </tr></table>
  </td></tr>

  <tr><td style="padding:16px 18px 8px;font-family:${SANS};">
    ${heading ? `<div style="font-size:17px;font-weight:700;color:${IG.text};margin:0 0 8px;">${escapeHtml(heading)}</div>` : ""}
    ${paragraphs}
  </td></tr>

  <tr><td style="border-top:1px solid ${IG.border};padding:10px 0 8px;font-family:${SANS};text-align:center;font-size:12px;font-weight:600;letter-spacing:0.08em;color:${IG.text};">▦&nbsp; PUBLICAÇÕES</td></tr>
  <tr><td style="padding:0;">${grid}</td></tr>

  ${
    content.ctaText
      ? `<tr><td style="padding:20px 18px 6px;font-family:${SANS};"><a href="${link}" style="display:block;background:${IG.blue};color:#ffffff;text-align:center;border-radius:8px;padding:12px 0;font-size:15px;font-weight:600;text-decoration:none;">${escapeHtml(p(content.ctaText))}</a></td></tr>`
      : ""
  }

  <tr><td align="center" style="padding:14px 18px 22px;font-family:${SANS};">
    <p style="margin:0;font-size:13px;color:${IG.muted};">Com carinho, equipe Volare ✨</p>
    ${unsubscribe}
  </td></tr>
</table>
</td></tr>
</table>
</body>
</html>`
}
