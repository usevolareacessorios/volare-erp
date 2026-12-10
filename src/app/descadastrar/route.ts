import { prisma } from "@/lib/prisma"
import { verifyUnsubscribe } from "@/lib/email/resend"

// Link de descadastro dos emails de campanha. Público (liberado no proxy).
// GET mostra a confirmação; POST efetiva (também usado pelo botão
// "cancelar inscrição" do Gmail via List-Unsubscribe-Post).

function page(title: string, message: string, form?: string) {
  const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Volare</title></head>
<body style="margin:0;background:#fdf9f0;font-family:Helvetica,Arial,sans-serif;color:#3a2a2e;">
<div style="max-width:440px;margin:80px auto;padding:36px;background:#fff;border-radius:12px;text-align:center;">
<div style="font-family:Georgia,serif;font-size:24px;letter-spacing:0.28em;color:#8c1a3c;">VOLARE</div>
<h1 style="font-family:Georgia,serif;font-weight:normal;font-size:22px;margin:28px 0 12px;">${title}</h1>
<p style="font-size:15px;line-height:1.6;color:#6a5a5e;margin:0;">${message}</p>
${form ?? ""}
</div></body></html>`
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } })
}

function params(request: Request) {
  const url = new URL(request.url)
  return { c: url.searchParams.get("c") ?? "", t: url.searchParams.get("t") ?? "" }
}

const invalid = () => page("Link inválido", "Este link de descadastro não é válido ou expirou.")

export async function GET(request: Request) {
  const { c, t } = params(request)
  if (!c || !t || !verifyUnsubscribe(c, t)) return invalid()
  const action = `/descadastrar?c=${encodeURIComponent(c)}&t=${encodeURIComponent(t)}`
  return page(
    "Deixar de receber emails?",
    "Você não vai mais receber nossas novidades e promoções por email.",
    `<form method="post" action="${action}" style="margin-top:28px;"><button type="submit" style="background:#8c1a3c;color:#fff;border:0;border-radius:999px;padding:12px 28px;font-size:14px;cursor:pointer;">Confirmar descadastro</button></form>`
  )
}

export async function POST(request: Request) {
  const { c, t } = params(request)
  if (!c || !t || !verifyUnsubscribe(c, t)) return invalid()
  await prisma.customer.updateMany({ where: { id: c }, data: { emailOptOut: true } })
  return page("Pronto!", "Você foi descadastrada da nossa lista de emails. Sentiremos sua falta 💛")
}
