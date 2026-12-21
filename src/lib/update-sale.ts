import type { Prisma, PrismaClient } from "@prisma/client"

export interface UpdateSaleInput {
  /** updatedAt que a tela carregou: impede salvar por cima de outra edição */
  updatedAt: string
  customerId: string | null
  /** Nome digitado sem cliente selecionado: usa um cliente com esse nome ou cadastra na hora */
  newCustomerName?: string | null
  items: { productId: string; quantity: number; unitPrice: number; discount: number }[]
  payments: {
    method: "PIX" | "CASH" | "CREDIT" | "DEBIT" | "BOLETO" | "OTHER"
    amount: number
    installments: number
    cardBrand?: string | null
  }[]
  discount: number
  freight: number
  notes: string | null
}

const cents = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100
const isMoney = (n: number) => Number.isFinite(n) && n >= 0

function validate(input: UpdateSaleInput): string | null {
  if (input.items.length === 0) return "A venda precisa ter pelo menos um item."
  for (const i of input.items) {
    if (!Number.isInteger(i.quantity) || i.quantity < 1) return "Quantidade inválida."
    if (!isMoney(i.unitPrice) || !isMoney(i.discount)) return "Valor de item inválido."
    if (i.discount > i.unitPrice * i.quantity + 0.001) return "O desconto de um item é maior que o valor dele."
  }
  if (!isMoney(input.discount) || !isMoney(input.freight)) return "Desconto ou frete inválido."
  for (const p of input.payments) {
    if (!isMoney(p.amount) || p.amount === 0) return "Informe o valor de cada pagamento."
    if (!Number.isInteger(p.installments) || p.installments < 1) return "Número de parcelas inválido."
  }
  return null
}

/** Cliente ativo com esse nome (ignora maiúsculas) ou um novo, cadastrado só com o nome. */
export async function findOrCreateCustomerByName(tx: Prisma.TransactionClient, rawName: string) {
  const name = rawName.trim().replace(/\s+/g, " ")
  const existing = await tx.customer.findFirst({
    where: { name: { equals: name, mode: "insensitive" }, active: true },
    select: { id: true },
  })
  return existing?.id ?? (await tx.customer.create({ data: { name }, select: { id: true } })).id
}

function sumByProduct(items: { productId: string; quantity: number }[]) {
  const map = new Map<string, number>()
  for (const i of items) map.set(i.productId, (map.get(i.productId) ?? 0) + i.quantity)
  return map
}

