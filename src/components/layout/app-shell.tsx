"use client";

import { AnimatePresence, motion } from "framer-motion";
import type { ReactNode } from "react";
import { useEffect } from "react";

import { AppOverlays } from "@/components/layout/app-overlays";
import { MobileNavigation, Sidebar } from "@/components/layout/sidebar";
import { TopBar } from "@/components/layout/top-bar";
import type { Profile } from "@/features/profile/types";
import { useAppStore } from "@/stores/use-app-store";

type AppShellProps = {
  children: ReactNode;
  userEmail?: string | null;
  profile?: Profile | null;
};

export function AppShell({ children, userEmail, profile }: AppShellProps) {
  const openPanel = useAppStore((state) => state.openPanel);
  const closePanel = useAppStore((state) => state.closePanel);
  const closeModal = useAppStore((state) => state.closeModal);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      const isCommandK =
        (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k";

      if (isCommandK) {
        event.preventDefault();
        openPanel("command");
      }

      if (event.key === "Escape") {
        closePanel();
        closeModal();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [closeModal, closePanel, openPanel]);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="flex min-h-screen">
        <Sidebar profile={profile} />
        <div className="flex min-w-0 flex-1 flex-col">
          <TopBar userEmail={userEmail} profile={profile} />
          <main className="flex-1 px-4 pb-32 pt-3 sm:px-7 sm:pt-4 lg:px-10 lg:pb-14 lg:pt-5 xl:px-12">
            <AnimatePresence mode="wait">
              <motion.div
                key="app-content"
                className="mx-auto w-full max-w-[1200px]"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              >
                {children}
              </motion.div>
            </AnimatePresence>
          </main>
        </div>
      </div>

      <MobileNavigation />
      <AppOverlays userEmail={userEmail} profile={profile} />
    </div>
  );
}
