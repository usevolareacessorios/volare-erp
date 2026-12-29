// Contas de post patrocinado / anúncio. Funções puras, sem banco.

export type SponsoredInput = {
  price: number
  cost: number
  /** Embalagem, frete pago pela loja etc., por venda. */
  extras: number
  /** Taxa de cartão/pagamento sobre o preço, em %. */
  feePct: number
  dailyBudget: number
  days: number
  /** Imposto cobrado por fora do valor do anúncio, em %. */
  adTaxPct: number
  /** Lucro que se quer ter depois de pagar o anúncio. */
  goal: number
}

export type SponsoredResultInput = { spent: number; sales: number; messages: number }

const ceilSafe = (n: number) => Math.ceil(n - 1e-9)

export function planSponsored(i: SponsoredInput) {
  const investment = i.dailyBudget * i.days * (1 + i.adTaxPct / 100)
  /** O que sobra de cada venda antes de pagar o anúncio = máximo que uma venda pode custar em anúncio. */
  const marginPerSale = i.price * (1 - i.feePct / 100) - i.cost - i.extras
  const viable = i.price > 0 && marginPerSale > 0
  return {
    investment,
    marginPerSale,
    viable,
    breakEvenSales: viable ? ceilSafe(investment / marginPerSale) : null,
    goalSales: viable ? ceilSafe((investment + i.goal) / marginPerSale) : null,
    /** Quanto precisa vender para cada R$ 1 de anúncio só para empatar. */
    breakEvenRoas: viable ? i.price / marginPerSale : null,
  }
}

export function evaluateSponsored(r: SponsoredResultInput, price: number, marginPerSale: number) {
  const revenue = r.sales * price
  const profit = r.sales * marginPerSale - r.spent
  return {
    revenue,
    profit,
    costPerSale: r.sales > 0 ? r.spent / r.sales : null,
    roas: r.spent > 0 ? revenue / r.spent : null,
    costPerMessage: r.messages > 0 ? r.spent / r.messages : null,
    conversionPct: r.messages > 0 ? (r.sales / r.messages) * 100 : null,
  }
}
