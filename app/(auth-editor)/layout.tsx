import { redirect } from "next/navigation";
import { requireAuth } from "@/core/auth/auth-session";
import { logger } from "@/core/utils/logger";
import { ToastProvider } from "@/core/ui/toast";

export const dynamic = "force-dynamic";

export default async function AuthEditorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  try {
    await requireAuth();
  } catch (error: unknown) {
    logger.warn("auth_editor_layout.auth_check_failed", undefined, error);
    redirect("/login");
  }

  return <ToastProvider>{children}</ToastProvider>;
}
