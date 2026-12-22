import { Sidebar } from "@/components/layout/sidebar"

// Telas do ERP leem o banco a cada acesso. Sem isso o Next gera produtos, estoque
// e PDV no build e eles ficam desatualizados até alguma ação chamar revalidatePath.
export const dynamic = "force-dynamic"

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        {children}
      </div>
    </div>
  )
}
