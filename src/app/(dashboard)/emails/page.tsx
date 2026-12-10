import Link from "next/link"
import { connection } from "next/server"
import { Header } from "@/components/layout/header"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { getCampaigns, getEmailStats } from "@/lib/actions/email-campaigns"
import { formatDateTime } from "@/lib/utils"
import { CAMPAIGN_STATUS as STATUS } from "@/lib/email/status"
import { Plus, Mail, AlertTriangle } from "lucide-react"

export default async function EmailsPage() {
  await connection() // sempre ler dados e config na hora (não pré-renderizar)
  const [campaigns, stats] = await Promise.all([getCampaigns(), getEmailStats()])

  return (
    <div className="flex flex-col flex-1">
      <Header title="Email marketing" />
      <main className="flex-1 p-6 space-y-5 overflow-auto">
        {!stats.configured && (
          <div className="flex gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-900/20 dark:text-amber-300">
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>Envio desativado: falta configurar o Resend (<code>RESEND_API_KEY</code> e <code>EMAIL_FROM</code>). Você já pode criar e salvar campanhas.</span>
          </div>
        )}

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Card><CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Clientes com email</p>
            <p className="text-2xl font-bold mt-1">{stats.withEmail}</p>
          </CardContent></Card>
          <Card><CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Campanhas enviadas</p>
            <p className="text-2xl font-bold mt-1">{campaigns.filter((c) => c.status === "SENT").length}</p>
          </CardContent></Card>
          <Card><CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Emails entregues ao Resend</p>
            <p className="text-2xl font-bold mt-1">{stats.sentTotal}</p>
          </CardContent></Card>
          <Card><CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Descadastradas</p>
            <p className="text-2xl font-bold mt-1">{stats.optedOut}</p>
          </CardContent></Card>
        </div>

        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">Campanhas</h2>
          <Button asChild>
            <Link href="/emails/new"><Plus className="w-4 h-4" /> Nova campanha</Link>
          </Button>
        </div>

        {campaigns.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
              <div className="p-3 rounded-full bg-[var(--color-gold-100)]">
                <Mail className="w-6 h-6 text-[var(--color-gold-600)]" />
              </div>
              <p className="font-medium">Nenhuma campanha ainda</p>
              <p className="text-sm text-muted-foreground">Crie sua primeira campanha para avisar as clientes de novidades e promoções.</p>
              <Button asChild className="mt-2">
                <Link href="/emails/new"><Plus className="w-4 h-4" /> Criar campanha</Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardContent className="p-0 divide-y">
              {campaigns.map((c) => {
                const st = STATUS[c.status]
                return (
                  <Link key={c.id} href={`/emails/${c.id}`} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-4 px-4 py-3 hover:bg-muted/40 transition-colors">
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{c.name}</p>
                      <p className="text-xs text-muted-foreground truncate">{c.subject}</p>
                    </div>
                    <p className="text-xs text-muted-foreground text-right">
                      {c.status === "SENT" || c.status === "FAILED"
                        ? `${c.sentCount} enviados${c.failCount ? ` · ${c.failCount} falhas` : ""} · ${formatDateTime(c.sentAt)}`
                        : `Editado ${formatDateTime(c.updatedAt)}`}
                    </p>
                    <Badge variant={st.variant}>{st.label}</Badge>
                  </Link>
                )
              })}
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  )
}
