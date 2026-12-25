import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import type { CheckResult, FromPython, ToPython } from "../workers/python.worker";
import { recordProgram, useRunBook } from "../utils/runStore";
import { Button, DataTable, Rich } from "./parts";
import type { CodeTask } from "./types";

type Status = "idle" | "loading" | "running" | "done";
interface Outcome { checks: CheckResult[]; printed: string[]; problem: string; seconds: number | null; code: string }
const NOTHING: Outcome = { checks: [], printed: [], problem: "", seconds: null, code: "" };
const MOST_LINES = 200;

const keyFor = (task: CodeTask) => `vlab:code:${task.id}`;
function loadCode(task: CodeTask): string {
  try {
    return localStorage.getItem(keyFor(task)) ?? task.template;
  } catch {
    return task.template;
  }
}
function saveCode(task: CodeTask, code: string): void {
  try {
    localStorage.setItem(keyFor(task), code);
  } catch {
    /* private mode: the program lasts until the page is closed */
  }
}

/** Programs a student writes for one lab, each with checks that run in the browser. */
export default function CodeTasks({ lab, tasks }: { lab: string; tasks: CodeTask[] }) {
  const { runs } = useRunBook(lab);
  const passed = tasks.filter((t) => runs.some((r) => r.code && r.label === t.title && r.score && r.score.points === r.score.max)).length;
  return (
    <div className="fw-page">
      <header className="fw-head">
        <p>Write the solver yourself, in Python. It runs in your browser and is checked against known results.</p>
        <p className="fw-small">{passed} of {tasks.length} tasks passed and recorded</p>
      </header>
      {tasks.map((task) => <Task key={task.id} lab={lab} task={task} />)}
    </div>
  );
}

function Task({ lab, task }: { lab: string; task: CodeTask }) {
  const [code, setCode] = useState(() => loadCode(task));
  const [status, setStatus] = useState<Status>("idle");
  const [outcome, setOutcome] = useState<Outcome>(NOTHING);
  const [recorded, setRecorded] = useState(false);
  const worker = useRef<Worker | null>(null);
  const timer = useRef(0);

  const stop = useCallback((why?: string) => {
    clearTimeout(timer.current);
    worker.current?.terminate(); // the only way out of a program that never ends
    worker.current = null;
    if (why === undefined) return;
    setStatus("done");
    setOutcome((o) => ({ ...o, problem: why }));
  }, []);
  useEffect(() => () => stop(), [stop]);

  function run() {
    setOutcome({ ...NOTHING, code });
    setRecorded(false);
    const begin = () => {
      setStatus("running");
      timer.current = window.setTimeout(() => stop(`Stopped after ${task.seconds} seconds. Is there a loop that never ends?`), task.seconds * 1000);
    };
    if (worker.current) begin();
    else {
      setStatus("loading");
      worker.current = new Worker(new URL("../workers/python.worker.ts", import.meta.url), { type: "module" });
      worker.current.onerror = () => stop("Python could not be started in this browser.");
    }
    worker.current.onmessage = ({ data }: MessageEvent<FromPython>) => {
      if (data.kind === "ready") begin();
      else if (data.kind === "offline") stop("Python could not be loaded. These tasks need an internet connection.");
      else if (data.kind === "print") setOutcome((o) => (o.printed.length < MOST_LINES ? { ...o, printed: [...o.printed, data.line] } : o));
      else if (data.kind === "check") setOutcome((o) => ({ ...o, checks: [...o.checks, data.check] }));
      else if (data.kind === "error") setOutcome((o) => ({ ...o, problem: data.text }));
      else {
        clearTimeout(timer.current);
        setOutcome((o) => ({ ...o, seconds: data.seconds }));
        setStatus("done");
      }
    };
    worker.current.postMessage({ code, checks: task.checks, entry: task.entry } satisfies ToPython);
  }

  function change(next: string) {
    setCode(next);
    saveCode(task, next);
  }
  // Tab indents. Escape, then Tab, moves on, so the keyboard is never trapped here.
  const leaving = useRef(false);
  function onKey(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Escape") leaving.current = true;
    else if (event.key === "Tab" && !event.shiftKey && !leaving.current) {
      event.preventDefault();
      document.execCommand("insertText", false, "    "); // keeps the browser's own undo working
    } else if (event.key !== "Tab") leaving.current = false;
  }

  const busy = status === "loading" || status === "running";
  const points = outcome.checks.filter((c) => c.pass).length;
  const all = status === "done" && !outcome.problem && points > 0 && points === outcome.checks.length;
  const record = () => {
    recordProgram(lab, task.title, outcome.code, {
      points,
      max: outcome.checks.length,
      rows: outcome.checks.map((c) => ({ quantity: c.what, studentDisplay: c.found, errDisplay: "—", truthDisplay: c.expected, errorPctDisplay: "—", pass: c.pass, honest: null, points: c.pass ? 1 : 0, maxPoints: 1 })),
    });
    setRecorded(true);
  };

  return (
    <section className="fw-stage fw-task" aria-label={task.title}>
      <h2 className="fw-heading">{task.title}</h2>
      {task.goal.map((line) => <p key={line} className="fw-task-goal"><Rich text={line} /></p>)}
      <textarea
        aria-label={`Program: ${task.title}`}
        className="fw-field fw-code"
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        rows={Math.min(34, Math.max(14, code.split("\n").length + 1))}
        value={code}
        onChange={(e) => change(e.target.value)}
        onKeyDown={onKey}
      />
      <div className="fw-actions">
        <Button action={{ label: "Start over", disabled: busy || code === task.template, onPress: () => confirm("Replace your program with the empty one?") && change(task.template) }} />
        {busy ? <Button action={{ label: "Stop", onPress: () => stop("Stopped.") }} /> : <Button action={{ label: "Run the checks", main: !all, onPress: run }} />}
        {status === "done" && outcome.checks.length > 0 && !outcome.problem && <Button action={{ label: recorded ? "Added to record" : "Add to Record Book", main: all && !recorded, disabled: recorded, onPress: record }} />}
      </div>
      <div role="status" className="fw-small">
        {status === "loading" && <p>Loading Python. The first time takes up to half a minute.</p>}
        {status === "running" && <p>Running. It is stopped after {task.seconds} seconds.</p>}
        {status === "done" && !outcome.problem && <p data-testid={`result-${task.id}`}>{points} of {outcome.checks.length} checks passed{outcome.seconds === null ? "" : ` in ${outcome.seconds.toFixed(1)} s`}.</p>}
      </div>
      {outcome.problem && <pre role="alert" className="fw-output fw-warning">{outcome.problem}</pre>}
      {outcome.checks.length > 0 && (
        <DataTable table={{ id: `checks-${task.id}`, columns: ["Check", "Your result", "Expected", "Passed"], rows: outcome.checks.map((c) => ({ id: c.what, cells: [c.what, c.found, c.expected, c.pass ? "yes" : "no"] })) }} />
      )}
      {outcome.printed.length > 0 && <pre className="fw-output" aria-label="Printed by your program">{outcome.printed.join("\n")}</pre>}
    </section>
  );
}
