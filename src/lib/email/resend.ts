import { createHmac, timingSafeEqual } from "node:crypto"

// Integração com a API do Resend (https://resend.com/docs/api-reference).
// Variáveis de ambiente:
//   RESEND_API_KEY            chave da API (re_...)
//   EMAIL_FROM                remetente, ex.: "Volare <contato@usevolare.com>"
//   EMAIL_REPLY_TO            (opcional) para onde vão as respostas
//   APP_URL                   URL do ERP, ex.: https://erp.usevolare.com
//   EMAIL_UNSUBSCRIBE_SECRET  segredo para assinar links de descadastro

export type OutgoingEmail = {
  to: string
  subject: string
  html: string
  text: string
  unsubscribeUrl?: string | null
}

export function emailConfig() {
  return {
    apiKey: process.env.RESEND_API_KEY ?? "",
    from: process.env.EMAIL_FROM ?? "",
    replyTo: process.env.EMAIL_REPLY_TO || undefined,
    appUrl: (process.env.APP_URL ?? "https://erp.usevolare.com").replace(/\/$/, ""),
  }
}

export function isEmailConfigured() {
  const c = emailConfig()
  return Boolean(c.apiKey && c.from)
}

function toPayload(e: OutgoingEmail) {
  const c = emailConfig()
  return {
    from: c.from,
    to: [e.to],
    subject: e.subject,
    html: e.html,
    text: e.text,
    ...(c.replyTo ? { reply_to: c.replyTo } : {}),
    ...(e.unsubscribeUrl
      ? {
          headers: {
            "List-Unsubscribe": `<${e.unsubscribeUrl}>`,
            "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
          },
        }
      : {}),
  }
}

async function resendFetch(path: string, body: unknown) {
  const res = await fetch(`https://api.resend.com${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${emailConfig().apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) {
    const msg = (json as { message?: string }).message ?? `Erro ${res.status} no Resend`
    throw new Error(msg)
  }
  return json
}

export async function sendEmail(e: OutgoingEmail): Promise<{ id: string }> {
  return (await resendFetch("/emails", toPayload(e))) as { id: string }
}

/** Envia até 100 emails de uma vez. Retorna os ids na mesma ordem. */
export async function sendBatch(emails: OutgoingEmail[]): Promise<string[]> {
  const json = (await resendFetch("/emails/batch", emails.map(toPayload))) as {
    data?: { id: string }[]
  }
  return (json.data ?? []).map((d) => d.id)
}

// ── Descadastro ──────────────────────────────

function secret() {
  return process.env.EMAIL_UNSUBSCRIBE_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || "volare"
}

function sign(customerId: string) {
  return createHmac("sha256", secret()).update(customerId).digest("base64url").slice(0, 32)
}

export function unsubscribeUrl(customerId: string) {
  return `${emailConfig().appUrl}/descadastrar?c=${encodeURIComponent(customerId)}&t=${sign(customerId)}`
}

export function verifyUnsubscribe(customerId: string, token: string) {
  const expected = Buffer.from(sign(customerId))
  const given = Buffer.from(token)
  return expected.length === given.length && timingSafeEqual(expected, given)
}
