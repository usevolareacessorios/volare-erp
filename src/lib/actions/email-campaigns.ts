"use server"

import { z } from "zod"
import { revalidatePath } from "next/cache"
import type { Prisma } from "@prisma/client"
import { prisma } from "@/lib/prisma"
import { renderEmail, renderText, personalize } from "@/lib/email/template"
import { isEmailConfigured, sendBatch, sendEmail, unsubscribeUrl } from "@/lib/email/resend"

// ── Validação ────────────────────────────────

const audienceSchema = z.object({
  vipOnly: z.boolean().optional(),
  birthdayMonth: z.number().int().min(1).max(12).nullable().optional(),
  city: z.string().trim().optional(),
  boughtWithinDays: z.number().int().positive().nullable().optional(),
  notBoughtForDays: z.number().int().positive().nullable().optional(),
})
export type Audience = z.infer<typeof audienceSchema>

const optionalUrl = z
  .string()
  .trim()
  .optional()
  .transform((v) => v || null)
  .refine((v) => !v || /^https?:\/\//i.test(v), "Use um link começando com https://")

const campaignSchema = z.object({
  name: z.string().trim().min(1, "Dê um nome para a campanha"),
  subject: z.string().trim().min(1, "Escreva o assunto"),
  preheader: z.string().trim().optional().transform((v) => v || null),
  heading: z.string().trim().optional().transform((v) => v || null),
  body: z.string().trim().min(1, "Escreva o texto do email"),
  imageUrl: optionalUrl,
  ctaText: z.string().trim().optional().transform((v) => v || null),
  ctaUrl: optionalUrl,
  audience: audienceSchema.default({}),
})
export type CampaignInput = z.input<typeof campaignSchema>

// ── Público ──────────────────────────────────

const DAY = 24 * 60 * 60 * 1000

async function findRecipients(audience: Audience) {
  const where: Prisma.CustomerWhereInput = {
    active: true,
    emailOptOut: false,
    email: { not: null, contains: "@" },
  }
  if (audience.vipOnly) where.isVip = true
  if (audience.city) where.city = { equals: audience.city, mode: "insensitive" }
  const purchase: Prisma.DateTimeNullableFilter = {}
  if (audience.boughtWithinDays) purchase.gte = new Date(Date.now() - audience.boughtWithinDays * DAY)
  if (audience.notBoughtForDays) purchase.lt = new Date(Date.now() - audience.notBoughtForDays * DAY)
  if (purchase.gte || purchase.lt) where.lastPurchaseAt = purchase

  let customers = await prisma.customer.findMany({
    where,
    select: { id: true, name: true, email: true, birthDate: true },
    orderBy: { name: "asc" },
  })

  if (audience.birthdayMonth) {
    customers = customers.filter(
      (c) => c.birthDate && c.birthDate.getUTCMonth() + 1 === audience.birthdayMonth
    )
  }

  // Remove emails repetidos (ex.: duas fichas com o mesmo email)
  const seen = new Set<string>()
  return customers
    .map((c) => ({ ...c, email: c.email!.trim().toLowerCase() }))
    .filter((c) => (seen.has(c.email) ? false : (seen.add(c.email), true)))
}

export async function countAudience(audience: Audience) {
  const parsed = audienceSchema.safeParse(audience)
  if (!parsed.success) return { count: 0, sample: [] as string[] }
  const list = await findRecipients(parsed.data)
  return { count: list.length, sample: list.slice(0, 5).map((c) => c.name) }
}

export async function getAudienceOptions() {
  const cities = await prisma.customer.findMany({
    where: { active: true, city: { not: null } },
    select: { city: true },
    distinct: ["city"],
    orderBy: { city: "asc" },
  })
  return { cities: cities.map((c) => c.city!).filter((c) => c.trim()) }
}

// ── CRUD ─────────────────────────────────────

export async function getCampaigns() {
  return prisma.emailCampaign.findMany({ orderBy: { updatedAt: "desc" } })
}

export async function getCampaign(id: string) {
  return prisma.emailCampaign.findUnique({ where: { id } })
}

export async function getEmailStats() {
  const [withEmail, optedOut, sentTotal] = await Promise.all([
    prisma.customer.count({ where: { active: true, emailOptOut: false, email: { contains: "@" } } }),
    prisma.customer.count({ where: { emailOptOut: true } }),
    prisma.emailSend.count({ where: { status: "sent" } }),
  ])
  return { withEmail, optedOut, sentTotal, configured: isEmailConfigured() }
}

export async function saveCampaign(id: string | null, data: CampaignInput) {
  const parsed = campaignSchema.safeParse(data)
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Verifique os campos" }
  }
  if (id) {
    const existing = await prisma.emailCampaign.findUnique({ where: { id }, select: { status: true } })
    if (!existing) return { error: "Campanha não encontrada" }
    if (existing.status === "SENT" || existing.status === "SENDING") return { error: "Campanhas já enviadas não podem ser editadas" }
  }
  const { audience, ...rest } = parsed.data
  const payload = { ...rest, audience: audience as Prisma.InputJsonValue }
  const campaign = id
    ? await prisma.emailCampaign.update({ where: { id }, data: payload })
    : await prisma.emailCampaign.create({ data: payload })
  revalidatePath("/emails")
  return { data: { id: campaign.id } }
}

