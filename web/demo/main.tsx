import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { createSeedStore, emitAudit } from "../../backend/src/store";
import { applyDemoSeed, DEMO_MANAGER_ID } from "../../backend/src/demoSeed";
import { runJobPipeline, createJob } from "../../backend/src/orchestrator";
import { sanitize } from "../../backend/src/pii";
import "./style.css";

function setup() {
  const store = createSeedStore();
  applyDemoSeed(store);
  const tickets = ["wi-mvp-b", "wi-mvp-a", "wi-mvp-c"].map((id) => {
    const item = store.workItems.find((x) => x.id === id)!;
    return {
      item,
      status: "Open",
      draft: "",
      clean: "",
      count: 0,
      events: [] as string[],
    };
  });
  return { store, tickets };
}

function Demo() {
  const [{ store, tickets }, reset] = useState(setup);
  const [index, select] = useState(0);
  const [, refresh] = useState(0);
  const [busy, setBusy] = useState(false);
  const t = tickets[index],
    item = t.item;
  const review = t.status === "In review";
  function decide(status: string) {
    const event = emitAudit(
      store,
      { type: "user", id: DEMO_MANAGER_ID },
      status,
      { type: "work_item", id: item.id },
    );
    t.events.push(event.action);
    t.status = status;
    refresh((x) => x + 1);
  }
  async function run() {
    setBusy(true);
    const start = store.auditEvents.length;
    try {
      const policy = store.policies[0];
      const job = createJob(store, item, policy);
      await runJobPipeline(
        store,
        job,
        item,
        policy,
        item.targetCompletionPercent,
      );
      t.events.push(...store.auditEvents.slice(start).map((e) => e.action));
      if (job.state !== "ready_for_human") throw Error();
      t.clean = sanitize(item.description, policy).sanitized;
      t.count = job.piiReport.redactions;
      t.draft = job.artifacts[0]
        .content!.split("## Draft plan")[1]
        .split("## Remaining")[0]
        .trim();
      t.status = "In review";
    } catch {
      t.status = "Run failed";
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <header>
        <b>100x</b>
        <span>Acme Engineering　 /　 Triage</span>
        <button
          disabled={busy}
          onClick={() => {
            reset(setup());
            select(0);
          }}
        >
          Reset demo
        </button>
      </header>
      <main>
        <section>
          <aside>
            <h1>Review queue <span>{tickets.length}</span></h1>
            <select aria-label="Select ticket" value={index} disabled={busy} onChange={e=>select(Number(e.target.value))}>
              {tickets.map(({item:i},n)=><option key={i.id} value={n}>{i.board.issueKey} · {i.title}</option>)}
            </select>
            {tickets.map(({ item: i, status }, n) => (
              <button
                key={i.id}
                aria-pressed={index === n}
                disabled={busy}
                onClick={() => select(n)}
              >
                <small>
                  {i.board.issueKey}　·　{status}
                </small>
                <strong>{i.title}</strong>
                {i.aiFirst ? "AI first" : "Human only"}
              </button>
            ))}
          </aside>
          <article>
            <small>
              {item.board.issueKey}　 /　 {item.priority.toUpperCase()} PRIORITY
            </small>
            <h2>{item.title}</h2>
            <p>{item.description}</p>
            <div className="meta"><span>Routing</span>{item.aiFirst?'AI draft → Engineer':'Legal team only'}<span>Status</span><div role="status">
              <strong>{t.status}</strong>
            </div></div>
            {!t.clean && item.aiFirst && <div className="path"><strong>Review steps</strong><ol><li>Mask contact details</li><li>Prepare a checklist</li><li>Wait for your approval</li></ol></div>}
            {t.clean && (
              <>
                <h3>Privacy check · {t.count} redactions</h3>
                <p className="safe">{t.clean.split(/(user@cleared[.]invalid|[^ ]*[*][^ ]*)/g).map((word,i)=>i%2?<mark key={i}>{word}</mark>:word)}</p>
                <h3>Implementation checklist</h3>
                {review ? (
                  <textarea
                    aria-label="Edit draft"
                    key={item.id}
                    defaultValue={t.draft}
                    maxLength={2400}
                    onBlur={(e) => {
                      if (e.target.value !== e.target.defaultValue) {
                        t.events.push("Draft edited");
                        e.target.defaultValue = e.target.value;
                      }
                    }}
                    onChange={(e) => {
                      t.draft = e.target.value;
                      refresh((x) => x + 1);
                    }}
                  />
                ) : (
                  <p className="draft">{t.draft}</p>
                )}
              </>
            )}
            <div className="actions">{review ? (
              <>
                <button
                  className="primary"
                  disabled={!t.draft.trim()}
                  onClick={() => decide("Approved")}
                >
                  Approve draft
                </button>
                <button onClick={() => decide("Rejected")}>Reject</button>
              </>
            ) : t.status === "Approved" || t.status === "Assigned to legal" ? (
              <p>Review complete. Choose another ticket or reset the demo.</p>
            ) : item.aiFirst ? (
              <button className="primary" disabled={busy} onClick={run}>
                {t.status === "Rejected"
                  ? "Regenerate draft"
                  : "Run sandbox review"}{" "}
                →
              </button>
            ) : (
              <button
                className="primary"
                onClick={() => decide("Assigned to legal")}
              >
                Assign to legal →
              </button>
            )}
            </div>{!!t.events.length && (
              <details key={item.id}>
                <summary>Audit trail · {t.events.length} events</summary>
                <ol>
                  {t.events.map((e, n) => (
                    <li key={n}>
                      {e.replace(/^job[.]state[.]/, "").replaceAll("_", " ")}
                    </li>
                  ))}
                </ol>
              </details>
            )}
          </article>
        </section>
        <footer>
          Sample data · Deterministic drafts · Changes stay in this tab until
          refresh.{" "}
          <a href="https://github.com/koundinyapidaparthydev/100x/tree/firebase-demo">
            View source ↗
          </a>
        </footer>
      </main>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<Demo />);
