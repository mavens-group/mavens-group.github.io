// Prints the record as a book: writing on the right-hand pages, one graph on each left-hand
// page, and an index page in front. The browser cannot place graphs like this by itself, so
// the text is cut into pages here, by measuring it.
import { RUN_SCHEMAS } from "../content/recordSchemas";
import { escapeHtml as esc, richHtml as rich } from "./rich";
import { experimentTitle, figuresOf, formatDate, formulaeOf, observations, recordIndex, resultsOf, type Figure, type IndexEntry } from "./record";
import { seriesSvg, type StudentInfo } from "./runReport";
import type { LabRun } from "./runStore";
import { plotSvg } from "./savedPlot";

const FULL_PAGE = { w: 620, h: 850 };
const HALF_PAGE = { w: 620, h: 415 };
const [ROWS_FIRST, ROWS_NEXT] = [11, 14]; // on the index pages

const STYLE = `
@page{size:A4;margin:0}*{box-sizing:border-box}body{margin:0;color:#111;font:11.5pt/1.5 Georgia,"Times New Roman",serif}
.sheet{position:relative;width:210mm;height:296.6mm;overflow:hidden;break-after:page;padding:16mm 14mm 0 24mm}.sheet:last-child{break-after:auto}
.sheet.left{padding:16mm 24mm 0 14mm}.body{height:260mm}.flow{display:flow-root}
.foot{position:absolute;left:24mm;right:14mm;bottom:8mm;display:flex;justify-content:space-between;font-size:8.5pt;color:#666}.left .foot{left:14mm;right:24mm}
.top{display:flex;justify-content:space-between;border-bottom:1.2pt solid #111;padding-bottom:1.5mm;font-weight:bold}
h1{font-size:16pt;line-height:1.3;text-align:center;text-wrap:balance;margin:6mm 6mm 1mm}h2{font-size:12.5pt;margin:4.5mm 0 1mm}.flow>h2:first-child{margin-top:0}.sub{text-align:center;margin:0 0 2mm;color:#444}
p{margin:0 0 1.5mm;white-space:pre-wrap;overflow-wrap:anywhere}ul{margin:0;padding-left:5.5mm}.formula{text-align:center;margin:0 0 1mm}.small{font-size:9.5pt;color:#444}
.rule{height:8mm;border-bottom:.5pt solid #b5bcc8}
table{border-collapse:collapse;width:100%;font-size:9.5pt;margin:1mm 0 2mm}th,td{border:.5pt solid #888;padding:1mm 2mm;text-align:center;font-variant-numeric:tabular-nums}th{background:#f1f3f6}.off td{text-decoration:line-through;color:#777}
.facts th,.facts td{text-align:left}.facts th{width:42%;background:none;font-weight:normal;color:#444}pre{margin:0;font:8.5pt/1.4 ui-monospace,Consolas,monospace;white-space:pre-wrap}
figure{margin:0}figure+figure{margin-top:4mm}figcaption{margin-top:1.5mm;text-align:center}figcaption b{margin-right:1mm}
.fields{margin:9mm 0 8mm;display:grid;grid-template-columns:1fr 1fr;gap:6mm 10mm}.fields div{border-bottom:.6pt solid #555;padding-bottom:1mm;min-height:8mm}.fields span{color:#555;margin-right:2mm}
.index td{height:15.5mm;line-height:1.35}.index td:nth-child(3){text-align:left}.sign{display:flex;justify-content:flex-end;margin-top:14mm}.sign span{border-top:.6pt solid #555;padding-top:1mm;width:62mm;text-align:center}
`;

const SIGN = '<div class="sign"><span>Signature of the teacher</span></div>';

/** A piece that stays whole. A row belongs to a table, which is opened again, with its head, on the next page. */
type Piece = { html: string; heading?: boolean; words?: string } | { row: string; head: string; kind: string };

