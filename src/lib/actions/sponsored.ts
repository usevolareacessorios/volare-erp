"use server"

import { revalidatePath } from "next/cache"
import { prisma } from "@/lib/prisma"
import { setSponsored } from "@/lib/sponsored"
import { createClient } from "@/lib/supabase/server"

/** Grava o total investido em patrocinado no mês ("2026-12"). Zero apaga. */
export async function saveSponsoredMonth(month: string, amount: number): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: "Entre de novo no ERP para salvar." }
  const me = await prisma.profile.findUnique({ where: { id: user.id } })
  if (me?.role !== "ADMIN" && me?.role !== "FINANCE") return { error: "Sem permissão." }

  const result = await prisma.$transaction((tx) => setSponsored(tx, month, amount))
  if (result.error) return { error: result.error }

  revalidatePath("/patrocinado")
  revalidatePath("/finance")
  revalidatePath("/dre")
  return {}
}
