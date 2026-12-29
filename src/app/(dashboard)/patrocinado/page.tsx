import { Header } from "@/components/layout/header"
import { SponsoredCalculator } from "@/components/sponsored/sponsored-calculator"
import { prisma } from "@/lib/prisma"

export default async function SponsoredPage() {
  const products = await prisma.product.findMany({
    where: { status: "ACTIVE", salePrice: { gt: 0 } },
    select: {
      id: true, name: true, sku: true, currentStock: true,
      salePrice: true, costPrice: true, freightCost: true, packaging: true,
    },
    orderBy: { name: "asc" },
  })

  return (
    <div className="flex flex-col flex-1">
      <Header title="Patrocinado" />
      <main className="flex-1 p-6 overflow-auto">
        <SponsoredCalculator
          products={products.map((p) => ({
            id: p.id,
            name: p.name.trim(),
            sku: p.sku,
            stock: p.currentStock,
            price: Number(p.salePrice),
            cost: Number(p.costPrice),
            extras: Number(p.freightCost) + Number(p.packaging),
          }))}
        />
      </main>
    </div>
  )
}
