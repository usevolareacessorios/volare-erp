import { notFound, redirect } from "next/navigation"
import { Header } from "@/components/layout/header"
import { SaleEditForm } from "@/components/sales/sale-edit-form"
import { getSale } from "@/lib/actions/sales"

export default async function EditSalePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const sale = await getSale(id)
  if (!sale) notFound()
  if (sale.status !== "COMPLETED") redirect(`/sales/${id}`)

  return (
    <div className="flex flex-col flex-1">
      <Header title={`Editar venda #${sale.number}`} />
      <main className="flex-1 p-6 max-w-5xl overflow-auto">
        <SaleEditForm
          key={sale.updatedAt.toISOString()}
          sale={{
            id: sale.id,
            updatedAt: sale.updatedAt.toISOString(),
            customer: sale.customer ? { id: sale.customer.id, name: sale.customer.name } : null,
            discount: Number(sale.discount),
            freight: Number(sale.freight),
            notes: sale.notes ?? "",
            couponCode: sale.couponCode,
            commissionPaid: sale.commission?.status === "PAID",
            items: sale.items.map((i) => ({
              productId: i.product.id,
              name: i.product.name,
              sku: i.product.sku,
              quantity: i.quantity,
              unitPrice: Number(i.unitPrice),
              discount: Number(i.discount),
            })),
            payments: sale.payments.map((p) => ({
              method: p.method,
              amount: Number(p.amount),
              installments: p.installments,
              cardBrand: p.cardBrand,
            })),
          }}
        />
      </main>
    </div>
  )
}
