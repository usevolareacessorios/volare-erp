"use client"

import { useId, useState } from "react"
import { AlertTriangle } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { cn, formatCurrency, moneyInput, parseMoney } from "@/lib/utils"
import { evaluateSponsored, planSponsored } from "@/lib/sponsored"

type Product = {
  id: string; name: string; sku: string; stock: number
  price: number; cost: number; extras: number
}

const num = (v: string) => Math.max(0, parseMoney(v))
const int = (v: string) => Math.floor(num(v))
const plural = (n: number, one: string, many: string) => `${n.toLocaleString("pt-BR")} ${n === 1 ? one : many}`
const times = (n: number) => `${n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}x`

function Field({ label, prefix, suffix, hint, value, onChange }: {
  label: string; prefix?: string; suffix?: string; hint?: string
  value: string; onChange: (v: string) => void
}) {
  const id = useId()
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex items-center gap-2">
        {prefix && <span className="text-sm text-muted-foreground">{prefix}</span>}
        <Input id={id} inputMode="decimal" value={value} placeholder="0" onChange={(e) => onChange(e.target.value)} />
        {suffix && <span className="text-sm text-muted-foreground">{suffix}</span>}
      </div>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

function Stat({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: "good" | "bad" }) {
  return (
    <Card>
      <CardContent className="p-4">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className={cn("text-2xl font-bold mt-1", tone === "good" && "text-emerald-600", tone === "bad" && "text-destructive")}>{value}</p>
        {hint && <p className="text-xs text-muted-foreground mt-1">{hint}</p>}
      </CardContent>
    </Card>
  )
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-900/20 dark:text-amber-300">
      <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
      <span>{children}</span>
    </div>
  )
}

