import type { ReactNode } from "react";
 
export default function WorkspaceShell({ title, description, library, children }: {
  title: string;
  description: string;
  library: ReactNode;
  children?: ReactNode;
}) {
  return (
    <>
      <header className="topbar">
        <div className="frame brand"><span className="mark" aria-hidden="true">D</span>Document AI</div>
      </header>
      <main className="frame">
        <header className="hero">
      	<h1>{title}</h1>
      	<p>{description}</p>
        </header>
        <div className={children ? "workspace" : "workspace library-only"}>
      	<aside aria-label="Your PDFs">{library}</aside>
      	{children && <div className="workbench">{children}</div>}
        </div>
      </main>
    </>
  );
}
