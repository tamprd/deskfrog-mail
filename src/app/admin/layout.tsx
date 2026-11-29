import Link from "next/link";
import { Logo } from "@/components/frog";
import { requireSuperAdmin } from "@/lib/superadmin";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin · Desk Frog Mail", robots: "noindex" };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireSuperAdmin();
  return (
    <div className="min-h-screen bg-soft">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3 sm:px-8">
          <Link href="/admin"><Logo size="sm" /></Link>
          <span className="pill bg-ink text-white">Admin</span>
          <span className="flex-1" />
          <span className="hidden text-xs text-muted sm:inline">{user.email}</span>
          <Link href="/app" className="text-sm font-semibold text-frog-700 hover:underline">Back to my account →</Link>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-8 sm:py-8">{children}</main>
    </div>
  );
}