export function SponsoredCalculator({ products }: { products: Product[] }) {
  const selectId = useId()
  const [productId, setProductId] = useState("")
  const [price, setPrice] = useState("")
  const [cost, setCost] = useState("")
  const [extras, setExtras] = useState("")
  const [feePct, setFeePct] = useState("")
  const [dailyBudget, setDailyBudget] = useState("10")
  const [days, setDays] = useState("5")
  const [adTaxPct, setAdTaxPct] = useState("")
  const [goal, setGoal] = useState("")
  const [spent, setSpent] = useState("")
  const [sales, setSales] = useState("")
  const [messages, setMessages] = useState("")

  const product = products.find((p) => p.id === productId)

  function chooseProduct(id: string) {
    setProductId(id)
    const p = products.find((x) => x.id === id)
    if (!p) return
    setPrice(moneyInput(p.price))
    setCost(moneyInput(p.cost))
    setExtras(moneyInput(p.extras))
  }

  const priceValue = num(price)
  const plan = planSponsored({
    price: priceValue, cost: num(cost), extras: num(extras), feePct: num(feePct),
    dailyBudget: num(dailyBudget), days: int(days), adTaxPct: num(adTaxPct), goal: num(goal),
  })
  const salesDone = int(sales)
  const spentValue = num(spent)
  const result = evaluateSponsored(
    { spent: spentValue, sales: salesDone, messages: int(messages) }, priceValue, plan.marginPerSale
  )
  const needed = plan.goalSales ?? 0

  return (
    <div className="space-y-8 max-w-5xl">
      <section className="space-y-4">
        <div>
          <h2 className="text-sm font-semibold">Antes de patrocinar</h2>
          <p className="text-sm text-muted-foreground">Veja quantas vendas pagam o anúncio e quanto cada venda pode custar.</p>
        </div>

        <Card>
          <CardContent className="p-5 space-y-5">
            <div className="space-y-1.5">
              <Label htmlFor={selectId}>Produto do anúncio</Label>
              <select
                id={selectId}
                value={productId}
                onChange={(e) => chooseProduct(e.target.value)}
                className="flex h-9 w-full rounded-lg border border-input bg-card px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                <option value="">Digitar os valores (ex.: ticket médio)</option>
                {products.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.sku}</option>)}
              </select>
              <p className="text-xs text-muted-foreground">Preço e custo vêm do cadastro. O que você mudar aqui não altera o produto.</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Field label="Preço de venda" prefix="R$" value={price} onChange={setPrice} />
              <Field label="Custo da peça" prefix="R$" value={cost} onChange={setCost} />
              <Field label="Embalagem e frete" prefix="R$" value={extras} onChange={setExtras} hint="O que a loja paga por venda" />
              <Field label="Taxa do cartão" suffix="%" value={feePct} onChange={setFeePct} />
              <Field label="Valor por dia" prefix="R$" value={dailyBudget} onChange={setDailyBudget} />
              <Field label="Quantidade de dias" value={days} onChange={setDays} />
              <Field label="Imposto do anúncio" suffix="%" value={adTaxPct} onChange={setAdTaxPct} hint="Se for cobrado à parte" />
              <Field label="Lucro que você quer" prefix="R$" value={goal} onChange={setGoal} hint="Depois de pagar o anúncio" />
            </div>
          </CardContent>
        </Card>

        {product && product.cost === 0 && num(cost) === 0 && (
          <Notice>Este produto está sem custo no cadastro. Preencha o custo da peça, senão o lucro sai maior do que é.</Notice>
        )}
        {priceValue > 0 && !plan.viable && (
          <Notice>Com esses valores, a venda não deixa sobra para pagar anúncio. Confira o preço, o custo e as taxas.</Notice>
        )}

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Stat label="Investimento total" value={formatCurrency(plan.investment)} hint={plural(int(days), "dia", "dias")} />
          <Stat label="Sobra por venda" value={priceValue > 0 ? formatCurrency(plan.marginPerSale) : "—"} hint="Máximo que cada venda pode custar em anúncio" />
          <Stat label="Vendas para empatar" value={plan.breakEvenSales?.toLocaleString("pt-BR") ?? "—"} hint="Só pagam o anúncio" />
          <Stat
            label="Vendas para a meta"
            value={num(goal) > 0 ? plan.goalSales?.toLocaleString("pt-BR") ?? "—" : "—"}
            hint={num(goal) > 0 ? `Para lucrar ${formatCurrency(num(goal))}` : "Preencha o lucro que você quer"}
          />
        </div>

        {plan.breakEvenRoas !== null && (
          <p className="text-sm text-muted-foreground">
            Cada R$ 1,00 de anúncio precisa trazer pelo menos <strong className="text-foreground">{formatCurrency(plan.breakEvenRoas)}</strong> em vendas para não dar prejuízo (ROAS mínimo de {times(plan.breakEvenRoas)}).
          </p>
        )}
        {product && plan.viable && needed > product.stock && (
          <Notice>
            O estoque é de {plural(product.stock, "peça", "peças")}, e {needed === 1 ? "é preciso" : "são necessárias"} {plural(needed, "venda", "vendas")} {num(goal) > 0 ? "para a meta" : "para empatar"}. Vale anunciar mais de um produto ou investir menos.
          </Notice>
        )}
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="text-sm font-semibold">Depois do anúncio</h2>
          <p className="text-sm text-muted-foreground">Coloque o que aconteceu para saber se deu lucro. Usa o preço e os custos preenchidos acima.</p>
        </div>

        <Card>
          <CardContent className="p-5 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label="Total gasto" prefix="R$" value={spent} onChange={setSpent} hint="Valor final cobrado, com imposto" />
            <Field label="Vendas que vieram do anúncio" value={sales} onChange={setSales} />
            <Field label="Mensagens recebidas" value={messages} onChange={setMessages} hint="Opcional" />
          </CardContent>
        </Card>

        {spentValue > 0 && priceValue > 0 ? (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <Stat
                label={result.profit < 0 ? "Prejuízo" : "Lucro"}
                value={formatCurrency(Math.abs(result.profit))}
                hint="Já sem custos e anúncio"
                tone={result.profit < 0 ? "bad" : "good"}
              />
              <Stat label="Vendido pelo anúncio" value={formatCurrency(result.revenue)} />
              <Stat label="Custo por venda" value={result.costPerSale === null ? "—" : formatCurrency(result.costPerSale)} hint={plan.viable ? `Limite: ${formatCurrency(plan.marginPerSale)}` : undefined} />
              <Stat label="ROAS" value={result.roas === null ? "—" : times(result.roas)} hint={plan.breakEvenRoas === null ? undefined : `Mínimo: ${times(plan.breakEvenRoas)}`} />
            </div>
            {result.costPerMessage !== null && result.conversionPct !== null && (
              <p className="text-sm text-muted-foreground">
                Cada mensagem custou <strong className="text-foreground">{formatCurrency(result.costPerMessage)}</strong>, e {result.conversionPct.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% das conversas viraram venda.
              </p>
            )}
          </>
        ) : (
          <p className="text-sm text-muted-foreground">Preencha o preço de venda e o total gasto para ver o resultado.</p>
        )}
      </section>
    </div>
  )
}
