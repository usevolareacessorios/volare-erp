// Campanha "Você é de Bauru?" para leads (não clientes) vindos de uma planilha.
//
// Teste:  npx tsx --env-file=.env.local scripts/campaign-bauru.mts test voce@email.com
// Envio:  npx tsx --env-file=.env.local scripts/campaign-bauru.mts send <leads.csv> <quantidade>
//
// leads.csv: nome;email (já ordenado por prioridade). Cada lead vira um contato
// INATIVO no ERP (fica fora das campanhas normais) para o link de descadastro
// funcionar. Quem já recebeu esta campanha ou pediu descadastro é pulado, então
// dá para rodar de novo no dia seguinte para mandar o restante.
import { readFileSync } from "node:fs"
import { PrismaClient } from "@prisma/client"
import { PrismaPg } from "@prisma/adapter-pg"
import { renderEmail, renderText, personalize } from "../src/lib/email/template.ts"
import { sendEmail, sendBatch, isEmailConfigured, unsubscribeUrl } from "../src/lib/email/resend.ts"

const PHOTOS = Array.from(
  { length: 8 },
  (_, i) => `https://zoxasopzxqsofyqfnqzq.supabase.co/storage/v1/object/public/volare-erp/email/bauru-2026-12/${i + 1}.jpg`
)

const CAMPAIGN = {
  name: "Leads Bauru — Você é de Bauru?",
  subject: "Você é de Bauru? Precisa conhecer a Volare ✨",
  preheader: "A loja de acessórios mais diferentes de Bauru ✨",
  heading: "Oi, {primeiro_nome}! Você é de Bauru?",
  body:
    "Então você precisa conhecer a Volare, a loja de acessórios mais diferentes da cidade!\n\n" +
    "Brincos, colares, anéis e pulseiras escolhidos a dedo, para quem gosta de fugir do óbvio e ter peças que ninguém mais tem.\n\n" +
    "Dá uma olhada em algumas das nossas peças e segue a gente no Instagram 💛",
  ctaText: "Ver a Volare no Instagram",
  ctaUrl: "https://www.instagram.com/_usevolare/",
}
const content = { ...CAMPAIGN, gallery: PHOTOS, layout: "instagram" as const }

if (!isEmailConfigured()) throw new Error("Faltam RESEND_API_KEY e/ou EMAIL_FROM no .env.local")
const [mode, arg1, arg2] = process.argv.slice(2)

if (mode === "one") {
  // Envia a versão real (sem [TESTE]) para um endereço específico
  const name = arg2 || ""
  const r = await sendEmail({
    to: arg1,
    subject: personalize(CAMPAIGN.subject, name),
    html: renderEmail(content, { name }),
    text: renderText(content, { name }),
  })
  console.log("✓ Enviado! id:", r.id)
  process.exit(0)
}

if (mode === "test") {
  const r = await sendEmail({
    to: arg1,
    subject: `[TESTE] ${personalize(CAMPAIGN.subject, "Jamile")}`,
    html: renderEmail(content, { name: "Jamile", unsubscribeUrl: "#" }),
    text: renderText(content, { name: "Jamile" }),
  })
  console.log("✓ Teste enviado! id:", r.id)
  process.exit(0)
}

if (mode !== "send" || !arg1 || !arg2) throw new Error("Uso: send <leads.csv> <quantidade>")
const limit = Number(arg2)
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) })

const leads = readFileSync(arg1, "utf8")
  .split(/\r?\n/)
  .slice(1)
  .filter(Boolean)
  .map((l) => {
    const [name, email] = l.split(";")
    return { name: name.trim(), email: email.trim().toLowerCase() }
  })

let campaign = await prisma.emailCampaign.findFirst({ where: { name: CAMPAIGN.name } })
if (!campaign) {
  campaign = await prisma.emailCampaign.create({
    data: { ...CAMPAIGN, imageUrl: PHOTOS[0], audience: { leads: "Hotmart Bauru/DDD 14" }, status: "SENDING" },
  })
}
const already = new Set(
  (await prisma.emailSend.findMany({ where: { campaignId: campaign.id, status: "sent" }, select: { email: true } })).map(
    (s) => s.email
  )
)

const todo: { id: string; name: string; email: string }[] = []
for (const lead of leads) {
  if (todo.length >= limit) break
  if (already.has(lead.email)) continue
  let c = await prisma.customer.findFirst({ where: { email: { equals: lead.email, mode: "insensitive" } } })
  if (c?.emailOptOut) continue
  if (!c) {
    c = await prisma.customer.create({
      data: {
        name: lead.name,
        email: lead.email,
        active: false,
        notes: "Lead Hotmart (compradora da Bola de Cristal) — Bauru/DDD 14. Importada em 10/12/2026 para campanha de email. Não é cliente.",
      },
    })
  }
  todo.push({ id: c.id, name: lead.name, email: lead.email })
}
console.log(`Enviando para ${todo.length} (já enviados antes: ${already.size})`)

let sent = 0
let failed = 0
for (let i = 0; i < todo.length; i += 100) {
  const chunk = todo.slice(i, i + 100)
  const emails = chunk.map((r) => {
    const unsub = unsubscribeUrl(r.id)
    return {
      to: r.email,
      subject: personalize(CAMPAIGN.subject, r.name),
      html: renderEmail(content, { name: r.name, unsubscribeUrl: unsub }),
      text: renderText(content, { name: r.name, unsubscribeUrl: unsub }),
      unsubscribeUrl: unsub,
    }
  })
  try {
    const ids = await sendBatch(emails)
    await prisma.emailSend.createMany({
      data: chunk.map((r, j) => ({ campaignId: campaign!.id, customerId: r.id, email: r.email, resendId: ids[j] ?? null })),
    })
    sent += chunk.length
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    console.error("✗ Falha no lote:", msg)
    await prisma.emailSend.createMany({
      data: chunk.map((r) => ({ campaignId: campaign!.id, customerId: r.id, email: r.email, status: "failed", error: msg })),
    })
    failed += chunk.length
  }
}

const totalSent = await prisma.emailSend.count({ where: { campaignId: campaign.id, status: "sent" } })
const totalFail = await prisma.emailSend.count({ where: { campaignId: campaign.id, status: "failed" } })
await prisma.emailCampaign.update({
  where: { id: campaign.id },
  data: { status: totalSent > 0 ? "SENT" : "FAILED", sentAt: new Date(), sentCount: totalSent, failCount: totalFail },
})
console.log(`✓ Enviados agora: ${sent} · falhas: ${failed} · total da campanha: ${totalSent}`)
await prisma.$disconnect()
