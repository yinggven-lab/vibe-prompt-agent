"use client";

import { StoreHydrator } from "@/components/StoreHydrator";
import { WorkstationHub } from "@/components/hub/WorkstationHub";

export default function HomePage() {
  return (
    <StoreHydrator>
      <WorkstationHub />
    </StoreHydrator>
  );
}
