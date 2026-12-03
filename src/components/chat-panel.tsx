"use client";
import { useEffect, useState, type FormEvent } from "react";
import { CopilotKit, useAgent, useCopilotKit } from "@copilotkit/react-core/v2";
import type { Mode, Passage } from "@/lib/api";
 
type Source = Passage & { citation: string };
function Chat({ ids, mode }: { ids: string[]; mode: Mode }) {
  const { agent, isReady } = useAgent({ agentId: "document_ai" });
  const { copilotkit } = useCopilotKit();
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [sources, setSources] = useState<Source[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
        const sync = () => {
          setAnswer(
            agent.messages
              .filter(
                (message) =>
                  message.role === "assistant" && typeof message.content === "string",
              )
              .map((message) => message.content)
              .join("\n\n"),
          );
          const state = agent.state as { sources?: Source[] };
          setSources(state.sources || []);
        };
        const subscription = agent.subscribe({
          onMessagesChanged: sync,
          onStateChanged: sync,
          onRunErrorEvent: () =>
            setError("The model run failed. Check the Python terminal."),
        });
        return () => subscription.unsubscribe();
  }, [agent]);
  async function submit(event: FormEvent) {
        event.preventDefault();
        setBusy(true);
        setError("");
        setAnswer("");
        setSources([]);
        agent.threadId = crypto.randomUUID();
        agent.setMessages([]);
        agent.setState({ document_ids: ids, retrieval_mode: mode });
        agent.addMessage({ id: crypto.randomUUID(), role: "user", content: question });
        try {
          await copilotkit.runAgent({ agent, runId: crypto.randomUUID() });
        } catch {
          setError("Could not complete the answer. Check the service and API access.");
        } finally {
          setBusy(false);
        }
  }
  return (
        <section className="panel" aria-label="Document answers">
          <header className="panel-head">
            <h2>Ask the document agent</h2>
            <p>Each question starts a new run. Verify its answer in the PDF.</p>
          </header>
          <form onSubmit={submit}>
            <label>
              Question
              <textarea
                placeholder="Example: How many concurrent sessions does ZX-410 support?"
                required
                maxLength={2000}
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
              />
            </label>
            <button disabled={!isReady || busy || !ids.length}>Ask</button>
          </form>
          {busy && <p role="status">The agent is retrieving and answering...</p>}
          {error && <p role="alert">{error}</p>}
          {!ids.length && <p className="empty">Select an indexed PDF to ask a question.</p>}
          <div aria-live="polite">
            {answer && (
              <p className="answer">
            {answer.split(/(\*\*[^*]+\*\*)/g).map((part, index) =>
                  index % 2 ? <strong key={index}>{part.slice(2, -2)}</strong> : part
                )}
              </p>
            )}
          </div>
          {!!sources.length && <div className="results" aria-label="Retrieved sources">
            {sources.map((source) => (
              <details className="evidence" key={source.id}>
                <summary>
                  [{source.citation}] {source.name}, PDF page {source.page}
                </summary>
                <p>{source.text}</p>
                <a
              href={`/api/service/documents/${source.document_id}#page=${source.page}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Verify in PDF
                </a>
              </details>
            ))}
          </div>}
        </section>
  );
}
export default function ChatPanel({
  ids,
  mode = "dense",
}: {
  ids: string[];
  mode?: Mode;
}) {
  return (
        <CopilotKit
          runtimeUrl="/api/copilotkit"
          useSingleEndpoint={false}
          agentId="document_ai"
          enableInspector={false}
          showDevConsole={false}
        >
          <Chat ids={ids} mode={mode} />
        </CopilotKit>
  );
}
