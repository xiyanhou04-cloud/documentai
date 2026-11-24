"use client";
import { useEffect, useState, type FormEvent } from "react";
import { api, type DocumentInfo } from "@/lib/api";
 
type Props = {
  selected: string[];
  onSelect: (ids: string[]) => void;
  onIndex?: (id: string) => Promise<void>;
};
export default function Library({ selected, onSelect, onIndex }: Props) {
  const [documents, setDocuments] = useState<DocumentInfo[]>([]);
  const [busy, setBusy] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  async function refresh() {
    const items = await api<DocumentInfo[]>("documents");
    setDocuments(items);
  }
  useEffect(() => {
    let active = true;
    api<DocumentInfo[]>("documents")
      .then((items) => {
        if (active) setDocuments(items);
      })
      .catch((cause: Error) => {
        if (active) setError(cause.message);
      })
      .finally(() => { if (active) setLoading(false); });
    return () => {
      active = false;
    };
  }, []);
  async function perform(label: string, action: () => Promise<unknown>) {
    setBusy(label);
    setError("");
    try {
      await action();
      await refresh();
      return true;
    } catch (cause) {
      setError((cause as Error).message);
      return false;
    } finally {
      setBusy("");
    }
  }
  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    if (await perform("Uploading PDF…", () => api("documents", { method: "POST", body: data }))) {
      form.reset();
    }
  }
  return (
    <section className="panel">
      <header className="panel-head">
        <h2>Documents</h2>
        {onIndex && <p>{selected.length} selected for research</p>}
      </header>
      <form onSubmit={upload}>
        <label>
      	PDF file
      	<input name="file" type="file" accept="application/pdf" required />
        </label>
        <button disabled={!!busy || loading}>Upload PDF</button>
      </form>
      {error && <p role="alert">{error}</p>}
      {(loading || busy) && <p role="status">{busy || "Loading documents…"}</p>}
      {!loading && !documents.length && !error && <p className="empty">No PDFs yet.</p>}
      <ul className="rows">
        {documents.map((document) => (
      	<li className="row" key={document.id}>
        	<label>
          	<input
            	type="checkbox"
                checked={selected.includes(document.id)}
            	disabled={!!busy || (!!onIndex && document.status !== "ready")}
            	onChange={(event) =>
              	onSelect(
                	event.target.checked
                  	? [...selected, document.id]
                  	: selected.filter((id) => id !== document.id),
              	)
            	}
          	/>
          	<span>
            	{document.name}
            	<small><span className="status" data-status={document.status}>{document.status}</span>
              	{document.pages > 0 && ` · ${document.pages} PDF pages`}
            	</small>
          	</span>
        	</label>
        	<div className="actions">
          	<a
                href={`/api/service/documents/${document.id}`}
            	target="_blank"
            	rel="noreferrer"
          	>
            	Open PDF
          	</a>
          	{onIndex && (
            	<button
              	disabled={!!busy}
              	onClick={() => perform("Indexing PDF…", () => onIndex(document.id))}
            	>
              	{document.status === "ready" ? "Reindex" : "Index"}
            	</button>
          	)}
          	<button
            	disabled={!!busy}
            	onClick={() => {
              	if (window.confirm(`Delete ${document.name}?`))
                	void perform("Deleting PDF…", async () => {
                  	await api(`documents/${document.id}`, { method: "DELETE" });
                      onSelect(selected.filter((id) => id !== document.id));
                	});
            	}}
          	>
            	Delete
          	</button>
        	</div>
      	</li>
        ))}
      </ul>
    </section>
  );
}
