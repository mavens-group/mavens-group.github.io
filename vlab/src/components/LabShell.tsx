import { useState, type ReactNode } from "react";
import { FlaskConical, BookOpen, ClipboardList, Video, type LucideIcon } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";
import RecordSheet from "./RecordSheet";
import RunRecord from "./RunRecord";
import { RECORD_SCHEMAS, RUN_SCHEMAS } from "../content/recordSchemas";

type TabId = "sim" | "docs" | "record" | "media";

const TABS: Array<{ id: TabId; label: string; icon: LucideIcon }> = [
  { id: "sim", label: "Simulation", icon: FlaskConical },
  { id: "docs", label: "Documentation", icon: BookOpen },
  { id: "record", label: "Record Book", icon: ClipboardList },
  { id: "media", label: "Media", icon: Video },
];

export interface LabShellProps {
  labId?: string;
  docs?: string;
  docsPdf?: string;
  record?: string;
  media?: string[];
  children: ReactNode;
}

/**
 * Wraps a lab's simulation component with shared Documentation, Record
 * Book, and Media tabs. The simulation stays mounted while another tab is
 * open, so looking at the Record Book never resets a running experiment.
 */
export default function LabShell({ labId, docs, docsPdf, record, media = [], children }: LabShellProps) {
  const [tab, setTab] = useState<TabId>("sim");

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)]">
      <div className="max-w-6xl mx-auto px-4 md:px-6 pt-4">
        <div className="flex gap-1 sm:gap-1.5 bg-[var(--bg-surface)] border border-[var(--border)] rounded-xl p-1 w-fit max-w-full overflow-x-auto no-scrollbar">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap flex-shrink-0 ${
                tab === id
                  ? "bg-[var(--accent)] text-[var(--text-on-accent)]"
                  : "text-[var(--text-tertiary)] hover:text-[var(--text-secondary)]"
              }`}
            >
              <Icon size={14} />
              <span className="hidden sm:inline">{label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className={tab === "sim" ? "" : "hidden"}>{children}</div>

      {tab === "docs" && (
        docsPdf ? (
          <PdfPanel src={docsPdf} />
        ) : (
          <MarkdownPanel content={docs} fallback="Documentation for this lab is coming soon." />
        )
      )}
      {tab === "record" && <RecordTab labId={labId} guide={record} onGoToSimulation={() => setTab("sim")} />}
      {tab === "media" && <MediaPanel files={media} />}
    </div>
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

function RecordTab({ labId, guide, onGoToSimulation }: { labId?: string; guide?: string; onGoToSimulation: () => void }) {
  const [part, setPart] = useState<"mine" | "guide" | "old">("mine");
  const runSchema = labId ? RUN_SCHEMAS[labId] : undefined;
  const sheetSchema = labId ? RECORD_SCHEMAS[labId] : undefined;
  const guidePanel = <MarkdownPanel content={guide} fallback="A record guide for this lab is coming soon." />;
  if (!labId || (!runSchema && !sheetSchema)) return guidePanel;

  const parts: Array<["mine" | "guide" | "old", string]> = [["mine", "My record"], ["guide", "Guide and blank template"]];
  if (runSchema && sheetSchema && hasTypedSheet(labId)) parts.push(["old", "Earlier typed sheet"]);
  const sheet = sheetSchema && <RecordSheet schema={sheetSchema} storageKey={`vlab:record:${labId}`} logKey={`vlab:log:${labId}`} />;

  return (
    <>
      <div className="max-w-5xl mx-auto px-4 md:px-6 pt-6 flex gap-5 border-b border-[var(--border)]" role="tablist" aria-label="Record Book">
        {parts.map(([id, label]) => (
          <button
            key={id}
            role="tab"
            aria-selected={part === id}
            onClick={() => setPart(id)}
            className={`pb-2 text-sm font-medium border-b-2 -mb-px transition-colors ${
              part === id ? "border-[var(--accent)] text-[var(--text-primary)]" : "border-transparent text-[var(--text-tertiary)] hover:text-[var(--text-secondary)]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      {part === "guide" ? (
        guidePanel
      ) : (
        <div className="max-w-5xl mx-auto px-4 md:px-6 py-6">
          {runSchema && part === "mine" ? <RunRecord labId={labId} schema={runSchema} onGoToSimulation={onGoToSimulation} /> : sheet}
        </div>
      )}
    </>
  );
}

function PdfPanel({ src }: { src: string }) {
  // Resolve absolute paths for PDFs to handle deployment sub-paths
  const resolvedSrc = src && src.startsWith('/')
    ? `${import.meta.env.BASE_URL}${src.slice(1)}`
    : src;

  return (
    <div className="max-w-5xl mx-auto p-6 md:p-10">
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs text-[var(--text-tertiary)]">
          If this doesn't display inline, your browser may be set to download PDFs automatically.
        </span>
        <a
          href={resolvedSrc}
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs font-medium text-[var(--accent)] hover:text-[var(--accent-soft)] whitespace-nowrap ml-4"
        >
          Open in new tab ↗
        </a>
      </div>
      <div className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl overflow-hidden h-[85vh]">
        <iframe title="Lab documentation" src={resolvedSrc} className="w-full h-full" />
      </div>
    </div>
  );
}

function MarkdownPanel({ content, fallback }: { content?: string; fallback: string }) {
  return (
    <div className="max-w-4xl mx-auto p-6 md:p-10">
      <article className="prose-lab bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl p-6 md:p-10">
        {content ? (
          <ReactMarkdown
            remarkPlugins={[remarkGfm, remarkMath]}
            rehypePlugins={[rehypeKatex]}
            components={{
              // Intercept image rendering to fix absolute paths from the markdown
              img: ({ node: _node, ...props }) => {
                let imgSrc = props.src;
                if (imgSrc && imgSrc.startsWith('/')) {
                  // Remove the leading slash so it appends cleanly to BASE_URL
                  imgSrc = `${import.meta.env.BASE_URL}${imgSrc.slice(1)}`;
                }
                return <img {...props} src={imgSrc} alt={props.alt || ""} className="max-w-full h-auto rounded-lg my-4" />;
              },
            }}
          >
            {content}
          </ReactMarkdown>
        ) : (
          <p className="text-[var(--text-tertiary)] text-sm">{fallback}</p>
        )}
      </article>
    </div>
  );
}

function MediaPanel({ files }: { files: string[] }) {
  if (!files || files.length === 0) {
    return (
      <div className="max-w-4xl mx-auto p-6 md:p-10">
        <div className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl p-10 text-center text-sm text-[var(--text-tertiary)]">
          No videos added yet for this lab. Drop files into{" "}
          <code className="bg-[var(--bg-surface-2)] border border-[var(--border)] rounded px-1.5 py-0.5 text-[var(--accent-soft)]">
            public/media/
          </code>{" "}
          and list them in{" "}
          <code className="bg-[var(--bg-surface-2)] border border-[var(--border)] rounded px-1.5 py-0.5 text-[var(--accent-soft)]">
            src/content/media.ts
          </code>
          .
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto p-6 md:p-10 space-y-6">
      {files.map((file, i) => (
        <div key={file} className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl p-4">
          <div className="text-sm font-medium text-[var(--text-secondary)] mb-3">
            Video {i + 1} of {files.length}
          </div>
          <video
            controls
            className="w-full rounded-lg bg-black"
            src={`${import.meta.env.BASE_URL}media/${file}`}
          >
            Your browser doesn't support embedded video playback.
          </video>
        </div>
      ))}
    </div>
  );
}