function piecesOf(run: LabRun, schema: (typeof RUN_SCHEMAS)[string], number: string): Piece[] {
  const out: Piece[] = [];
  const heading = (text: string) => out.push({ html: `<h2>${rich(text)}</h2>`, heading: true });
  const facts = (items: Array<{ label: string; value: string }>) => items.forEach((f) => out.push({ row: `<tr><th>${rich(f.label)}</th><td>${rich(f.value)}</td></tr>`, head: "", kind: "facts" }));
  const result = schema.sections[schema.sections.length - 1];
  const write = (s: (typeof schema.sections)[number]) => {
    const text = (run.notes[s.key] ?? "").trim();
    if (text) text.split(/\n+/).forEach((words) => out.push({ html: `<p>${esc(words)}</p>`, words }));
    else for (let i = 0; i < (s.lines ?? 4); i += 1) out.push({ html: '<div class="rule"></div>' });
  };
  const figures = figuresOf(schema, run);

  out.push({ html: `<div class="top"><span>Expt. No. ${esc(number) || "______"}</span><span>Date: ${esc(formatDate(run.startedAt))}</span></div>` });
  out.push({ html: `<h1>${rich(experimentTitle(schema, run))}</h1>` });
  if (!run.code) out.push({ html: `<p class="sub">${rich(run.label)}</p>` });
  for (const s of schema.sections.filter((x) => x.before)) {
    heading(s.label);
    if (s.key === "aim") {
      write(s);
      heading("Apparatus");
      out.push({ html: `<ul>${schema.apparatus.map((a) => `<li>${rich(a)}</li>`).join("")}</ul>` });
      continue;
    }
    write(s);
    const formulae = s === schema.sections.filter((x) => x.before)[1] ? formulaeOf(schema, run) : [];
    if (formulae.length) out.push({ html: `<p class="small" style="margin-top:2mm">Working formulae</p>`, heading: true });
    formulae.forEach((f) => out.push({ html: `<div class="formula">${rich(f)}</div>` }));
  }
  if (run.code) {
    heading("Program");
    run.code.split("\n").forEach((line) => out.push({ html: `<pre>${esc(line) || " "}</pre>` }));
  } else {
    heading("Observations");
    const { fixed, columns, cells } = observations(schema, run.readings);
    const given = [...run.conditions, ...fixed].filter((f) => f.value !== run.label);
    if (given.length) out.push({ html: `<p>${given.map((f) => `${rich(f.label)}: ${rich(f.value)}`).join("; ")}.</p>`, heading: true });
    const head = `<tr><th>No.</th>${columns.map((c) => `<th>${rich(c.label)}</th>`).join("")}</tr>`;
    run.readings.forEach((r) => out.push({ row: `<tr class="${r.excluded ? "off" : ""}"><td>${r.id}</td>${cells(r).map((c) => `<td>${rich(c)}</td>`).join("")}</tr>`, head, kind: "data" }));
    const left = run.readings.filter((r) => r.excluded);
    if (left.length) out.push({ html: `<p class="small">Left out: ${left.map((r) => `no. ${r.id} (${esc(r.reason || "no reason given")})`).join(", ")}.</p>` });
  }
  for (const r of resultsOf(run, figures)) {
    out.push({ html: `<p style="margin-top:3mm"><b>${rich(r.title)}</b></p>`, heading: true });
    facts(r.items);
  }
  for (const s of schema.sections.filter((x) => !x.before)) {
    if (s === result && run.score) {
      heading(run.code ? `Checks passed: ${run.score.points} of ${run.score.max}` : `Submitted answers: ${run.score.points} of ${run.score.max} points`);
      const head = `<tr>${(run.code ? ["Check", "Found", "Expected", "Passed"] : ["Quantity", "Answer", "±", "True value", "Error", "Points"]).map((h) => `<th>${h}</th>`).join("")}</tr>`;
      run.score.rows.forEach((r) => out.push({ row: `<tr>${(run.code ? [r.quantity, r.studentDisplay, r.truthDisplay, r.pass ? "yes" : "no"] : [r.quantity, r.studentDisplay, r.errDisplay, r.truthDisplay, r.errorPctDisplay, `${r.points} of ${r.maxPoints}`]).map((c) => `<td>${rich(c)}</td>`).join("")}</tr>`, head, kind: "score" }));
    }
    heading(s.label);
    if (s !== result || run.notes[s.key]?.trim()) write(s);
    else out.push({ html: `<div class="end">${'<div class="rule"></div>'.repeat(s.lines ?? 4)}${SIGN}</div>` });
  }
  if (run.notes[result.key]?.trim()) out.push({ html: SIGN });
  return out;
}

