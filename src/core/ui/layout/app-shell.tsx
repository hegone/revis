import { Sidebar } from "@/core/ui/layout/sidebar";
import { Header } from "@/core/ui/layout/header";
import { SidebarProvider } from "@/core/ui/layout/sidebar-context";
import { ToastProvider } from "@/core/ui/toast";

interface AppShellProps {
  children: React.ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  return (
    <ToastProvider>
      <SidebarProvider>
        <div className="flex min-h-screen bg-background font-sans">
          <Sidebar />
          <div className="flex min-w-0 flex-1 flex-col">
            <Header />
            {children}
          </div>
        </div>
      </SidebarProvider>
    </ToastProvider>
  );
}
