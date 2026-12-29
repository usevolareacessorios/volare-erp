"use client"

import { useState, useTransition } from "react"
import { Loader2, Pencil, Save, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { saveSponsoredMonth } from "@/lib/actions/sponsored"
import { formatCurrency, moneyInput, parseMoney } from "@/lib/utils"

type Item = { month: string; amount: number }

const MONTHS = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"]
const monthLabel = (m: string) => `${MONTHS[Number(m.slice(5)) - 1]} de ${m.slice(0, 4)}`

export function SponsoredMonths({ items, currentMonth }: { items: Item[]; currentMonth: string }) {
  const amountOf = (m: string) => {
    const item = items.find((i) => i.month === m)
    return item ? moneyInput(item.amount) : ""
  }
  const [year, setYear] = useState(currentMonth.slice(0, 4))
  const [monthNumber, setMonthNumber] = useState(currentMonth.slice(5))
  const [amount, setAmount] = useState(() => amountOf(currentMonth))
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null)
  const [pending, startTransition] = useTransition()

  const month = `${year}-${monthNumber}`
  const existing = items.some((i) => i.month === month)
  const thisYear = Number(currentMonth.slice(0, 4))
  const years = [...new Set([thisYear + 1, thisYear, thisYear - 1, thisYear - 2, Number(year), ...items.map((i) => Number(i.month.slice(0, 4)))])].sort((a, b) => b - a)

  function select(m: string) {
    setYear(m.slice(0, 4))
    setMonthNumber(m.slice(5))
    setAmount(amountOf(m))
    setMessage(null)
  }

  function save(target: string, value: number, done: string) {
    setMessage(null)
    startTransition(async () => {
      try {
        const result = await saveSponsoredMonth(target, value)
        if (result.error) return setMessage({ text: result.error, error: true })
        if (value === 0 && target === month) setAmount("")
        setMessage({ text: done })
      } catch {
        setMessage({ text: "Não foi possível salvar. Tente de novo.", error: true })
      }
    })
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const value = parseMoney(amount)
    if (value <= 0) return setMessage({ text: "Digite quanto foi investido.", error: true })
    save(month, value, `${monthLabel(month)} salvo.`)
  }

  function handleDelete(item: Item) {
    if (!confirm(`Apagar o patrocinado de ${monthLabel(item.month)}? Ele também sai do Financeiro.`)) return
    save(item.month, 0, `${monthLabel(item.month)} apagado.`)
  }

  const selectClass = "h-9 w-full rounded-md border border-input bg-background px-3 text-sm"

  return (
    <div className="max-w-2xl space-y-5">
      <Card>
        <CardContent className="p-4">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="sponsored-month">Mês</Label>
                <select id="sponsored-month" className={selectClass} value={monthNumber} disabled={pending} onChange={(e) => select(`${year}-${e.target.value}`)}>
                  {MONTHS.map((name, i) => <option key={name} value={String(i + 1).padStart(2, "0")}>{name}</option>)}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="sponsored-year">Ano</Label>
                <select id="sponsored-year" className={selectClass} value={year} disabled={pending} onChange={(e) => select(`${e.target.value}-${monthNumber}`)}>
                  {years.map((y) => <option key={y} value={y}>{y}</option>)}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="sponsored-amount">Total investido (R$)</Label>
                <Input id="sponsored-amount" inputMode="decimal" placeholder="0,00" value={amount} disabled={pending} onChange={(e) => setAmount(e.target.value)} />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" size="sm" disabled={pending}>
                {pending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                {existing ? "Atualizar" : "Salvar"}
              </Button>
              {message && <p role="status" className={message.error ? "text-sm text-destructive" : "text-sm text-emerald-600"}>{message.text}</p>}
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0 divide-y divide-border">
          {items.length === 0 && <p className="p-6 text-center text-sm text-muted-foreground">Nenhum mês registrado ainda.</p>}
          {items.map((item) => (
            <div key={item.month} className="flex items-center gap-2 px-4 py-3">
              <span className="flex-1 text-sm">{monthLabel(item.month)}</span>
              <span className="text-sm font-semibold">{formatCurrency(item.amount)}</span>
              <Button type="button" variant="ghost" size="icon" disabled={pending} aria-label={`Editar ${monthLabel(item.month)}`} onClick={() => select(item.month)}>
                <Pencil className="w-4 h-4" />
              </Button>
              <Button type="button" variant="ghost" size="icon" disabled={pending} aria-label={`Apagar ${monthLabel(item.month)}`} onClick={() => handleDelete(item)}>
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}