const inPairs = (figures: Figure[]): Figure[][] => {
  const small = figures.filter((f) => f.small);
  return [...figures.filter((f) => !f.small).map((f) => [f]), ...small.flatMap((_, i) => (i % 2 ? [] : [small.slice(i, i + 2)]))];
};

const graphPages = (run: LabRun, schema: (typeof RUN_SCHEMAS)[string]): string[] =>
  inPairs(figuresOf(schema, run)).map((page) => page.map((f) => `<figure>${f.plot ? plotSvg(f.plot, page.length > 1 ? HALF_PAGE : FULL_PAGE, true) : schema.series ? seriesSvg(schema.series, run.readings, FULL_PAGE, true) : ""}<figcaption><b>Fig. ${f.number}</b> ${rich([f.title, f.note].filter(Boolean).join(". "))}</figcaption></figure>`).join(""));

/** Cut the pieces into pages no higher than the paper. */
function paginate(doc: Document, pieces: Piece[]): string[] {
  const sheet = doc.body.appendChild(doc.createElement("section"));
  sheet.className = "sheet";
  const body = sheet.appendChild(doc.createElement("div"));
  body.className = "body";
  const flow = body.appendChild(doc.createElement("div"));
  flow.className = "flow";
  const full = () => flow.offsetHeight > body.clientHeight;
  const pages: string[] = [];
  let headings: HTMLElement[] = []; // at the foot of the page: they must move on with what they announce
  const turn = () => {
    headings.forEach((h) => h.remove());
    pages.push(flow.innerHTML);
    flow.replaceChildren(...headings);
  };
  const add = (html: string) => {
    flow.insertAdjacentHTML("beforeend", html);
    return flow.lastElementChild as HTMLElement;
  };
  for (const piece of pieces) {
    if ("row" in piece) {
      const place = () => {
        const last = flow.lastElementChild;
        const table = last instanceof (doc.defaultView as unknown as typeof globalThis).HTMLTableElement && last.dataset.kind === piece.kind ? last : add(`<table class="${piece.kind}" data-kind="${piece.kind}"><thead>${piece.head}</thead><tbody></tbody></table>`);
        table.querySelector("tbody")!.insertAdjacentHTML("beforeend", piece.row);
        return table;
      };
      const table = place();
      if (full()) {
        const rows = table.querySelectorAll("tbody tr");
        if (rows.length > 1) {
          rows[rows.length - 1].remove();
          headings = [];
        } else table.remove();
        turn();
        place();
      }
      headings = [];
      continue;
    }
    const element = add(piece.html);
    // The last empty section gives up some of its lines before it takes a new page
    while (full() && element.className === "end" && element.children.length > 3) element.firstElementChild!.remove();
    if (full()) {
      element.remove();
      let rest = piece.html;
      if (piece.words && piece.words.length > 200) {
        // Fill the page with as much of a long paragraph as fits
        const words = piece.words.split(" ");
        let [fits, over] = [0, words.length];
        while (over - fits > 1) {
          const middle = Math.floor((fits + over) / 2);
          const trial = add(`<p>${esc(words.slice(0, middle).join(" "))}</p>`);
          if (full()) over = middle;
          else fits = middle;
          trial.remove();
        }
        if (fits > 15) {
          add(`<p>${esc(words.slice(0, fits).join(" "))}</p>`);
          headings = [];
          rest = `<p>${esc(words.slice(fits).join(" "))}</p>`;
        }
      }
      turn();
      add(rest);
      headings = [];
    }
    headings = piece.heading ? [...headings, flow.lastElementChild as HTMLElement] : [];
  }
  pages.push(flow.innerHTML);
  sheet.remove();
  return pages;
}

