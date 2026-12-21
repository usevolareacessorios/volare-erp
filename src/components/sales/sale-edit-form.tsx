"use client"

import { useEffect, useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ChevronLeft, Loader2, Plus, Search, Trash2, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { searchCustomers, searchProducts, updateSale } from "@/lib/actions/sales"
import type { UpdateSaleInput } from "@/lib/update-sale"
import { formatCurrency, moneyInput, parseMoney } from "@/lib/utils"

type Method = UpdateSaleInput["payments"][number]["method"]

interface SaleData {
  id: string
  updatedAt: string
  customer: { id: string; name: string } | null
  discount: number
  freight: number
  notes: string
  couponCode: string | null
  commissionPaid: boolean
  items: { productId: string; name: string; sku: string; quantity: number; unitPrice: number; discount: number }[]
  payments: { method: Method; amount: number; installments: number; cardBrand: string | null }[]
}

// Os campos ficam como texto enquanto a pessoa digita e só viram número nas contas.
type ItemRow = { key: string; productId: string; name: string; sku: string; quantity: string; unitPrice: string; discount: string }
type PaymentRow = { key: string; method: Method; amount: string; installments: number; cardBrand: string | null }

type ProductResult = { id: string; name: string; sku: string; price: number; detail: string }

const METHODS: { value: Method; label: string }[] = [
  { value: "PIX", label: "Pix" },
  { value: "CASH", label: "Dinheiro" },
  { value: "CREDIT", label: "Crédito" },
  { value: "DEBIT", label: "Débito" },
  { value: "BOLETO", label: "Boleto" },
  { value: "OTHER", label: "Outro" },
]

const selectClass = "h-9 rounded-md border border-input bg-background px-2 text-sm"
const round = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100
const qty = (v: string) => parseInt(v, 10) || 0
const lineTotal = (i: ItemRow) => round(round(parseMoney(i.unitPrice)) * qty(i.quantity) - round(parseMoney(i.discount)))

export function SaleEditForm({ sale }: { sale: SaleData }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState("")

  const [items, setItems] = useState<ItemRow[]>(() => sale.items.map((i, n) => ({
    ...i,
    key: `item-${n}`,
    quantity: String(i.quantity),
    unitPrice: moneyInput(i.unitPrice),
    discount: i.discount ? moneyInput(i.discount) : "",
  })))
  const [payments, setPayments] = useState<PaymentRow[]>(() => sale.payments.map((p, n) => ({
    ...p, key: `pay-${n}`, amount: moneyInput(p.amount),
  })))
  const [customer, setCustomer] = useState(sale.customer)
  const [customerQuery, setCustomerQuery] = useState("")
  const typedCustomer = customer ? "" : customerQuery.trim()
  const [discount, setDiscount] = useState(sale.discount ? moneyInput(sale.discount) : "")
  const [freight, setFreight] = useState(sale.freight ? moneyInput(sale.freight) : "")
  const [notes, setNotes] = useState(sale.notes)

  const subtotal = round(items.reduce((s, i) => s + lineTotal(i), 0))
  const total = round(subtotal - parseMoney(discount) + parseMoney(freight))
  const paid = round(payments.reduce((s, p) => s + round(parseMoney(p.amount)), 0))
  const remaining = round(total - paid)

  const patchItem = (key: string, patch: Partial<ItemRow>) =>
    setItems((prev) => prev.map((i) => (i.key === key ? { ...i, ...patch } : i)))
  const patchPayment = (key: string, patch: Partial<PaymentRow>) =>
    setPayments((prev) => prev.map((p) => (p.key === key ? { ...p, ...patch } : p)))

  function addProduct(p: { id: string; name: string; sku: string; price: number }) {
    setItems((prev) => {
      const existing = prev.find((i) => i.productId === p.id)
      if (existing) {
        return prev.map((i) => (i === existing ? { ...i, quantity: String(qty(i.quantity) + 1) } : i))
      }
      return [...prev, {
        key: crypto.randomUUID(), productId: p.id, name: p.name, sku: p.sku,
        quantity: "1", unitPrice: moneyInput(p.price), discount: "",
      }]
    })
  }

  function addPayment() {
    setPayments((prev) => [...prev, {
      key: crypto.randomUUID(), method: "PIX",
      amount: remaining > 0 ? moneyInput(remaining) : "", installments: 1, cardBrand: null,
    }])
  }

  function save() {
    setError("")
    startTransition(async () => {
      try {
        const result = await updateSale(sale.id, {
          updatedAt: sale.updatedAt,
          customerId: customer?.id ?? null,
          newCustomerName: typedCustomer || null,
          items: items.map((i) => ({
            productId: i.productId,
            quantity: qty(i.quantity),
            unitPrice: parseMoney(i.unitPrice),
            discount: parseMoney(i.discount),
          })),
          payments: payments.map((p) => ({
            method: p.method,
            amount: parseMoney(p.amount),
            installments: p.installments,
            cardBrand: p.method === "CREDIT" || p.method === "DEBIT" ? p.cardBrand : null,
          })),
          discount: parseMoney(discount),
          freight: parseMoney(freight),
          notes,
        })
        if ("error" in result) setError(result.error ?? "Não foi possível salvar a venda.")
        else router.push(`/sales/${sale.id}`)
      } catch {
        setError("Não foi possível salvar. Verifique a conexão e tente de novo.")
      }
    })
  }

  return (
    <div className="space-y-5">
      <Link href={`/sales/${sale.id}`} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors">
        <ChevronLeft className="w-4 h-4" /> Voltar sem salvar
      </Link>

      <div className="grid gap-5 md:grid-cols-3 items-start">
        <div className="md:col-span-2 space-y-5">
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">Itens</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              {items.map((item) => (
                <div key={item.key} className="border-b border-border pb-4 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{item.name}</p>
                      <p className="text-xs text-muted-foreground font-mono">{item.sku}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-sm font-semibold">{formatCurrency(lineTotal(item))}</span>
                      <button type="button" aria-label={`Remover ${item.name}`} onClick={() => setItems((prev) => prev.filter((i) => i.key !== item.key))}>
                        <Trash2 className="w-4 h-4 text-muted-foreground hover:text-destructive" />
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <Field label="Quantidade">
                      <Input inputMode="numeric" value={item.quantity} onChange={(e) => patchItem(item.key, { quantity: e.target.value.replace(/\D/g, "") })} />
                    </Field>
                    <Field label="Preço unit. (R$)">
                      <Input inputMode="decimal" value={item.unitPrice} onChange={(e) => patchItem(item.key, { unitPrice: e.target.value })} />
                    </Field>
                    <Field label="Desconto (R$)">
                      <Input inputMode="decimal" placeholder="0,00" value={item.discount} onChange={(e) => patchItem(item.key, { discount: e.target.value })} />
                    </Field>
                  </div>
                </div>
              ))}
              <SearchBox<ProductResult>
                placeholder="Adicionar produto por nome, SKU ou código..."
                search={async (q) => (await searchProducts(q)).map((p) => ({
                  id: p.id, name: p.name, sku: p.sku, price: Number(p.salePrice.toString()),
                  detail: `${p.sku} · ${formatCurrency(p.salePrice.toString())} · ${p.currentStock} em estoque`,
                }))}
                onSelect={addProduct}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">Pagamento</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {payments.map((p) => (
                <div key={p.key} className="flex flex-wrap items-center gap-2">
                  <select aria-label="Forma de pagamento" className={selectClass} value={p.method}
                    onChange={(e) => patchPayment(p.key, { method: e.target.value as Method, installments: 1 })}>
                    {METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
                  </select>
                  {p.method === "CREDIT" && (
                    <select aria-label="Parcelas" className={selectClass} value={p.installments}
                      onChange={(e) => patchPayment(p.key, { installments: Number(e.target.value) })}>
                      {Array.from({ length: Math.max(12, p.installments) }, (_, n) => (
                        <option key={n} value={n + 1}>{n + 1}x</option>
                      ))}
                    </select>
                  )}
                  <Input aria-label="Valor pago" inputMode="decimal" placeholder="0,00" className="flex-1 min-w-24"
                    value={p.amount} onChange={(e) => patchPayment(p.key, { amount: e.target.value })} />
                  <button type="button" aria-label="Remover pagamento" onClick={() => setPayments((prev) => prev.filter((x) => x.key !== p.key))}>
                    <Trash2 className="w-4 h-4 text-muted-foreground hover:text-destructive" />
                  </button>
                </div>
              ))}
              <Button type="button" variant="outline" size="sm" onClick={addPayment}>
                <Plus className="w-4 h-4" /> Adicionar pagamento
              </Button>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">Cliente</CardTitle></CardHeader>
            <CardContent>
              {customer ? (
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="font-medium">{customer.name}</span>
                  <button type="button" aria-label="Trocar cliente" onClick={() => setCustomer(null)}>
                    <X className="w-4 h-4 text-muted-foreground hover:text-destructive" />
                  </button>
                </div>
              ) : (
                <SearchBox
                  placeholder="Buscar cliente..."
                  search={async (q) => (await searchCustomers(q)).map((c) => ({
                    id: c.id, name: c.name, detail: c.whatsapp || c.phone || "",
                  }))}
                  onSelect={(c) => setCustomer({ id: c.id, name: c.name })}
                  onQueryChange={setCustomerQuery}
                />
              )}
              {typedCustomer && (
                <p className="text-xs text-amber-600 mt-1.5">
                  Ao salvar, a venda fica com &quot;{typedCustomer}&quot; (cadastrada agora, se ainda não existir). Para escolher outra pessoa, clique no nome na lista.
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">Observações</CardTitle></CardHeader>
            <CardContent>
              <textarea aria-label="Observações" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5 space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-2">
                <Field label={`Desconto${sale.couponCode ? ` (${sale.couponCode})` : ""} (R$)`}>
                  <Input inputMode="decimal" placeholder="0,00" value={discount} onChange={(e) => setDiscount(e.target.value)} />
                </Field>
                <Field label="Frete (R$)">
                  <Input inputMode="decimal" placeholder="0,00" value={freight} onChange={(e) => setFreight(e.target.value)} />
                </Field>
              </div>
              <Row label="Subtotal" value={formatCurrency(subtotal)} />
              <Row label="Total" value={formatCurrency(total)} bold />
              <Row label="Pago" value={formatCurrency(paid)} />
              {remaining !== 0 && (
                <Row label={remaining > 0 ? "Falta" : "Troco"} value={formatCurrency(Math.abs(remaining))} bold />
              )}
              {remaining !== 0 && payments.length === 1 && total > 0 && (
                <Button type="button" variant="outline" size="sm" className="w-full"
                  onClick={() => patchPayment(payments[0].key, { amount: moneyInput(total) })}>
                  Igualar pagamento ao total
                </Button>
              )}
              {remaining > 0 && paid > 0 && (
                <Button type="button" variant="outline" size="sm" className="w-full"
                  onClick={() => setDiscount(moneyInput(round(parseMoney(discount) + remaining)))}>
                  Dar a diferença como desconto
                </Button>
              )}
              {sale.commissionPaid && (
                <p className="text-xs text-muted-foreground">A comissão desta venda já foi paga e não será recalculada.</p>
              )}
              {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
              <Button className="w-full" size="lg" onClick={save}
                disabled={pending || items.length === 0 || items.some((i) => qty(i.quantity) < 1) || remaining > 0 || total < 0}>
                {pending && <Loader2 className="w-4 h-4 animate-spin" />}
                {pending ? "Salvando..." : "Salvar alterações"}
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-xs text-muted-foreground">{label}</span>
      {children}
    </label>
  )
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className="flex justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className={bold ? "font-semibold" : undefined}>{value}</span>
    </div>
  )
}

