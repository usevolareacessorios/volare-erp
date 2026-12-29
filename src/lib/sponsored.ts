import type { Prisma } from "@prisma/client"

/** Mesma categoria usada nas despesas do Financeiro, para o valor não ser lançado duas vezes. */
export const SPONSORED_CATEGORY = "Marketing / Tráfego pago"

const MAX_AMOUNT = 99_999_999.99

const sponsoredWhere = {
  type: "EXPENSE",
  referenceType: "MANUAL",
  status: { not: "CANCELLED" },
  category: { name: SPONSORED_CATEGORY, type: "EXPENSE" },
} satisfies Prisma.FinancialEntryWhereInput

/** "2026-12" válido, ou null. */
export function parseMonth(value: string) {
  const match = /^(20\d{2})-(0[1-9]|1[0-2])$/.exec(value)
  return match ? { year: Number(match[1]), month: Number(match[2]) } : null
}

/** Um item por mês, do mais recente para o mais antigo. */
export async function listSponsored(db: Prisma.TransactionClient) {
  const entries = await db.financialEntry.findMany({
    where: sponsoredWhere,
    select: { amount: true, dueDate: true },
    orderBy: { dueDate: "desc" },
  })
  const months = new Map<string, number>()
  for (const e of entries) {
    const month = e.dueDate.toISOString().slice(0, 7)
    months.set(month, (months.get(month) ?? 0) + Number(e.amount))
  }
  return [...months].map(([month, amount]) => ({ month, amount: Math.round(amount * 100) / 100 }))
}

/** Define o total investido no mês. Valor zero apaga o registro do mês. */
export async function setSponsored(db: Prisma.TransactionClient, value: string, amount: number) {
  const parsed = parseMonth(value)
  if (!parsed) return { error: "Escolha um mês válido." }
  if (!Number.isFinite(amount) || amount < 0 || amount > MAX_AMOUNT) return { error: "Digite um valor válido." }

  const { year, month } = parsed
  const entries = await db.financialEntry.findMany({
    where: {
      ...sponsoredWhere,
      dueDate: { gte: new Date(Date.UTC(year, month - 1, 1)), lt: new Date(Date.UTC(year, month, 1)) },
    },
    orderBy: { createdAt: "asc" },
  })

  // Lançamentos feitos à mão no Financeiro não podem sumir por aqui
  if (entries.length > 1) return { error: "Este mês tem mais de um lançamento de marketing. Ajuste em Financeiro." }

  if (amount === 0) {
    await db.financialEntry.deleteMany({ where: { id: { in: entries.map((e) => e.id) } } })
    return { success: true }
  }

  // Dia 15 ao meio-dia: nenhum fuso horário joga o lançamento para outro mês
  const date = new Date(Date.UTC(year, month - 1, 15, 12))
  const [first] = entries
  if (first) {
    await db.financialEntry.update({
      where: { id: first.id },
      data: { amount, status: "PAID", paidAt: first.paidAt ?? date },
    })
    return { success: true }
  }

  const category =
    (await db.financialCategory.findFirst({ where: { name: SPONSORED_CATEGORY, type: "EXPENSE" } })) ??
    (await db.financialCategory.create({ data: { name: SPONSORED_CATEGORY, type: "EXPENSE" } }))
  await db.financialEntry.create({
    data: {
      type: "EXPENSE",
      description: "Patrocinado",
      amount,
      dueDate: date,
      paidAt: date,
      status: "PAID",
      referenceType: "MANUAL",
      categoryId: category.id,
    },
  })
  return { success: true }
}
