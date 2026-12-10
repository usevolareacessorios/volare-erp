import Link from "next/link"
import { connection } from "next/server"
import { Header } from "@/components/layout/header"
import { CampaignEditor } from "@/components/emails/campaign-editor"
import { getAudienceOptions, getEmailStats } from "@/lib/actions/email-campaigns"
import { ChevronLeft } from "lucide-react"

export const maxDuration = 300

export default async function NewCampaignPage() {
  await connection() // sempre ler dados e config na hora (não pré-renderizar)
  const [{ cities }, { configured }] = await Promise.all([getAudienceOptions(), getEmailStats()])
  return (
    <div className="flex flex-col flex-1">
      <Header title="Nova campanha" />
      <main className="flex-1 p-6 space-y-5 overflow-auto">
        <Link href="/emails" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors">
          <ChevronLeft className="w-4 h-4" /> Voltar para campanhas
        </Link>
        <CampaignEditor cities={cities} configured={configured} />
      </main>
    </div>
  )
}