/** Regrava a venda e acerta estoque, financeiro, comissão e cliente numa única transação. */
export async function applySaleUpdate(prisma: PrismaClient, id: string, input: UpdateSaleInput) {
  const invalid = validate(input)
  if (invalid) return { error: invalid }

  const items = input.items.map((i) => ({
    productId: i.productId,
    quantity: i.quantity,
    unitPrice: cents(i.unitPrice),
    discount: cents(i.discount),
    total: cents(cents(i.unitPrice) * i.quantity - cents(i.discount)),
  }))
  const subtotal = cents(items.reduce((s, i) => s + i.total, 0))
  const total = cents(subtotal - cents(input.discount) + cents(input.freight))
  if (total < 0) return { error: "O desconto é maior que o valor da venda." }

  const paid = cents(input.payments.reduce((s, p) => s + cents(p.amount), 0))
  if (paid < total) return { error: "Os pagamentos não cobrem o total da venda." }

  return prisma.$transaction(async (tx) => {
    const previous = await tx.sale.findUnique({ where: { id }, select: { customerId: true } })

    // Também trava a linha da venda, então duas edições simultâneas não se misturam.
    const claimed = await tx.sale.updateMany({
      where: { id, status: "COMPLETED", updatedAt: new Date(input.updatedAt) },
      data: {
        customerId: input.customerId,
        subtotal,
        discount: cents(input.discount),
        freight: cents(input.freight),
        total,
        notes: input.notes?.trim() || null,
        // Explícito para garantir que a versão mude
        updatedAt: new Date(),
      },
    })
    if (claimed.count === 0) {
      return { error: "Esta venda foi alterada em outra tela ou não está concluída. Recarregue a página." }
    }

    // Só depois de garantir a venda, para não cadastrar cliente numa edição recusada
    let customerId = input.customerId
    if (!customerId && input.newCustomerName?.trim()) {
      customerId = await findOrCreateCustomerByName(tx, input.newCustomerName)
      await tx.sale.update({ where: { id }, data: { customerId } })
    }

    const sale = await tx.sale.findUniqueOrThrow({
      where: { id },
      include: { items: true, commission: true },
    })

    // Estoque: só mexe nos produtos cuja quantidade mudou
    const before = sumByProduct(sale.items)
    const after = sumByProduct(items)
    const productIds = [...new Set([...before.keys(), ...after.keys()])].sort()
    for (const productId of productIds) {
      const oldQty = before.get(productId) ?? 0
      const newQty = after.get(productId) ?? 0
      if (oldQty === newQty) continue

      const product = await tx.product.findUniqueOrThrow({
        where: { id: productId },
        select: { currentStock: true },
      })
      let change: number
      if (newQty > oldQty) {
        change = -Math.min(newQty - oldQty, Math.max(0, product.currentStock))
      } else {
        // A venda pode ter saído acima do estoque (que para em 0). Devolve só o que
        // realmente foi baixado, senão apareceriam peças que nunca existiram.
        const entries = await tx.stockEntry.findMany({
          where: { productId, referenceId: id },
          select: { previousQty: true, newQty: true },
        })
        const deducted = entries.length
          ? entries.reduce((s, e) => s + e.previousQty - e.newQty, 0)
          : oldQty
        change = Math.max(0, deducted - newQty)
      }

      const newStock = product.currentStock + change
      await tx.product.update({ where: { id: productId }, data: { currentStock: newStock } })
      await tx.stockEntry.create({
        data: {
          productId,
          type: newQty > oldQty ? "OUT" : "RETURN",
          quantity: Math.abs(newQty - oldQty),
          previousQty: product.currentStock,
          newQty: newStock,
          reason: `Edição da venda #${sale.number}`,
          referenceId: id,
        },
      })
    }

    await tx.saleItem.deleteMany({ where: { saleId: id } })
    await tx.saleItem.createMany({ data: items.map((i) => ({ ...i, saleId: id })) })

    await tx.payment.deleteMany({ where: { saleId: id } })
    await tx.payment.createMany({
      data: input.payments.map((p) => ({
        saleId: id,
        method: p.method,
        amount: cents(p.amount),
        installments: p.method === "CREDIT" ? p.installments : 1,
        cardBrand: p.cardBrand || null,
        createdAt: sale.createdAt,
      })),
    })

    await tx.financialEntry.updateMany({ where: { saleId: id }, data: { amount: total } })

    // Comissão já paga não muda
    if (sale.commission?.status === "PENDING") {
      await tx.commission.update({
        where: { id: sale.commission.id },
        data: { amount: cents((total * Number(sale.commission.rate)) / 100) },
      })
    }

    if (previous?.customerId !== customerId) {
      for (const cid of [previous?.customerId, customerId]) {
        if (cid) await refreshLastPurchase(tx, cid)
      }
    }

    return { success: true as const }
  }, { timeout: 20_000, maxWait: 10_000 })
}

/** Recalcula a data da última compra depois de trocar o cliente de uma venda. */
async function refreshLastPurchase(prisma: Prisma.TransactionClient, customerId: string) {
  const last = await prisma.sale.findFirst({
    where: { customerId, status: "COMPLETED" },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true },
  })
  await prisma.customer.update({
    where: { id: customerId },
    data: { lastPurchaseAt: last?.createdAt ?? null },
  })
}
