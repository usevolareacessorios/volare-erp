import { notFound } from "next/navigation"
import Link from "next/link"
import { Header } from "@/components/layout/header"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { getSale } from "@/lib/actions/sales"
import { formatCurrency, formatDateTime } from "@/lib/utils"
import { ChevronLeft, User, CreditCard, Package, FileText, Phone, Mail, Pencil } from "lucide-react"

const METHOD_LABELS: Record<string, string> = {
  PIX: "Pix", CASH: "Dinheiro", CREDIT: "Crédito", DEBIT: "Débito", BOLETO: "Boleto", OTHER: "Outro",
}

const STATUS_LABELS: Record<string, { label: string; variant: "success" | "secondary" | "destructive" }> = {
  QUOTE: { label: "Orçamento", variant: "secondary" },
  ORDER: { label: "Pedido", variant: "secondary" },
  PRESALE: { label: "Pré-venda", variant: "secondary" },
  PENDING: { label: "Pendente", variant: "secondary" },
  COMPLETED: { label: "Concluída", variant: "success" },
  CANCELLED: { label: "Cancelada", variant: "destructive" },
}

const CHANNEL_LABELS: Record<string, string> = {
  INSTORE: "Loja física", WHATSAPP: "WhatsApp", INSTAGRAM: "Instagram",
  ONLINE: "Loja online", CATALOG: "Catálogo", OTHER: "Outro",
}

const COMMISSION_LABELS: Record<string, string> = {
  PENDING: "Pendente", PAID: "Paga", CANCELLED: "Cancelada",
}

