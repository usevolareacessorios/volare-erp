import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"

const PUBLIC_ROUTES = ["/login", "/reset-password"]

// Routes accessible only by specific roles
const ROLE_ROUTES: Record<string, string[]> = {
  "/settings/users": ["ADMIN"],
  "/finance": ["ADMIN", "FINANCE"],
  "/patrocinado": ["ADMIN", "FINANCE"],
  "/purchases": ["ADMIN", "MANAGER"],
  "/suppliers": ["ADMIN", "MANAGER"],
  "/products": ["ADMIN", "MANAGER"],
  "/inventory": ["ADMIN", "MANAGER"],
  "/pos": ["ADMIN", "MANAGER", "SALES"],
  "/customers": ["ADMIN", "MANAGER", "SALES"],
  "/emails": ["ADMIN", "MANAGER"],
  "/sales": ["ADMIN", "MANAGER", "SALES", "FINANCE"],
}

// Páginas abertas para quem não tem login (ex.: link de descadastro nos emails)
const OPEN_ROUTES = ["/descadastrar"]

export async function proxy(request: NextRequest) {
  if (OPEN_ROUTES.includes(request.nextUrl.pathname)) return NextResponse.next()

  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          )
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const {
    data: { user },
  } = await supabase.auth.getUser()

  const pathname = request.nextUrl.pathname

  if (PUBLIC_ROUTES.includes(pathname)) {
    if (user) {
      return NextResponse.redirect(new URL("/", request.url))
    }
    return supabaseResponse
  }

  if (!user) {
    return NextResponse.redirect(new URL("/login", request.url))
  }

  // Check role-based access
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single()

  const userRole = profile?.role ?? "SALES"

  for (const [route, allowedRoles] of Object.entries(ROLE_ROUTES)) {
    if (pathname.startsWith(route) && !allowedRoles.includes(userRole)) {
      return NextResponse.redirect(new URL("/", request.url))
    }
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
}
