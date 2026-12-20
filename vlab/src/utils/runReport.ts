// Turns one recorded run into files a student can hand in.
import type { RunColumn, RunSchema, SeriesSchema } from "../content/recordSchemas";
import type { LabRun, RunFact, RunReading } from "./runStore";
import { plotSvg, sameGraph, type SavedPlot } from "./savedPlot";

export interface StudentInfo {
  name: string;
  regNo: string;
  course: string;
}

const STUDENT_KEY = "vlab:student";

export function loadStudent(): StudentInfo {
  const blank: StudentInfo = { name: "", regNo: "", course: "" };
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

export function formatValue(column: RunColumn, value: number | string | undefined): string {
  if (value === undefined) return "—";
  return typeof value === "number" && column.digits !== undefined ? value.toFixed(column.digits) : String(value);
}

// Theme colours on the page; the fallbacks are for the printed report, which has no theme
const SERIES_COLOURS = ["var(--series-1, #257de0)", "var(--series-2, #f47230)", "var(--series-3, #00b894)", "var(--series-4, #f2a600)", "var(--series-5, #ee7fac)", "var(--series-6, #008a17)", "var(--series-7, #6a4ce2)", "var(--series-8, #ec4647)"];

/** The recorded spectra as an SVG, for both the Record Book and the printed report. */
export function seriesSvg(schema: SeriesSchema, readings: RunReading[]): string {
  const shown = readings.filter((r) => r.series?.length);
  if (!shown.length) return "";
  const [w, h, left, bottom, top] = [720, 260, 46, 40, 24];
  const all = shown.flatMap((r) => r.series ?? []);
  const lo = Math.min(0, ...all);
  const hi = Math.max(...all);
  const count = Math.max(...shown.map((r) => r.series?.length ?? 0));
  const right = 20;
  const px = (i: number) => left + ((schema.reversed ? count - 1 - i : i) / Math.max(count - 1, 1)) * (w - left - right);
  const grey = Math.max(0, shown.length - SERIES_COLOURS.length); // only the latest scans are coloured
  const keyX = (k: number) => w - right - (shown.length - k) * 44;
  const py = (v: number) => h - bottom - ((v - lo) / (hi - lo || 1)) * (h - bottom - top);
  const ticks = [0, 0.25, 0.5, 0.75, 1];
  const text = (x: number, y: number, s: string, anchor = "middle") => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${anchor}" font-size="11" fill="currentColor">${s}</text>`;
  return `<svg viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="Recorded spectra">
<path d="M${left} ${top}V${h - bottom}H${w - right}" fill="none" stroke="currentColor" stroke-opacity="0.5"/>
${ticks.map((f) => text(px(f * (count - 1)), h - bottom + 15, String(Math.round(schema.x0 + f * (count - 1) * schema.dx)))).join("")}
${ticks.map((f) => text(left - 6, py(lo + f * (hi - lo)) + 4, (lo + f * (hi - lo)).toFixed(1), "end")).join("")}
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

/** Graphs for the record, without those already shown beside a saved analysis or among the recorded spectra. */
export const graphsOf = (schema: RunSchema, run: LabRun): SavedPlot[] =>
  (run.plots ?? []).filter((p) => !p.removed && !(schema.series && p.source === "instrument") && !run.analyses.some((a) => a.plot && sameGraph(a.plot, p)));

type Block =
  | { kind: "facts"; title: string; facts: RunFact[]; plot?: SavedPlot }
  | { kind: "graphs"; title: string; plots: SavedPlot[] }
  | { kind: "table"; title: string; head: string[]; rows: string[][] }
  | { kind: "text"; title: string; text: string };

function blocks(schema: RunSchema, run: LabRun, student: StudentInfo): Block[] {
  const out: Block[] = [
    {
      kind: "facts",
      title: "Details",
      facts: [
        { label: "Student", value: student.name || "—" },
        { label: "Registration no.", value: student.regNo || "—" },
        { label: "Course / batch", value: student.course || "—" },
        { label: "Run", value: `${run.number}: ${run.label}` },
        { label: "Started", value: formatTime(run.startedAt) },
        { label: "Submitted", value: run.submittedAt ? formatTime(run.submittedAt) : "not submitted" },
        ...run.conditions,
      ],
    },
    {
      kind: "table",
      title: "Recorded readings",
      head: ["#", "Time", ...schema.columns.map((c) => c.label), "Status"],
      rows: run.readings.map((r) => [
        String(r.id),
        new Date(r.t).toLocaleTimeString(),
        ...schema.columns.map((c) => formatValue(c, r.values[c.key])),
        r.excluded ? `excluded: ${r.reason || "no reason given"}` : "used",
      ]),
    },
    ...(graphsOf(schema, run).length ? [{ kind: "graphs", title: "Graphs", plots: graphsOf(schema, run) } as Block] : []),
    ...run.analyses.map((a): Block => ({ kind: "facts", title: `Saved analysis: ${a.title}`, facts: a.items, plot: a.plot })),
  ];
  if (run.score) {
    out.push({
      kind: "table",
      title: `Submitted answers (score ${run.score.points} / ${run.score.max})`,
      head: ["Quantity", "Answer", "±", "True value", "Error", "Points"],
      rows: run.score.rows.map((r) => [r.quantity, r.studentDisplay, r.errDisplay, r.truthDisplay, r.errorPctDisplay, `${r.points}/${r.maxPoints}`]),
    });
  }
  schema.sections.forEach((s) => out.push({ kind: "text", title: s.label, text: run.notes[s.key] || "(not filled in)" }));
  return out;
}

const caption = (p: SavedPlot) => [p.title, p.note].filter(Boolean).join(". ");

/** The graph inside the file itself, so the report stays one file. */
const imageOf = (p: SavedPlot) => `![${caption(p)}](data:image/svg+xml;base64,${btoa(Array.from(new TextEncoder().encode(plotSvg(p)), (c) => String.fromCharCode(c)).join(""))})`;

const cell = (s: string) => s.replace(/\|/g, "\\|").replace(/\n/g, " ");

export function toMarkdown(schema: RunSchema, run: LabRun, student: StudentInfo): string {
  const lines = [`# ${schema.title}`];
  for (const b of blocks(schema, run, student)) {
    lines.push("", `## ${b.title}`, "");
    if (b.kind === "facts") {
      b.facts.forEach((f) => lines.push(`- **${f.label}:** ${f.value}`));
      if (b.plot) lines.push("", imageOf(b.plot));
    } else if (b.kind === "graphs") b.plots.forEach((g) => lines.push(`**${caption(g)}**`, "", imageOf(g), ""));
    else if (b.kind === "text") lines.push(b.text);
    else {
      lines.push(`| ${b.head.join(" | ")} |`, `|${b.head.map(() => "---").join("|")}|`);
      b.rows.forEach((r) => lines.push(`| ${r.map(cell).join(" | ")} |`));
    }
  }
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

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function toHtml(schema: RunSchema, run: LabRun, student: StudentInfo): string {
  const body = blocks(schema, run, student).map((b) => {
    const title = `<h2>${esc(b.title)}</h2>`;
    if (b.kind === "text") return `${title}<p class="text">${esc(b.text)}</p>`;
    if (b.kind === "graphs") return `${title}<div class="graphs">${b.plots.map((g) => `<figure>${plotSvg(g)}<figcaption>${esc(caption(g)).replace(/(?<=[A-Za-zρμνθ])_([A-Za-z0-9]+)/g, "<sub>$1</sub>").replace(/\^([0-9½−]+)/g, "<sup>$1</sup>")}</figcaption></figure>`).join("")}</div>`;
    if (b.kind === "facts") return `${title}<table>${b.facts.map((f) => `<tr><th>${esc(f.label)}</th><td>${esc(f.value)}</td></tr>`).join("")}</table>${b.plot ? `<div class="graphs"><figure>${plotSvg(b.plot)}</figure></div>` : ""}`;
    return `${title}<table><thead><tr>${b.head.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${b.rows
      .map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`)
      .join("")}</tbody></table>`;
  });
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(schema.title)}</title><style>
body{font:11pt/1.45 Georgia,serif;margin:18mm 15mm;color:#111}h1{font-size:17pt}h2{font-size:12.5pt;margin:16pt 0 5pt;break-after:avoid}
table{border-collapse:collapse;width:100%;font-size:9.5pt}th,td{border:1px solid #999;padding:3px 6px;text-align:left}tr{break-inside:avoid}.text{white-space:pre-wrap}
.graphs{display:flex;flex-wrap:wrap;gap:4mm}figure{width:86mm;margin:2mm 0;break-inside:avoid}figcaption{font-size:9pt;color:#444}
</style></head><body><h1>${esc(schema.title)}</h1>${body.slice(0, 2).join("")}${schema.series ? seriesSvg(schema.series, run.readings) : ""}${body.slice(2).join("")}</body></html>`;
}

export function download(filename: string, text: string, type: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/** Print through a hidden frame, so the page itself needs no print styles. */
export function printHtml(html: string): void {
  const frame = document.createElement("iframe");
  frame.style.cssText = "position:fixed;width:0;height:0;border:0;right:0;bottom:0";
  frame.onload = () => {
    const win = frame.contentWindow;
    if (!win) return;
    win.onafterprint = () => frame.remove();
    win.focus();
    win.print();
  };
  frame.srcdoc = html;
  document.body.appendChild(frame);
}
