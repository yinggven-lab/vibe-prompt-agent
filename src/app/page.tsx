"use client";

import { StoreHydrator } from "@/components/StoreHydrator";
import { AppShell } from "@/components/layout/AppShell";

export default function HomePage() {
  return (
    <StoreHydrator>
      <AppShell />
    </StoreHydrator>
  );
}
