// Turns one recorded run into files a student can hand in.
import type { RunSchema, RunSection, SeriesSchema } from "../content/recordSchemas";
import { experimentTitle, figuresOf, formatDate, formulaeOf, observations, resultsOf, type Figure } from "./record";
import type { LabRun, RunReading } from "./runStore";
import { showNumber, ticksFor } from "./plotScale";
import { plotSvg } from "./savedPlot";

export interface StudentInfo {
  name: string;
  regNo: string;
  course: string;
  institution: string;
}

const STUDENT_KEY = "vlab:student";

export function loadStudent(): StudentInfo {
  const blank: StudentInfo = { name: "", regNo: "", course: "", institution: "" };
  try {
    return { ...blank, ...(JSON.parse(localStorage.getItem(STUDENT_KEY) ?? "{}") as Partial<StudentInfo>) };
  } catch {
    return blank;
  }
}

export function saveStudent(info: StudentInfo): void {
  try {
    localStorage.setItem(STUDENT_KEY, JSON.stringify(info));
  } catch {
    /* private mode: details last until the page is closed */
  }
}

export const formatTime = (iso: string): string => new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "medium" });

// Theme colours on the page; the fallbacks are for the printed report, which has no theme
const SERIES_COLOURS = ["var(--series-1, #257de0)", "var(--series-2, #f47230)", "var(--series-3, #00b894)", "var(--series-4, #f2a600)", "var(--series-5, #ee7fac)", "var(--series-6, #008a17)", "var(--series-7, #6a4ce2)", "var(--series-8, #ec4647)"];

/** The recorded spectra as an SVG, for both the Record Book and the printed report. */
export function seriesSvg(schema: SeriesSchema, readings: RunReading[], size = { w: 720, h: 260 }, paper = false): string {
  const shown = readings.filter((r) => r.series?.length);
  if (!shown.length) return "";
  const { w, h } = size;
  const [left, bottom, top] = [46, 40, 24];
  const font = paper ? 13 : 11;
  const all = shown.flatMap((r) => r.series ?? []);
  const lo = Math.min(0, ...all);
  const hi = Math.max(...all);
  const count = Math.max(...shown.map((r) => r.series?.length ?? 0));
  const right = 20;
  const px = (i: number) => left + ((schema.reversed ? count - 1 - i : i) / Math.max(count - 1, 1)) * (w - left - right);
  const grey = Math.max(0, shown.length - SERIES_COLOURS.length); // only the latest scans are coloured
  const keyX = (k: number) => w - right - (shown.length - k) * 44;
  const py = (v: number) => h - bottom - ((v - lo) / (hi - lo || 1)) * (h - bottom - top);
  const end = schema.x0 + (count - 1) * schema.dx;
  const [across, up] = [ticksFor(schema.x0, end, paper ? 8 : 6), ticksFor(lo, hi, paper ? 12 : 6)];
  const at = (x: number) => px((x - schema.x0) / schema.dx);
  const text = (x: number, y: number, s: string, anchor = "middle") => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${anchor}" font-size="${font}" fill="currentColor">${s}</text>`;
  const grid = (part: number, colour: string) => {
    const within = (ticks: number[], from: number, to: number) => { const step = (ticks[1] - ticks[0]) / part; return Array.from({ length: Math.max(0, Math.floor((to - ticks[0]) / step + 1e-6) + Math.floor((ticks[0] - from) / step + 1e-6) + 1) }, (_, k) => ticks[0] + (k - Math.floor((ticks[0] - from) / step + 1e-6)) * step); };
    return `<path d="${within(across, schema.x0, end).map((x) => `M${at(x).toFixed(1)} ${top}V${h - bottom}`).join("")}${within(up, lo, hi).map((y) => `M${left} ${py(y).toFixed(1)}H${w - right}`).join("")}" fill="none" stroke="${colour}" stroke-width="0.6"/>`;
  };
  return `<svg viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="Recorded spectra">
${paper ? grid(5, "#e3e6eb") + grid(1, "#c9ced8") : ""}
<path d="M${left} ${top}V${h - bottom}H${w - right}" fill="none" stroke="currentColor" stroke-opacity="0.5"/>
${across.map((x) => text(at(x), h - bottom + 17, String(x))).join("")}
${up.map((y) => text(left - 6, py(y) + 4, showNumber(y), "end")).join("")}
${text((w + left) / 2, h - 6, schema.xLabel)}
${text(left, 12, schema.yLabel, "start")}
${shown
  .map((r, k) => {
    const colour = SERIES_COLOURS[k - grey] ?? "currentColor";
    const faint = k < grey ? ' stroke-opacity="0.35"' : "";
    const d = (r.series ?? []).map((v, i) => `${i ? "L" : "M"}${px(i).toFixed(1)} ${py(v).toFixed(1)}`).join("");
    return `<path d="${d}" fill="none" stroke="${colour}" stroke-width="1.5"${faint}${r.excluded ? ' stroke-dasharray="3 3"' : ""}/>${k < grey ? "" : `<line x1="${keyX(k)}" x2="${keyX(k) + 14}" y1="8" y2="8" stroke="${colour}" stroke-width="2"/>${text(keyX(k) + 18, 12, `#${r.id}`, "start")}`}`;
  })
  .join("")}
