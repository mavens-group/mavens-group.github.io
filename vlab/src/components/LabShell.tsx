import { useState, type ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";
import RecordSheet from "./RecordSheet";
import RunRecord from "./RunRecord";
import { ControlView } from "../framework/parts";
import TopBar from "../framework/TopBar";
import { RECORD_SCHEMAS, RUN_SCHEMAS } from "../content/recordSchemas";

type TabId = "sim" | "docs" | "record" | "media";

export interface LabShellProps {
  labId: string;
  docs: string;
  record: string;
  media: string[];
  children: ReactNode;
}

/**
 * The frame around every lab. The simulation stays mounted while another tab
 * is open, so looking at the Record Book never resets a running experiment.
 */
export default function LabShell({ labId, docs, record, media, children }: LabShellProps) {
  const [tab, setTab] = useState<TabId>("sim");
  const tabs: Array<[TabId, string]> = [["sim", "Simulation"], ["docs", "Theory"], ["record", "Record Book"]];
  if (media.length) tabs.push(["media", "Videos"]);
  const open = (next: TabId) => {
    setTab(next);
    window.scrollTo(0, 0);
  };

  return (
    <>
      <TopBar>
        <div className="fw-tabs" role="tablist" aria-label="Lab">
          {tabs.map(([id, label]) => <button key={id} role="tab" aria-selected={tab === id} onClick={() => open(id)}>{label}</button>)}
        </div>
      </TopBar>
      <main>
        <div className={tab === "sim" ? "" : "hidden"}>{children}</div>
        {tab === "docs" && <MarkdownPanel content={docs} />}
        {tab === "record" && <RecordTab labId={labId} guide={record} onGoToSimulation={() => open("sim")} />}
        {tab === "media" && <MediaPanel files={media} />}
      </main>
    </>
  );
}

/**
 * Two parts: the student's own record, and the guide that says how to write one.
 * Labs that don't record their readings yet keep the hand-filled sheet.
 */
function hasTypedSheet(labId: string): boolean {
  try {
    const saved = JSON.parse(localStorage.getItem(`vlab:record:${labId}`) ?? "{}") as { meta?: object; rows?: object[]; sections?: object };
    return [saved.meta, saved.sections, ...(saved.rows ?? [])].some((part) => Object.values(part ?? {}).some((v) => String(v).trim() !== ""));
  } catch {
    return false;
  }
}

function RecordTab({ labId, guide, onGoToSimulation }: { labId: string; guide: string; onGoToSimulation: () => void }) {
  const [part, setPart] = useState<"mine" | "guide" | "old">("mine");
  const runSchema = RUN_SCHEMAS[labId];
  const sheetSchema = RECORD_SCHEMAS[labId];
  const guidePanel = <MarkdownPanel content={guide} />;
  if (!runSchema && !sheetSchema) return guidePanel;

  const parts: Array<["mine" | "guide" | "old", string]> = [["mine", "My record"], ["guide", "Guide and blank template"]];
  if (runSchema && sheetSchema && hasTypedSheet(labId)) parts.push(["old", "Earlier typed sheet"]);
  const sheet = sheetSchema && <RecordSheet schema={sheetSchema} storageKey={`vlab:record:${labId}`} logKey={`vlab:log:${labId}`} />;

  return (
    <>
      <div className="fw-samples">
        <ControlView control={{ kind: "switch", label: "Record Book", value: part, options: parts.map(([value, label]) => ({ value, label })), onChange: (v) => setPart(v as typeof part) }} />
      </div>
      {part === "guide" ? (
        guidePanel
      ) : (
        <div className="fw-record">
          {runSchema && part === "mine" ? <RunRecord labId={labId} schema={runSchema} onGoToSimulation={onGoToSimulation} /> : sheet}
        </div>
      )}
    </>
  );
}

function MarkdownPanel({ content }: { content: string }) {
  return (
    <article className="fw-reading prose-lab">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex]}
        components={{
          // Files in /public sit under the site's base path
          img: ({ node: _node, ...props }) => <img {...props} src={props.src?.startsWith("/") ? `${import.meta.env.BASE_URL}${props.src.slice(1)}` : props.src} alt={props.alt || ""} className="max-w-full h-auto my-6" />,
        }}
      >
        {content}
      </ReactMarkdown>
    </article>
  );
}

function MediaPanel({ files }: { files: string[] }) {
  return (
    <div className="fw-record space-y-8">
      {files.map((file, i) => (
        <figure key={file}>
          <video controls preload="metadata" className="w-full rounded-2xl bg-black" src={`${import.meta.env.BASE_URL}media/${file}`} />
          <figcaption className="fw-small mt-2">Video {i + 1} of {files.length}</figcaption>
        </figure>
      ))}
    </div>
  );
}
