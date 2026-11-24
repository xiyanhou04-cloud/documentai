"use client";
import { useState } from "react";
import Library from "./library";
import WorkspaceShell from "./workspace-shell";
 
export default function Workspace() {
  const [selected, setSelected] = useState<string[]>([]);
  return (
    <WorkspaceShell
      title="Your document library"
      description="Upload a PDF and open the original to check what you saved."
      library={<Library selected={selected} onSelect={setSelected} />}
    />
  );
}