function SearchBox<T extends { id: string; name: string; detail: string }>({ placeholder, search, onSelect, onQueryChange }: {
  placeholder: string
  search: (query: string) => Promise<T[]>
  onSelect: (result: T) => void
  onQueryChange?: (query: string) => void
}) {
  const [query, setQueryState] = useState("")
  const setQuery = (q: string) => { setQueryState(q); onQueryChange?.(q) }
  const [found, setFound] = useState<{ query: string; results: T[] } | null>(null)

  useEffect(() => {
    if (query.length < 2) return
    let stale = false
    const t = setTimeout(async () => {
      const results = await search(query).catch(() => [])
      if (!stale) setFound({ query, results })
    }, 300)
    return () => { stale = true; clearTimeout(t) }
    // `search` é recriada a cada render; só a busca digitada deve disparar
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query])

  const results = found && found.query === query ? found.results : null

  return (
    <div className="space-y-1">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input className="pl-9" placeholder={placeholder} value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      {results && (
        <div className="rounded-md border border-border divide-y divide-border max-h-60 overflow-auto">
          {results.length === 0 && <p className="px-3 py-2 text-sm text-muted-foreground">Nada encontrado</p>}
          {results.map((r) => (
            <button key={r.id} type="button" className="block w-full text-left px-3 py-2 hover:bg-muted"
              onClick={() => { onSelect(r); setQuery("") }}>
              <span className="block text-sm">{r.name}</span>
              {r.detail && <span className="block text-xs text-muted-foreground">{r.detail}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
