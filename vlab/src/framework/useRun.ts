// Time in a lab. An experiment is started, takes a while, can be paused, and can be
// stopped early with whatever has been measured by then.
import { useEffect, useRef, useState } from "react";
import type { RunView } from "./types";

interface Handlers {
  onProgress: (done: number) => void; // the fraction finished, from 0 to 1
  onEnd: (complete: boolean) => void; // false when the student pressed Stop
}

const REDRAW_MS = 60;

export function useRun(handlers: Handlers) {
  const [status, setStatus] = useState<RunView["status"]>("ready");
  const [progress, setProgress] = useState(0);
  const latest = useRef(handlers);
  useEffect(() => {
    latest.current = handlers;
  });
  const clock = useRef({ frame: 0, last: 0, drawn: 0, elapsed: 0, seconds: 1 });
  useEffect(() => {
    const c = clock.current;
    return () => cancelAnimationFrame(c.frame);
  }, []);

  function tick(now: number) {
    const c = clock.current;
    c.elapsed += Math.min(Math.max(now - c.last, 0), 100) / 1000; // a hidden browser tab pauses the run
    c.last = now;
    const done = Math.min(1, c.elapsed / c.seconds);
    if (done < 1 && now - c.drawn < REDRAW_MS) {
      c.frame = requestAnimationFrame(tick);
      return;
    }
    c.drawn = now;
    setProgress(done);
    latest.current.onProgress(done);
    if (done < 1) {
      c.frame = requestAnimationFrame(tick);
      return;
    }
    setStatus("done");
    latest.current.onEnd(true);
  }
  function go() {
    const c = clock.current;
    cancelAnimationFrame(c.frame);
    c.last = performance.now();
    setStatus("running");
    c.frame = requestAnimationFrame(tick);
  }

  const start = (seconds: number) => {
    Object.assign(clock.current, { elapsed: 0, drawn: 0, seconds });
    setProgress(0);
    go();
  };
  const pause = () => {
    cancelAnimationFrame(clock.current.frame);
    setStatus("paused");
  };
  const stop = () => {
    cancelAnimationFrame(clock.current.frame);
    setStatus("done");
    latest.current.onEnd(false);
  };

  return {
    busy: status === "running" || status === "paused",
    progress,
    start,
    /** What the page shows. `measured` says whether the present settings already have data. */
    view: (about: { onRun: () => void; measured: boolean; label?: string; note?: string; disabled?: boolean; why?: string }): RunView => ({
      label: about.label ?? (about.measured ? "Run again" : "Run"),
      status: status === "done" && !about.measured ? "ready" : status,
      progress,
      note: about.note,
      main: !about.measured,
      disabled: about.disabled,
      why: about.why,
      onRun: about.onRun,
      onPause: pause,
      onResume: go,
      onStop: stop,
    }),
  };
}
