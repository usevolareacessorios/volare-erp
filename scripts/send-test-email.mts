// Envia um email de teste com o template da Volare.
// Uso: npx tsx --env-file=.env.local scripts/send-test-email.mts destino@email.com
import { renderEmail, renderText, personalize } from "../src/lib/email/template.ts"
import { sendEmail, isEmailConfigured } from "../src/lib/email/resend.ts"

const to = process.argv[2]
if (!to) throw new Error("Informe o email de destino")
if (!isEmailConfigured()) throw new Error("Faltam RESEND_API_KEY e/ou EMAIL_FROM no .env.local")

const content = {
  preheader: "A loja de acessórios mais diferentes de Bauru ✨",
  heading: "Oi, {primeiro_nome}! Você é de Bauru?",
  body:
    "Então você precisa conhecer a Volare, a loja de acessórios mais diferentes da cidade!\n\n" +
    "Brincos, colares, anéis e pulseiras escolhidos a dedo, para quem gosta de fugir do óbvio e ter peças que ninguém mais tem.\n\n" +
    "Vem conhecer a nossa coleção 💛",
  ctaText: "Conhecer a Volare",
  ctaUrl: "https://usevolare.com",
}
const subject = "Você é de Bauru? Precisa conhecer a Volare ✨"

const r = await sendEmail({
  to,
  subject: `[TESTE] ${personalize(subject, "Jamile")}`,
  html: renderEmail(content, { name: "Jamile", unsubscribeUrl: "#" }),
  text: renderText(content, { name: "Jamile" }),
})
console.log("✓ Enviado! id:", r.id)
