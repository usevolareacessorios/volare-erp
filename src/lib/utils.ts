import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatCurrency(value: number | string | { toString(): string } | null | undefined): string {
  const num = Number(value ?? 0)
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(num)
}

/** Lê valores digitados: "1.234,56", "59,5", "59.5" e "1.234" (mil duzentos e trinta e quatro). */
export function parseMoney(value: string): number {
  const clean = value.replace(/\s|R\$/g, "")
  const normalized = clean.includes(",") || /^\d{1,3}(\.\d{3})+$/.test(clean)
    ? clean.replace(/\./g, "").replace(",", ".")
    : clean
  const n = parseFloat(normalized)
  return Number.isFinite(n) ? n : 0
}

/** 59.5 -> "59,50", para preencher campos de valor. */
export function moneyInput(value: number): string {
  return value.toFixed(2).replace(".", ",")
}

export function formatDate(date: Date | string | null | undefined): string {
  if (!date) return "—"
  return new Intl.DateTimeFormat("pt-BR").format(new Date(date))
}

export function formatDateTime(date: Date | string | null | undefined): string {
  if (!date) return "—"
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(date))
}

export function generateSku(categoryName: string, sequence: number): string {
  const prefix = categoryName
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/[^A-Z]/g, "")
    .slice(0, 3)
    .padEnd(3, "X")
  return `VL-${prefix}-${String(sequence).padStart(4, "0")}`
}
