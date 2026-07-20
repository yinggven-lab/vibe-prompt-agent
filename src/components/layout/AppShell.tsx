"use client";

import { ConversationList } from "@/components/sidebar/ConversationList";
import { ChatArea } from "@/components/chat/ChatArea";
import { BriefPanel } from "@/components/brief/BriefPanel";

export function AppShell({ workstationId }: { workstationId: string }) {
  return (
    <div className="flex h-full min-h-0 animate-soft-in">
      <ConversationList workstationId={workstationId} />
      <ChatArea workstationId={workstationId} />
      <BriefPanel workstationId={workstationId} />
    </div>
  );
}
