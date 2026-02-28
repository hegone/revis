import Link from "next/link";
import { LogoutButton } from "@/features/auth/ui/components/logout-button";

export const dynamic = "force-dynamic";

export default function AuthLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="min-h-screen bg-background">
      <header className="flex items-center justify-between border-b border-border px-6 py-3">
        <Link
          href="/dashboard"
          className="font-display text-lg tracking-tight text-foreground"
        >
          Revis
        </Link>
        <LogoutButton />
      </header>
      <main>{children}</main>
    </div>
  );
}
