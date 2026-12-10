// Envia um email de teste com o template da Volare.
// Uso: npx tsx --env-file=.env.local scripts/send-test-email.mts destino@email.com
import { renderEmail, renderText } from "../src/lib/email/template.ts"
import { sendEmail, isEmailConfigured } from "../src/lib/email/resend.ts"

const to = process.argv[2]
if (!to) throw new Error("Informe o email de destino")
if (!isEmailConfigured()) throw new Error("Faltam RESEND_API_KEY e/ou EMAIL_FROM no .env.local")

const content = {
  preheader: "Peças novas com 10% off só esta semana",
  heading: "Oi, {primeiro_nome}! ✨",
  body: "Este é um email de teste do novo disparador da Volare.\n\nChegou a nova coleção, com brincos, colares e anéis banhados a ouro 18k, e separamos 10% de desconto até domingo.",
  ctaText: "Ver coleção",
  ctaUrl: "https://usevolare.com",
}

const r = await sendEmail({
  to,
  subject: "[TESTE 3] Volare: responda este email ✨",
  html: renderEmail(content, { name: "Jamile", unsubscribeUrl: "#" }),
  text: renderText(content, { name: "Jamile" }),
})
console.log("✓ Enviado! id:", r.id)
