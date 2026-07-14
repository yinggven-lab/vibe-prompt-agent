"use client";

import { useEffect } from "react";
import { useAppStore } from "@/store/useAppStore";

export function StoreHydrator({ children }: { children: React.ReactNode }) {
  const hydrate = useAppStore((s) => s.hydrate);
  const hydrated = useAppStore((s) => s.hydrated);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  if (!hydrated) {
    return (
      <div className="flex h-full items-center justify-center text-fg-muted">
        <p className="font-[family-name:var(--font-display)] text-2xl tracking-tight animate-soft-in">
          Vibe Prompt
        </p>
      </div>
    );
  }

  return <>{children}</>;
}
