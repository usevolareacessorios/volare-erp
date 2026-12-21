// Redefine a senha de um usuário do ERP direto no Supabase (usa a service role key do .env.local).
// Uso: node --env-file=.env.local scripts/reset-password.mjs
import { createClient } from "@supabase/supabase-js"
import readline from "node:readline"

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !key) {
  console.error("Faltam NEXT_PUBLIC_SUPABASE_URL ou SUPABASE_SERVICE_ROLE_KEY no .env.local")
  process.exit(1)
}

function ask(question, hidden = false) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true })
    if (hidden) {
      rl._writeToOutput = (s) => {
        if (s.includes(question)) rl.output.write(s)
        else if (s !== "\r\n" && s !== "\n") rl.output.write("*")
      }
    }
    rl.question(question, (answer) => {
      rl.close()
      if (hidden) process.stdout.write("\n")
      resolve(answer.trim())
    })
  })
}

const supabase = createClient(url, key, { auth: { persistSession: false } })

const { data, error } = await supabase.auth.admin.listUsers({ perPage: 1000 })
if (error) {
  console.error("Erro ao listar usuários:", error.message)
  process.exit(1)
}
console.log("\nUsuários cadastrados:")
for (const u of data.users) console.log("  -", u.email)
console.log()

const email = (await ask("E-mail do usuário: ")).toLowerCase()
const user = data.users.find((u) => u.email?.toLowerCase() === email)
if (!user) {
  const ok = (await ask(`Não existe usuário com ${email}. Criar agora? (s/n): `)).toLowerCase()
  if (ok !== "s") process.exit(1)
}

const pass1 = await ask("Nova senha (mín. 6 caracteres): ", true)
const pass2 = await ask("Repita a nova senha: ", true)
if (pass1 !== pass2) {
  console.error("As senhas não conferem.")
  process.exit(1)
}
if (pass1.length < 6) {
  console.error("Senha muito curta.")
  process.exit(1)
}

if (!user) {
  const { error: createError } = await supabase.auth.admin.createUser({ email, password: pass1, email_confirm: true })
  if (createError) {
    console.error("Erro ao criar o usuário:", createError.message)
    process.exit(1)
  }
  console.log(`\nUsuário ${email} criado. Já pode entrar em /login.`)
  process.exit(0)
}

const { error: updError } = await supabase.auth.admin.updateUserById(user.id, { password: pass1 })
if (updError) {
  console.error("Erro ao atualizar a senha:", updError.message)
  process.exit(1)
}
console.log(`\nSenha de ${user.email} atualizada. Já pode entrar em /login.`)