export async function duplicateCampaign(id: string) {
  const c = await prisma.emailCampaign.findUnique({ where: { id } })
  if (!c) return { error: "Campanha não encontrada" }
  const copy = await prisma.emailCampaign.create({
    data: {
      name: `${c.name} (cópia)`,
      subject: c.subject,
      preheader: c.preheader,
      heading: c.heading,
      body: c.body,
      imageUrl: c.imageUrl,
      ctaText: c.ctaText,
      ctaUrl: c.ctaUrl,
      audience: c.audience as Prisma.InputJsonValue,
    },
  })
  revalidatePath("/emails")
  return { data: { id: copy.id } }
}

export async function deleteCampaign(id: string) {
  const c = await prisma.emailCampaign.findUnique({ where: { id }, select: { status: true } })
  if (!c || c.status === "SENT" || c.status === "SENDING") return { error: "Só é possível excluir rascunhos" }
  await prisma.emailCampaign.delete({ where: { id } })
  revalidatePath("/emails")
  return { data: true }
}

// ── Prévia e envio ───────────────────────────

export async function previewCampaignHtml(data: CampaignInput) {
  const parsed = campaignSchema.safeParse({ ...data, name: data.name || "x", subject: data.subject || "x", body: data.body || " " })
  if (!parsed.success) return ""
  return renderEmail(parsed.data, { name: "Maria Silva", unsubscribeUrl: "#" })
}

export async function sendTestEmail(data: CampaignInput, to: string) {
  if (!isEmailConfigured()) return { error: "Resend ainda não configurado (faltam RESEND_API_KEY e EMAIL_FROM)" }
  if (!z.string().email().safeParse(to.trim()).success) return { error: "Email de teste inválido" }
  const parsed = campaignSchema.safeParse({ ...data, name: data.name || "Teste" })
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Verifique os campos" }
  try {
    await sendEmail({
      to: to.trim(),
      subject: `[TESTE] ${personalize(parsed.data.subject, "Maria Silva")}`,
      html: renderEmail(parsed.data, { name: "Maria Silva", unsubscribeUrl: "#" }),
      text: renderText(parsed.data, { name: "Maria Silva" }),
    })
    return { data: true }
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Falha ao enviar" }
  }
}

export async function sendCampaign(id: string) {
  if (!isEmailConfigured()) return { error: "Resend ainda não configurado (faltam RESEND_API_KEY e EMAIL_FROM)" }

  // Trava contra clique duplo: só passa de DRAFT para SENDING uma vez
  const lock = await prisma.emailCampaign.updateMany({
    where: { id, status: { in: ["DRAFT", "FAILED"] } },
    data: { status: "SENDING" },
  })
  if (lock.count === 0) return { error: "Esta campanha já foi enviada ou está sendo enviada" }

  const campaign = (await prisma.emailCampaign.findUnique({ where: { id } }))!
  const audience = audienceSchema.parse(campaign.audience ?? {})
  const recipients = await findRecipients(audience)

  if (recipients.length === 0) {
    await prisma.emailCampaign.update({ where: { id }, data: { status: "DRAFT" } })
    return { error: "Nenhuma cliente com email nesse público" }
  }

  let sent = 0
  let failed = 0
  let lastError = ""

  for (let i = 0; i < recipients.length; i += 100) {
    const chunk = recipients.slice(i, i + 100)
    const emails = chunk.map((r) => {
      const unsub = unsubscribeUrl(r.id)
      return {
        to: r.email,
        subject: personalize(campaign.subject, r.name),
        html: renderEmail(campaign, { name: r.name, unsubscribeUrl: unsub }),
        text: renderText(campaign, { name: r.name, unsubscribeUrl: unsub }),
        unsubscribeUrl: unsub,
      }
    })
    try {
      const ids = await sendBatch(emails)
      await prisma.emailSend.createMany({
        data: chunk.map((r, j) => ({ campaignId: id, customerId: r.id, email: r.email, resendId: ids[j] ?? null })),
      })
      sent += chunk.length
    } catch (e) {
      lastError = e instanceof Error ? e.message : "Falha no envio"
      await prisma.emailSend.createMany({
        data: chunk.map((r) => ({ campaignId: id, customerId: r.id, email: r.email, status: "failed", error: lastError })),
      })
      failed += chunk.length
    }
  }

  await prisma.emailCampaign.update({
    where: { id },
    data: {
      status: sent > 0 ? "SENT" : "FAILED",
      sentAt: new Date(),
      sentCount: sent,
      failCount: failed,
    },
  })
  revalidatePath("/emails")
  revalidatePath(`/emails/${id}`)

  if (sent === 0) return { error: lastError || "Nenhum email foi enviado" }
  return { data: { sent, failed, lastError } }
}

export async function getCampaignSends(id: string) {
  return prisma.emailSend.findMany({
    where: { campaignId: id },
    select: { id: true, email: true, status: true, error: true, createdAt: true, customer: { select: { id: true, name: true } } },
    orderBy: { createdAt: "asc" },
    take: 500,
  })
}