export default async function SaleDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const sale = await getSale(id)
  if (!sale) notFound()

  const status = STATUS_LABELS[sale.status] ?? { label: sale.status, variant: "secondary" as const }
  const itemsCount = sale.items.reduce((s, i) => s + i.quantity, 0)
  const itemsDiscount = sale.items.reduce((s, i) => s + Number(i.discount), 0)
  const grossItems = sale.items.reduce((s, i) => s + Number(i.unitPrice) * i.quantity, 0)

  return (
    <div className="flex flex-col flex-1">
      <Header title={`Venda #${sale.number}`} />
      <main className="flex-1 p-6 max-w-5xl space-y-5 overflow-auto">
        <div className="flex items-center justify-between gap-3">
          <Link href="/sales" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors">
            <ChevronLeft className="w-4 h-4" /> Voltar para vendas
          </Link>
          {sale.status === "COMPLETED" && (
            <Button asChild>
              <Link href={`/sales/${sale.id}/edit`}><Pencil className="w-4 h-4" /> Editar venda</Link>
            </Button>
          )}
        </div>

        {/* Cabeçalho */}
        <Card>
          <CardContent className="p-5 flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-bold font-mono">#{sale.number}</h2>
                <Badge variant={status.variant}>{status.label}</Badge>
              </div>
              <p className="text-sm text-muted-foreground mt-1">{formatDateTime(sale.createdAt)}</p>
              <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-sm">
                <span><span className="text-muted-foreground">Canal:</span> {CHANNEL_LABELS[sale.channel] ?? sale.channel}</span>
                {sale.seller && <span><span className="text-muted-foreground">Vendedor(a):</span> {sale.seller.name}</span>}
              </div>
            </div>
            <div className="text-right">
              <p className="text-xs text-muted-foreground">Total</p>
              <p className="text-3xl font-bold">{formatCurrency(Number(sale.total))}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{itemsCount} {itemsCount === 1 ? "item" : "itens"}</p>
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-5 md:grid-cols-3">
          {/* Itens */}
          <Card className="md:col-span-2">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2"><Package className="w-4 h-4" /> Itens</CardTitle>
            </CardHeader>
            <CardContent className="p-0 divide-y divide-border">
              {sale.items.map((item) => {
                const img = item.product.images[0]?.url
                return (
                  <div key={item.id} className="flex items-center gap-3 px-6 py-3">
                    <div className="w-12 h-12 rounded-md bg-muted overflow-hidden shrink-0">
                      {img && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={img} alt={item.product.name} className="w-full h-full object-cover" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <Link href={`/products/${item.product.id}`} className="text-sm font-medium hover:underline truncate block">
                        {item.product.name}
                      </Link>
                      <p className="text-xs text-muted-foreground font-mono">{item.product.sku}</p>
                    </div>
                    <div className="text-right text-sm shrink-0">
                      <p className="text-muted-foreground">{item.quantity}x {formatCurrency(Number(item.unitPrice))}</p>
                      {Number(item.discount) > 0 && (
                        <p className="text-xs text-emerald-600">− {formatCurrency(Number(item.discount))}</p>
                      )}
                      <p className="font-semibold">{formatCurrency(Number(item.total))}</p>
                    </div>
                  </div>
                )
              })}
            </CardContent>
            <Separator />
            <CardContent className="p-6 pt-4 space-y-1.5 text-sm">
              <Row label="Itens (bruto)" value={formatCurrency(grossItems)} />
              {itemsDiscount > 0 && <Row label="Desconto nos itens" value={`− ${formatCurrency(itemsDiscount)}`} />}
              <Row label="Subtotal" value={formatCurrency(Number(sale.subtotal))} />
              {Number(sale.discount) > 0 && (
                <Row label={`Desconto${sale.couponCode ? ` (cupom ${sale.couponCode})` : ""}`} value={`− ${formatCurrency(Number(sale.discount))}`} />
              )}
              {Number(sale.freight) > 0 && <Row label="Frete" value={formatCurrency(Number(sale.freight))} />}
              <Separator className="my-2" />
              <div className="flex justify-between font-bold text-base">
                <span>Total</span><span>{formatCurrency(Number(sale.total))}</span>
              </div>
            </CardContent>
          </Card>

          <div className="space-y-5">
            {/* Cliente */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2"><User className="w-4 h-4" /> Cliente</CardTitle>
              </CardHeader>
              <CardContent className="text-sm space-y-1">
                {sale.customer ? (
                  <>
                    <Link href={`/customers/${sale.customer.id}`} className="font-medium hover:underline">{sale.customer.name}</Link>
                    {(sale.customer.whatsapp || sale.customer.phone) && (
                      <p className="text-muted-foreground flex items-center gap-1.5"><Phone className="w-3 h-3" /> {sale.customer.whatsapp || sale.customer.phone}</p>
                    )}
                    {sale.customer.email && (
                      <p className="text-muted-foreground flex items-center gap-1.5"><Mail className="w-3 h-3" /> {sale.customer.email}</p>
                    )}
                  </>
                ) : (
                  <p className="text-muted-foreground">Venda sem cliente identificado</p>
                )}
              </CardContent>
            </Card>

            {/* Pagamentos */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2"><CreditCard className="w-4 h-4" /> Pagamento</CardTitle>
              </CardHeader>
              <CardContent className="text-sm space-y-2">
                {sale.payments.length === 0 && <p className="text-muted-foreground">Nenhum pagamento registrado</p>}
                {sale.payments.map((p) => (
                  <div key={p.id} className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-medium">{METHOD_LABELS[p.method] ?? p.method}</p>
                      <p className="text-xs text-muted-foreground">
                        {p.installments > 1 ? `${p.installments}x de ${formatCurrency(Number(p.amount) / p.installments)}` : "À vista"}
                        {p.cardBrand ? ` · ${p.cardBrand}` : ""}
                      </p>
                    </div>
                    <span className="font-semibold">{formatCurrency(Number(p.amount))}</span>
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* Comissão */}
            {sale.commission && (
              <Card>
                <CardContent className="p-4 text-sm space-y-1">
                  <p className="text-xs text-muted-foreground">Comissão ({Number(sale.commission.rate)}%)</p>
                  <div className="flex justify-between">
                    <span className="font-semibold">{formatCurrency(Number(sale.commission.amount))}</span>
                    <Badge variant="secondary">{COMMISSION_LABELS[sale.commission.status] ?? sale.commission.status}</Badge>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Observações */}
            {sale.notes && (
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm flex items-center gap-2"><FileText className="w-4 h-4" /> Observações</CardTitle>
                </CardHeader>
                <CardContent className="text-sm whitespace-pre-wrap">{sale.notes}</CardContent>
              </Card>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span>{value}</span>
    </div>
  )
}
