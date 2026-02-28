"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/core/ui/button";
import { logger } from "@/core/utils/logger";

/**
 * Logout button that calls the server logout API and redirects to login.
 * Falls back to redirect even on network failure to clear client state.
 */
export function LogoutButton() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);

  const handleLogout = async () => {
    setIsLoading(true);
    try {
      const logoutResponse = await fetch("/api/auth/logout", {
        method: "POST",
      });
      if (!logoutResponse.ok) {
        logger.warn("Logout API returned non-OK status", {
          status: logoutResponse.status,
        });
      }
    } catch (error) {
      logger.error("Logout request failed", { error });
    } finally {
      router.push("/login");
      router.refresh();
      setIsLoading(false);
    }
  };

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={handleLogout}
      disabled={isLoading}
    >
      {isLoading ? "로그아웃 중..." : "로그아웃"}
    </Button>
  );
}