function indexPages(entries: IndexEntry[], student: StudentInfo, pageOf: (e: IndexEntry) => string): string[] {
  const field = (label: string, value: string) => `<div><span>${label}</span>${esc(value)}</div>`;
  const front = `<h1 style="font-size:20pt">Laboratory Record</h1><div class="fields">${field("Name", student.name)}${field("Registration no.", student.regNo)}${field("Course / batch", student.course)}${field("Institution", student.institution)}</div>`;
  const head = '<tr><th style="width:13mm">Expt. No.</th><th style="width:27mm">Date</th><th>Title of the experiment</th><th style="width:13mm">Page</th><th style="width:16mm">Marks</th><th style="width:25mm">Signature</th></tr>';
  const rows = entries.map((e) => `<tr><td>${esc(e.number)}</td><td>${esc(formatDate(e.run.startedAt))}</td><td>${rich(e.title)}${e.run.label === e.title ? "" : `<br><span class="small">${rich(e.run.label)}</span>`}</td><td>${pageOf(e)}</td><td></td><td></td></tr>`);
  const pages: string[] = [];
  do {
    const room = pages.length ? ROWS_NEXT : ROWS_FIRST;
    const part = rows.splice(0, room);
    while (part.length < room) part.push(`<tr>${"<td></td>".repeat(6)}</tr>`);
    pages.push(`${pages.length ? "" : front}<h2 style="text-align:center">Index</h2><table class="index"><thead>${head}</thead><tbody>${part.join("")}</tbody></table>`);
  } while (rows.length);
  return pages;
}

/** The pages as one document, laid out inside `frame`. */
export function layOut(frame: HTMLIFrameElement, entries: IndexEntry[], student: StudentInfo, withIndex: boolean, withExperiments: boolean): void {
  const doc = frame.contentDocument!;
  doc.head.innerHTML = `<meta charset="utf-8"><title>${withIndex ? "Laboratory record" : `Experiment ${esc(entries[0]?.number ?? "")}`}</title><style>${STYLE}</style>`;
  const who = [student.name, student.regNo].filter(Boolean).join(", ");
  const starts = new Map<IndexEntry, number>();
  const sheets: Array<{ html: string; entry?: IndexEntry }> = [];
  if (withExperiments)
    for (const entry of entries) {
      if (sheets.length % 2) sheets.push({ html: "" }); // an experiment begins on a right-hand page
      starts.set(entry, sheets.length + 1);
      const schema = RUN_SCHEMAS[entry.lab];
      const texts = paginate(doc, piecesOf(entry.run, schema, entry.number));
      const graphs = graphPages(entry.run, schema);
      while (texts.length || graphs.length) {
        const right = sheets.length % 2 === 0;
        const html = (right ? (texts.shift() ?? graphs.shift()) : (graphs.shift() ?? texts.shift()))!;
        sheets.push({ html, entry });
      }
    }
  const page = (html: string, left: boolean, foot: string) => `<section class="sheet${left ? " left" : ""}"><div class="body">${html}</div>${foot}</section>`;
  const front = withIndex ? indexPages(entries, student, (e) => String(starts.get(e) ?? "")).map((html, i) => page(html, i % 2 === 1, "")) : [];
  if (withIndex && sheets.length && front.length % 2) front.push(page("", true, ""));
  doc.body.innerHTML = [
    ...front,
    ...sheets.map(({ html, entry }, i) => page(html, i % 2 === 1, `<div class="foot"><span>${entry ? `Expt. ${esc(entry.number)}${who ? ` · ${esc(who)}` : ""}` : ""}</span><span>${i + 1}</span></div>`)),
  ].join("");
}

function print(entries: IndexEntry[], student: StudentInfo, withIndex: boolean, withExperiments: boolean): void {
  const frame = document.createElement("iframe");
  frame.style.cssText = "position:fixed;width:0;height:0;border:0;right:0;bottom:0"; // the page itself needs no print styles
  frame.onload = () => {
    const win = frame.contentWindow;
    if (!win || frame.dataset.done) return;
    frame.dataset.done = "yes";
    layOut(frame, entries, student, withIndex, withExperiments);
    win.onafterprint = () => frame.remove();
    win.focus();
    win.print();
  };
  frame.srcdoc = "<!doctype html><html><head></head><body></body></html>";
  document.body.appendChild(frame);
}

const included = () => recordIndex().filter((e) => e.included);
export const printExperiment = (lab: string, runId: string, student: StudentInfo) => print(recordIndex().filter((e) => e.lab === lab && e.run.id === runId), student, false, true);
export const printIndex = (student: StudentInfo) => print(included(), student, true, false);
export const printBook = (student: StudentInfo) => print(included(), student, true, true);