</svg>`;
}

/** One column per recorded spectrum. */
export function toSeriesCsv(schema: SeriesSchema, run: LabRun): string {
  const shown = run.readings.filter((r) => r.series?.length);
  const count = Math.max(0, ...shown.map((r) => r.series?.length ?? 0));
  const lines = [[schema.xLabel, ...shown.map((r) => `reading ${r.id}${r.excluded ? " (excluded)" : ""}`)].join(",")];
  for (let i = 0; i < count; i += 1) lines.push([schema.x0 + i * schema.dx, ...shown.map((r) => r.series?.[i] ?? "")].join(","));
  return `${lines.join("\n")}\n`;
}

const caption = (f: Figure) => `Fig. ${f.number}. ${[f.title, f.note].filter(Boolean).join(". ")}`;

/** The graph inside the file itself, so the report stays one file. */
const imageOf = (name: string, svg: string) => `![${name}](data:image/svg+xml;base64,${btoa(Array.from(new TextEncoder().encode(svg), (c) => String.fromCharCode(c)).join(""))})`;

const cell = (s: string) => s.replace(/\|/g, "\\|").replace(/\n/g, " ");

/** The record of one experiment as a Markdown file, in the same order as on paper. */
export function toMarkdown(schema: RunSchema, run: LabRun, number: string): string {
  const lines = [`**Expt. No. ${number || "____"}** | **Date:** ${formatDate(run.startedAt)}`, "", `# ${experimentTitle(schema, run)}`];
  const heading = (text: string) => lines.push("", `## ${text}`, "");
  const table = (head: string[], rows: string[][]) => lines.push(`| ${head.map(cell).join(" | ")} |`, `|${head.map(() => "---").join("|")}|`, ...rows.map((r) => `| ${r.map(cell).join(" | ")} |`));
  const write = (s: RunSection) => lines.push((run.notes[s.key] ?? "").trim() || "(to be written)");
  const before = schema.sections.filter((s) => s.before);
  const after = schema.sections.filter((s) => !s.before);
  const figures = figuresOf(schema, run);
  if (!run.code) lines.push("", run.label);
  before.forEach((s, i) => {
    heading(s.label);
    write(s);
    if (i === 0) {
      heading("Apparatus");
      schema.apparatus.forEach((a) => lines.push(`- ${a}`));
    }
    if (i === 1) lines.push("", "Working formulae:", "", ...formulaeOf(schema, run).map((f) => `- ${f}`));
  });
  if (run.code) {
    heading("Program");
    lines.push("~~~python", run.code, "~~~");
  } else {
    heading("Observations");
    const { fixed, columns, cells } = observations(schema, run.readings);
    [...run.conditions, ...fixed].filter((f) => f.value !== run.label).forEach((f) => lines.push(`- ${f.label}: ${f.value}`));
    lines.push("");
    table(["No.", ...columns.map((c) => c.label), "Remark"], run.readings.map((r) => [String(r.id), ...cells(r), r.excluded ? `left out: ${r.reason || "no reason given"}` : ""]));
  }
  if (figures.length) heading("Graphs");
  figures.forEach((f) => lines.push(imageOf(caption(f), f.plot ? plotSvg(f.plot, { w: 800, h: 480 }) : schema.series ? seriesSvg(schema.series, run.readings) : ""), "", caption(f), ""));
  resultsOf(run, figures).forEach((r) => lines.push("", `**${r.title}**`, "", ...r.items.map((f) => `- ${f.label}: ${f.value}`)));
  after.forEach((s, i) => {
    if (run.score && i === after.length - 1) {
      heading(`${run.code ? "Checks passed" : "Submitted answers"} (score ${run.score.points} / ${run.score.max})`);
      table(["Quantity", "Answer", "±", "True value", "Error", "Points"], run.score.rows.map((r) => [r.quantity, r.studentDisplay, r.errDisplay, r.truthDisplay, r.errorPctDisplay, `${r.points}/${r.maxPoints}`]));
    }
    heading(s.label);
    write(s);
  });
  return `${lines.join("\n")}\n`;
}

export function toCsv(schema: RunSchema, run: LabRun): string {
  const quote = (s: string) => `"${s.replace(/"/g, '""')}"`;
  const head = ["reading", "time", ...schema.columns.map((c) => c.label), "excluded", "reason"].map(quote).join(",");
  const rows = run.readings.map((r) =>
    [r.id, r.t, ...schema.columns.map((c) => { const v = r.values[c.key] ?? ""; return typeof v === "string" ? quote(v) : v; }), r.excluded ? "yes" : "no", quote(r.reason ?? "")].join(","),
  );
  return `${[head, ...rows].join("\n")}\n`;
}

export function download(filename: string, text: string, type: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
