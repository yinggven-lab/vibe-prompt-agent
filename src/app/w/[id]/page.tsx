"use client";

import { use } from "react";
import { StoreHydrator } from "@/components/StoreHydrator";
import { AppShell } from "@/components/layout/AppShell";

export default function WorkstationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  return (
    <StoreHydrator>
      <AppShell workstationId={id} />
    </StoreHydrator>
  );
}
