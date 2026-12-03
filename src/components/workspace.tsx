"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import Library from "./library";
import SearchPanel from "./search-panel";
import ChatPanel from "./chat-panel";
import WorkspaceShell from "./workspace-shell";
import ResearchViews from "./research-views";
 
export default function Workspace() {
  const [selected, setSelected] = useState<string[]>([]);
  const scope = selected.join(",");
  return (
        <WorkspaceShell
          title="Research your documents"
          description="Find passages or ask for an answer you can verify in the PDF."
          library={<Library selected={selected} onSelect={setSelected}
            onIndex={async (id) => {
              await api(`documents/${id}/index`, { method: "POST" });
            }}
          />}
        >
          <ResearchViews
            search={<SearchPanel key={`search:${scope}`} ids={selected} />}
            answer={<ChatPanel key={`chat:${scope}`} ids={selected} />}
          />
        </WorkspaceShell>
  );
}
