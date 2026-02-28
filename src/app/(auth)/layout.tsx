import { redirect } from "next/navigation";
import { requireAuth } from "@/core/auth/auth-session";
import { AppShell } from "@/core/ui/layout/app-shell";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  try {
    await requireAuth();
  } catch {
    redirect("/login");
  }

  return <AppShell>{children}</AppShell>;
}
