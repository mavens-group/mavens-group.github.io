(function(){let e=`https://cdn.jsdelivr.net/pyodide/v0.27.7/full/`,t=e=>postMessage(e);async function n(){let{loadPyodide:n}=await import(`${e}pyodide.mjs`),r=await n({indexURL:e});return await r.loadPackage(`numpy`),r.setStdout({batched:e=>t({kind:`print`,line:e})}),r.runPython(`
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
`),r}let r=n();r.then(()=>t({kind:`ready`}),()=>t({kind:`offline`})),addEventListener(`message`,e=>{let{code:n,checks:i,entry:a}=e.data;r.then(e=>e.globals.get(`run_student`)(n,i,a,(e,n,r,i)=>t({kind:`check`,check:{what:e,found:n,expected:r,pass:i}}),e=>t({kind:`error`,text:e}),e=>t({kind:`done`,seconds:e})))})})();