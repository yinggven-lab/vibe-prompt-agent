"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { StoreHydrator } from "@/components/StoreHydrator";
import { useAppStore } from "@/store/useAppStore";

function RedirectUi() {
  const router = useRouter();
  const hydrated = useAppStore((s) => s.hydrated);
  useEffect(() => {
    if (hydrated) router.replace("/w/ws_builtin_ui");
  }, [hydrated, router]);
  return (
    <div className="flex h-full items-center justify-center text-fg-muted text-sm">
      跳转到 UI 工作站…
    </div>
  );
}

export default function UiRedirectPage() {
  return (
    <StoreHydrator>
      <RedirectUi />
    </StoreHydrator>
  );
}
