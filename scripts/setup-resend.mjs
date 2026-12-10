// Configura o Resend no .env.local sem a chave aparecer na tela.
// Uso: node scripts/setup-resend.mjs
import { readFileSync, writeFileSync, existsSync } from "node:fs"
import readline from "node:readline"

function ask(question, { hidden = false } = {}) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true })
    if (hidden) {
      rl._writeToOutput = (s) => {
        if (s.includes(question)) rl.output.write(s)
        else rl.output.write("*")
      }
    }
    rl.question(question, (answer) => {
      rl.close()
      if (hidden) process.stdout.write("\n")
      resolve(answer.trim())
    })
  })
}

const key = await ask("Cole a API key do Resend (começa com re_) e aperte Enter: ", { hidden: true })
if (!key.startsWith("re_")) {
  console.error("✗ Isso não parece uma chave do Resend (deveria começar com re_).")
  process.exit(1)
}

// Confere a chave e o domínio
const res = await fetch("https://api.resend.com/domains", { headers: { Authorization: `Bearer ${key}` } })
if (res.status === 401 || res.status === 403) {
  const body = await res.json().catch(() => ({}))
  // Chave só de envio não pode listar domínios — tudo bem
  if (!String(body.message ?? "").toLowerCase().includes("restricted")) {
    console.error("✗ O Resend recusou a chave:", body.message ?? res.status)
    process.exit(1)
  }
  console.log("✓ Chave aceita (chave só de envio).")
} else if (res.ok) {
  const { data = [] } = await res.json()
  const d = data.find((x) => x.name === "usevolare.com")
  console.log(d ? `✓ Chave aceita. Domínio usevolare.com: ${d.status}` : "✓ Chave aceita (domínio usevolare.com não encontrado nesta conta!)")
}

const replyTo = await ask("Email para receber as respostas das clientes (Enter para pular): ")

const file = ".env.local"
let env = existsSync(file) ? readFileSync(file, "utf8") : ""
const vars = {
  RESEND_API_KEY: key,
  EMAIL_FROM: '"Volare <contato@usevolare.com>"',
  APP_URL: "https://erp.usevolare.com",
  ...(replyTo ? { EMAIL_REPLY_TO: replyTo } : {}),
}
for (const [k, v] of Object.entries(vars)) {
  const line = `${k}=${v}`
  const re = new RegExp(`^${k}=.*$`, "m")
  env = re.test(env) ? env.replace(re, line) : `${env.replace(/\n*$/, "\n")}${env.includes("# Resend") ? "" : "\n# Resend\n"}${line}\n`
}
writeFileSync(file, env)
console.log("✓ .env.local atualizado. Reinicie o servidor do ERP para valer.")
