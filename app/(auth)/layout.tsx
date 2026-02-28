import { redirect } from "next/navigation";
import { requireAuth } from "@/core/auth/auth-session";
import { logger } from "@/core/utils/logger";
import { AppShell } from "@/core/ui/layout/app-shell";

export const dynamic = "force-dynamic";

export default async function AuthLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  try {
    await requireAuth();
  } catch (error: unknown) {
    logger.warn("auth_layout.auth_check_failed", undefined, error);
    redirect("/login");
  }

  return <AppShell>{children}</AppShell>;
}
