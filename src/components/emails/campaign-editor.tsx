"use client"

import { useEffect, useRef, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from "@/components/ui/dialog"
import {
  saveCampaign, sendCampaign, sendTestEmail, countAudience, previewCampaignHtml,
  type Audience, type CampaignInput,
} from "@/lib/actions/email-campaigns"
import { Loader2, Save, Send, FlaskConical, Users, AlertTriangle } from "lucide-react"

const MONTHS = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"]

const fieldClass =
  "flex w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

type Props = {
  campaignId?: string
  initial?: Partial<CampaignInput>
  cities: string[]
  configured: boolean
}

export function CampaignEditor({ campaignId, initial, cities, configured }: Props) {
  const router = useRouter()
  const [id, setId] = useState(campaignId ?? null)
  const [form, setForm] = useState<CampaignInput>({
    name: "", subject: "", preheader: "", heading: "", body: "",
    imageUrl: "", ctaText: "Ver novidades", ctaUrl: "https://usevolare.com",
    ...initial,
    audience: { ...(initial?.audience ?? {}) },
  })
  const audience = (form.audience ?? {}) as Audience

  const [message, setMessage] = useState<{ type: "ok" | "error"; text: string } | null>(null)
  const [saving, startSave] = useTransition()
  const [testing, startTest] = useTransition()
  const [sending, startSend] = useTransition()
  const [testTo, setTestTo] = useState("")
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [count, setCount] = useState<{ count: number; sample: string[] } | null>(null)
  const [previewHtml, setPreviewHtml] = useState("")

  function set<K extends keyof CampaignInput>(key: K, value: CampaignInput[K]) {
    setForm((f) => ({ ...f, [key]: value }))
  }
  function setAud(patch: Partial<Audience>) {
    setForm((f) => ({ ...f, audience: { ...(f.audience ?? {}), ...patch } }))
  }

  // Contagem do público (ao vivo)
  const audienceKey = JSON.stringify(audience)
  useEffect(() => {
    let alive = true
    const t = setTimeout(async () => {
      const r = await countAudience(audience)
      if (alive) setCount(r)
    }, 300)
    return () => { alive = false; clearTimeout(t) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [audienceKey])

  // Prévia do email (ao vivo)
  const contentKey = JSON.stringify([form.preheader, form.heading, form.body, form.imageUrl, form.ctaText, form.ctaUrl])
  const previewTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => {
    if (previewTimer.current) clearTimeout(previewTimer.current)
    previewTimer.current = setTimeout(async () => {
      setPreviewHtml(await previewCampaignHtml(form))
    }, 400)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contentKey])

  async function persist() {
    const r = await saveCampaign(id, form)
    if ("error" in r && r.error) {
      setMessage({ type: "error", text: r.error })
      return null
    }
    const newId = r.data!.id
    if (!id) {
      setId(newId)
      router.replace(`/emails/${newId}`)
    }
    return newId
  }

  function onSave() {
    setMessage(null)
    startSave(async () => {
      if (await persist()) setMessage({ type: "ok", text: "Rascunho salvo." })
    })
  }

  function onTest() {
    setMessage(null)
    startTest(async () => {
      const r = await sendTestEmail(form, testTo)
      setMessage("error" in r && r.error
        ? { type: "error", text: r.error }
        : { type: "ok", text: `Email de teste enviado para ${testTo}.` })
    })
  }

  function onSend() {
    setMessage(null)
    startSend(async () => {
      const savedId = await persist()
      if (!savedId) { setConfirmOpen(false); return }
      const r = await sendCampaign(savedId)
      setConfirmOpen(false)
      if ("error" in r && r.error) {
        setMessage({ type: "error", text: r.error })
        return
      }
      router.push(`/emails/${savedId}`)
      router.refresh()
    })
  }

  const recipients = count?.count ?? 0

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-5">
      {/* Coluna esquerda: formulário */}
      <div className="space-y-5">
        {!configured && (
          <div className="flex gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-900/20 dark:text-amber-300">
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>O Resend ainda não está configurado. Você pode montar e salvar campanhas, mas o envio só funciona depois de configurar <code>RESEND_API_KEY</code> e <code>EMAIL_FROM</code>.</span>
          </div>
        )}

        <Card>
          <CardHeader><CardTitle className="text-sm">Conteúdo</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <Field label="Nome da campanha (só aparece aqui no ERP)">
              <Input value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="Ex.: Lançamento coleção verão" />
            </Field>
            <Field label="Assunto *" hint="Use {primeiro_nome} para personalizar. Ex.: {primeiro_nome}, chegou a coleção nova ✨">
              <Input value={form.subject} onChange={(e) => set("subject", e.target.value)} />
            </Field>
            <Field label="Pré-cabeçalho" hint="Texto curtinho que aparece ao lado do assunto na caixa de entrada.">
              <Input value={form.preheader ?? ""} onChange={(e) => set("preheader", e.target.value)} />
            </Field>
            <Field label="Imagem de destaque (link)" hint="Cole o link de uma imagem (ex.: da loja ou do Supabase). Largura ideal: 1200px.">
              <Input value={form.imageUrl ?? ""} onChange={(e) => set("imageUrl", e.target.value)} placeholder="https://..." />
            </Field>
            <Field label="Título">
              <Input value={form.heading ?? ""} onChange={(e) => set("heading", e.target.value)} placeholder="Ex.: Oi, {primeiro_nome}!" />
            </Field>
            <Field label="Texto *" hint="Deixe uma linha em branco para começar um novo parágrafo.">
              <textarea
                rows={8}
                value={form.body}
                onChange={(e) => set("body", e.target.value)}
                className={`${fieldClass} resize-y`}
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Texto do botão">
                <Input value={form.ctaText ?? ""} onChange={(e) => set("ctaText", e.target.value)} />
              </Field>
              <Field label="Link do botão">
                <Input value={form.ctaUrl ?? ""} onChange={(e) => set("ctaUrl", e.target.value)} placeholder="https://usevolare.com" />
              </Field>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-sm">Para quem enviar</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <label className="flex items-center gap-2 cursor-pointer">
              <Checkbox checked={!!audience.vipOnly} onCheckedChange={(v) => setAud({ vipOnly: !!v })} />
              <span className="text-sm">Somente clientes VIP</span>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Aniversariantes do mês">
                <select
                  className={`${fieldClass} h-9`}
                  value={audience.birthdayMonth ?? ""}
                  onChange={(e) => setAud({ birthdayMonth: e.target.value ? Number(e.target.value) : null })}
                >
                  <option value="">Qualquer mês</option>
                  {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
                </select>
              </Field>
              <Field label="Cidade">
                <select className={`${fieldClass} h-9`} value={audience.city ?? ""} onChange={(e) => setAud({ city: e.target.value })}>
                  <option value="">Todas</option>
                  {cities.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </Field>
              <Field label="Comprou nos últimos (dias)">
                <Input
                  type="number" min={1} placeholder="—"
                  value={audience.boughtWithinDays ?? ""}
                  onChange={(e) => setAud({ boughtWithinDays: e.target.value ? Number(e.target.value) : null })}
                />
              </Field>
              <Field label="Sem comprar há mais de (dias)">
                <Input
                  type="number" min={1} placeholder="—"
                  value={audience.notBoughtForDays ?? ""}
                  onChange={(e) => setAud({ notBoughtForDays: e.target.value ? Number(e.target.value) : null })}
                />
              </Field>
            </div>
            <div className="flex items-center gap-2 rounded-lg bg-[var(--color-gold-50)] border border-[var(--color-gold-200)] p-3 text-sm">
              <Users className="w-4 h-4 text-[var(--color-gold-600)] shrink-0" />
              {count === null ? (
                <span className="text-muted-foreground">Calculando…</span>
              ) : (
                <span>
                  <strong>{recipients}</strong> {recipients === 1 ? "cliente vai" : "clientes vão"} receber
                  {count.sample.length > 0 && (
                    <span className="text-muted-foreground"> · {count.sample.join(", ")}{recipients > count.sample.length ? "…" : ""}</span>
                  )}
                </span>
              )}
            </div>
            <p className="text-xs text-muted-foreground">Só entram clientes ativas, com email cadastrado e que não pediram descadastro.</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-sm">Enviar</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-2">
              <Input type="email" value={testTo} onChange={(e) => setTestTo(e.target.value)} placeholder="seu@email.com" />
              <Button type="button" variant="outline" onClick={onTest} disabled={testing || !testTo}>
                {testing ? <Loader2 className="animate-spin" /> : <FlaskConical />} Enviar teste
              </Button>
            </div>

            {message && (
              <p className={`text-sm ${message.type === "error" ? "text-destructive" : "text-emerald-600"}`}>{message.text}</p>
            )}

            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" onClick={onSave} disabled={saving}>
                {saving ? <Loader2 className="animate-spin" /> : <Save />} Salvar rascunho
              </Button>
              <Button type="button" onClick={() => setConfirmOpen(true)} disabled={recipients === 0 || !configured}>
                <Send /> Enviar campanha
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Coluna direita: prévia */}
      <div className="xl:sticky xl:top-0 self-start space-y-2">
        <div className="rounded-lg border bg-card px-4 py-3 text-sm">
          <p className="font-medium truncate">{form.subject || "Assunto do email"}</p>
          <p className="text-muted-foreground truncate text-xs">{form.preheader || "Pré-cabeçalho"}</p>
        </div>
        <iframe
          title="Prévia do email"
          srcDoc={previewHtml}
          sandbox=""
          className="w-full h-[760px] rounded-lg border bg-white"
        />
        <p className="text-xs text-muted-foreground">Prévia com o nome “Maria Silva”.</p>
      </div>

      <Dialog open={confirmOpen} onOpenChange={(o) => !sending && setConfirmOpen(o)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Enviar campanha?</DialogTitle>
            <DialogDescription>
              O email “{form.subject}” será enviado agora para <strong>{recipients}</strong> {recipients === 1 ? "cliente" : "clientes"}. Isso não pode ser desfeito.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setConfirmOpen(false)} disabled={sending}>Cancelar</Button>
            <Button onClick={onSend} disabled={sending}>
              {sending ? <Loader2 className="animate-spin" /> : <Send />} {sending ? "Enviando…" : "Confirmar envio"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
