import { Header } from "@/components/layout/header"
import { SponsoredMonths } from "@/components/sponsored/sponsored-months"
import { prisma } from "@/lib/prisma"
import { listSponsored } from "@/lib/sponsored"

export default async function SponsoredPage() {
  const items = await listSponsored(prisma)
  const currentMonth = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit",
  }).format(new Date()).slice(0, 7)

  return (
    <div className="flex flex-col flex-1">
      <Header title="Patrocinado" />
      <main className="flex-1 p-6 overflow-auto">
        <SponsoredMonths items={items} currentMonth={currentMonth} />
      </main>
    </div>
  )
}
