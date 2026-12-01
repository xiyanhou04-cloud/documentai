"use client";
import { useState, type FormEvent } from "react";
import { api, type Passage, type Mode } from "@/lib/api";

export default function SearchPanel({
  ids,
  mode = "dense",
}: {
  ids: string[];
  mode?: Mode;
}) {
  const [hits, setHits] = useState<Passage[]>([]);
  const [question, setQuestion] = useState("");
  const [searched, setSearched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setHits([]);
    setSearched(false);
    try {
      setHits(
        await api<Passage[]>("search", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ document_ids: ids, question, mode }),
        }),
      );
      setSearched(true);
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel" aria-label="Evidence search">
      <header className="panel-head">
        <h2>Evidence search</h2>
        <p>Open a result to check the passage against the original PDF.</p>
      </header>
      <form onSubmit={submit}>
        <label>
          Your question
          <textarea
            placeholder="Example: Can I change my mind after ordering?"
            required
            maxLength={2000}
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
          />
        </label>
        <button disabled={busy || !ids.length}>Search passages</button>
      </form>
      {busy && <p role="status">Retrieving...</p>}
      {error && <p role="alert">{error}</p>}
      {!ids.length && <p className="empty">Select an indexed PDF to search.</p>}
      {searched && !hits.length && <p className="empty" role="status">No matching passages.</p>}
      {!!hits.length && <div className="results" aria-label="Search results">
        {hits.map((hit, index) => (
          <article className="evidence" key={hit.id}>
            <h3>
              {index + 1}. {hit.name}, PDF page {hit.page}
            </h3>
            <p>{hit.text}</p>
            <a
              href={`/api/service/documents/${hit.document_id}#page=${hit.page}`}
              target="_blank"
              rel="noreferrer"
            >
              Check original
            </a>
            <details>
              <summary>Ranking details</summary>
              <p>Score: {hit.score.toFixed(4)}. This is not a confidence probability.</p>
            </details>
          </article>
        ))}
      </div>}
    </section>
  );
}
