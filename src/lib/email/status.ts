export const CAMPAIGN_STATUS: Record<string, { label: string; variant: "secondary" | "success" | "warning" | "destructive" }> = {
  DRAFT: { label: "Rascunho", variant: "secondary" },
  SENDING: { label: "Enviando", variant: "warning" },
  SENT: { label: "Enviada", variant: "success" },
  FAILED: { label: "Falhou", variant: "destructive" },
}
