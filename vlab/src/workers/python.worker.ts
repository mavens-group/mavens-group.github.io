// Runs a student's Python program and its checks away from the page, so a program that never
// ends can be stopped. Python itself (Pyodide) is fetched only when a lab first needs it.
const PYODIDE = "https://cdn.jsdelivr.net/pyodide/v0.27.7/full/";

interface Pyodide {
  loadPackage(name: string): Promise<unknown>;
  setStdout(options: { batched: (line: string) => void }): void;
  globals: { get(name: string): (...args: unknown[]) => void };
  runPython(code: string): unknown;
}

export interface CheckResult { what: string; found: string; expected: string; pass: boolean }
export type FromPython =
  | { kind: "ready" }
  | { kind: "print"; line: string }
  | { kind: "check"; check: CheckResult }
  | { kind: "error"; text: string } // in the student's program
  | { kind: "done"; seconds: number }
  | { kind: "offline" };
export interface ToPython { code: string; checks: string; entry: string }

const send = (message: FromPython) => postMessage(message);

const RUNNER = `
import time, traceback

def run_student(code, checks, entry, report, fail, done):
    start = time.perf_counter()
    try:
        space = {"__name__": "student"}
        exec(compile(code, "your program", "exec"), space)
        if not callable(space.get(entry)):
            fail(f"Your program does not define a function named {entry}.")
            return
        tests = {}
        exec(compile(checks, "checks", "exec"), tests)
        for what, found, expected, passed in tests["checks"](space[entry]):
            report(what, found, expected, bool(passed))
    except BaseException as problem:
        # Only the student's own lines are of use to them
        lines = [f"line {f.lineno}, in {f.name}: {code.splitlines()[f.lineno - 1].strip()}" for f in traceback.extract_tb(problem.__traceback__) if f.filename == "your program"]
        if isinstance(problem, SyntaxError) and problem.filename == "your program":
            lines = [f"line {problem.lineno}: {(problem.text or '').strip()}"]
        fail("\\n".join([*lines, f"{type(problem).__name__}: {problem.msg if isinstance(problem, SyntaxError) else problem}"]))
    finally:
        done(time.perf_counter() - start)
`;

async function load(): Promise<Pyodide> {
  const { loadPyodide } = (await import(/* @vite-ignore */ `${PYODIDE}pyodide.mjs`)) as { loadPyodide: (options: { indexURL: string }) => Promise<Pyodide> };
  const python = await loadPyodide({ indexURL: PYODIDE });
  await python.loadPackage("numpy");
  python.setStdout({ batched: (line) => send({ kind: "print", line }) });
  python.runPython(RUNNER);
  return python;
}

const python = load();
python.then(() => send({ kind: "ready" }), () => send({ kind: "offline" }));

addEventListener("message", (event: MessageEvent<ToPython>) => {
  const { code, checks, entry } = event.data;
  void python.then((p) =>
    p.globals.get("run_student")(
      code,
      checks,
      entry,
      (what: string, found: string, expected: string, pass: boolean) => send({ kind: "check", check: { what, found, expected, pass } }),
      (text: string) => send({ kind: "error", text }),
      (seconds: number) => send({ kind: "done", seconds }),
    ),
  );
});
