"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import Library from "./library";
import SearchPanel from "./search-panel";
import WorkspaceShell from "./workspace-shell";
 
export default function Workspace() {
  const [selected, setSelected] = useState<string[]>([]);
  return (
        <WorkspaceShell
          title="Find evidence in your PDFs"
          description="Index and select PDFs to find passages by meaning."
          library={<Library selected={selected} onSelect={setSelected}
            onIndex={async (id) => {
              await api(`documents/${id}/index`, { method: "POST" });
            }}
          />}
        >
          <SearchPanel key={selected.join(",")} ids={selected} />
        </WorkspaceShell>
  );
}
