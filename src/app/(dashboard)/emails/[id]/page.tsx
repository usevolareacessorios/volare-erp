import Link from "next/link"
import { notFound } from "next/navigation"
import { Header } from "@/components/layout/header"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { CampaignEditor } from "@/components/emails/campaign-editor"
import { CampaignActions } from "@/components/emails/campaign-actions"
import {
  getAudienceOptions, getCampaign, getCampaignSends, getEmailStats, type Audience,
} from "@/lib/actions/email-campaigns"
import { renderEmail } from "@/lib/email/template"
import { formatDateTime } from "@/lib/utils"
import { CAMPAIGN_STATUS as STATUS } from "@/lib/email/status"
import { ChevronLeft } from "lucide-react"

export const maxDuration = 300

export default async function CampaignPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const campaign = await getCampaign(id)
  if (!campaign) notFound()

  const editable = campaign.status === "DRAFT" || campaign.status === "FAILED"
  const back = (
    <Link href="/emails" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors">
      <ChevronLeft className="w-4 h-4" /> Voltar para campanhas
    </Link>
  )

  if (editable) {
    const [{ cities }, { configured }] = await Promise.all([getAudienceOptions(), getEmailStats()])
    return (
      <div className="flex flex-col flex-1">
        <Header title={campaign.name} />
        <main className="flex-1 p-6 space-y-5 overflow-auto">
          <div className="flex items-center justify-between">
            {back}
            <CampaignActions id={campaign.id} canDelete />
          </div>
          {campaign.status === "FAILED" && (
            <p className="text-sm text-destructive">O último envio falhou. Confira a configuração do Resend e tente de novo.</p>
          )}
          <CampaignEditor
            campaignId={campaign.id}
            cities={cities}
            configured={configured}
            initial={{
              name: campaign.name,
              subject: campaign.subject,
              preheader: campaign.preheader ?? "",
              heading: campaign.heading ?? "",
              body: campaign.body,
              imageUrl: campaign.imageUrl ?? "",
              ctaText: campaign.ctaText ?? "",
              ctaUrl: campaign.ctaUrl ?? "",
              audience: (campaign.audience ?? {}) as Audience,
            }}
          />
        </main>
      </div>
    )
  }

  const sends = await getCampaignSends(id)
  const st = STATUS[campaign.status]
  const html = renderEmail(campaign, { name: "Maria Silva", unsubscribeUrl: "#" })

  return (
    <div className="flex flex-col flex-1">
      <Header title={campaign.name} />
      <main className="flex-1 p-6 space-y-5 overflow-auto">
        <div className="flex items-center justify-between">
          {back}
          <CampaignActions id={campaign.id} />
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          <div className="space-y-5">
            <Card>
              <CardContent className="p-5 space-y-2">
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-semibold">{campaign.subject}</h2>
                  <Badge variant={st.variant}>{st.label}</Badge>
                </div>
                <p className="text-sm text-muted-foreground">
                  {campaign.sentAt ? `Enviada em ${formatDateTime(campaign.sentAt)}` : "Envio em andamento…"}
                </p>
                <div className="flex gap-6 pt-2">
                  <div><p className="text-xs text-muted-foreground">Enviados</p><p className="text-2xl font-bold">{campaign.sentCount}</p></div>
                  <div><p className="text-xs text-muted-foreground">Falhas</p><p className="text-2xl font-bold">{campaign.failCount}</p></div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle className="text-sm">Destinatárias ({sends.length})</CardTitle></CardHeader>
              <CardContent className="p-0 divide-y max-h-[520px] overflow-auto">
                {sends.map((s) => (
                  <div key={s.id} className="flex items-center justify-between gap-3 px-4 py-2 text-sm">
                    <div className="min-w-0">
                      {s.customer ? (
                        <Link href={`/customers/${s.customer.id}`} className="font-medium hover:underline">{s.customer.name}</Link>
                      ) : <span className="font-medium">—</span>}
                      <p className="text-xs text-muted-foreground truncate">{s.email}</p>
                      {s.error && <p className="text-xs text-destructive truncate">{s.error}</p>}
                    </div>
                    <Badge variant={s.status === "sent" ? "success" : "destructive"}>{s.status === "sent" ? "Enviado" : "Falhou"}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          <iframe title="Email enviado" srcDoc={html} sandbox="" className="w-full h-[760px] rounded-lg border bg-white" />
        </div>
      </main>
    </div>
  )
}
