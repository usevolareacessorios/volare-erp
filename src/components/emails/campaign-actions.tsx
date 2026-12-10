"use client"

import { useTransition } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { duplicateCampaign, deleteCampaign } from "@/lib/actions/email-campaigns"
import { Copy, Trash2, Loader2 } from "lucide-react"

export function CampaignActions({ id, canDelete = false }: { id: string; canDelete?: boolean }) {
  const router = useRouter()
  const [pending, start] = useTransition()

  return (
    <div className="flex gap-2">
      <Button
        variant="outline" size="sm" disabled={pending}
        onClick={() => start(async () => {
          const r = await duplicateCampaign(id)
          if ("data" in r && r.data) router.push(`/emails/${r.data.id}`)
        })}
      >
        {pending ? <Loader2 className="animate-spin" /> : <Copy />} Duplicar
      </Button>
      {canDelete && (
        <Button
          variant="ghost" size="sm" disabled={pending}
          onClick={() => {
            if (!confirm("Excluir este rascunho?")) return
            start(async () => {
              await deleteCampaign(id)
              router.push("/emails")
            })
          }}
        >
          <Trash2 /> Excluir
        </Button>
      )}
    </div>
  )
}
