import { useEffect, useState } from "react";
import { Printer } from "lucide-react";
import { Rich } from "../framework/parts";
import { printBook, printIndex } from "../utils/printRecord";
import { formatDate, recordIndex, type IndexEntry } from "../utils/record";
import { setInIndex } from "../utils/runStore";
import { loadStudent, saveStudent, type StudentInfo } from "../utils/runReport";

const BUTTON = "fw-button inline-flex items-center gap-1.5";

/** The first page of the record book: whose it is, and which experiments of all the labs are in it. */
export default function RecordIndex() {
  const [student, setStudent] = useState<StudentInfo>(loadStudent);
  const [, redraw] = useState(0);
  useEffect(() => saveStudent(student), [student]);
  const entries = recordIndex();
  const none = !entries.some((e) => e.included);
  const choose = (e: IndexEntry, choice: Parameters<typeof setInIndex>[2]) => {
    setInIndex(e.lab, e.run.id, choice);
    redraw((n) => n + 1);
  };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap justify-end gap-2">
        <button className={BUTTON} onClick={() => printIndex(student)}><Printer size={13} /> Print index page</button>
        <button className={BUTTON} disabled={none} onClick={() => printBook(student)}><Printer size={13} /> Print the whole record</button>
      </div>
      <div className="fw-panel grid sm:grid-cols-2 gap-3">
        {([["name", "Name"], ["regNo", "Registration no."], ["course", "Course / batch"], ["institution", "Institution"]] as const).map(([key, label]) => (
          <label key={key} className="text-xs text-[var(--text-tertiary)]">
            <span className="block mb-1">{label}</span>
            <input className="fw-field" value={student[key]} onChange={(e) => setStudent((s) => ({ ...s, [key]: e.target.value }))} />
          </label>
        ))}
      </div>
      <div className="fw-panel">
        <h3 className="text-sm font-medium text-[var(--text-secondary)] mb-1">Experiments</h3>
        <p className="text-xs text-[var(--text-tertiary)] mb-3">Your runs from all the labs. Tick the ones that belong in your record. They are numbered by date, and you can type another number.</p>
        {entries.length === 0 ? <p className="text-sm text-[var(--text-tertiary)]">No experiment recorded yet.</p> : (
          <div className="fw-table-scroll" style={{ maxHeight: "none" }}>
            <table className="fw-table" data-testid="record-index">
              <thead><tr><th scope="col">In record</th><th scope="col" className="fw-words">Expt. No.</th><th scope="col" className="fw-words">Date</th><th scope="col" className="fw-words">Title</th></tr></thead>
              <tbody>
                {entries.map((e) => (
                  <tr key={`${e.lab} ${e.run.id}`}>
                    <td><input type="checkbox" aria-label={`In record: ${e.title}, ${e.run.label}, run ${e.run.number}`} checked={e.included} onChange={(x) => choose(e, { inRecord: x.target.checked })} /></td>
                    <td className="fw-words"><input aria-label={`Experiment number: ${e.title}, run ${e.run.number}`} className="fw-field fw-field-small" style={{ width: 56 }} disabled={!e.included} value={e.run.exptNo ?? ""} placeholder={e.number || "—"} onChange={(x) => choose(e, { exptNo: x.target.value })} /></td>
                    <td className="fw-words">{formatDate(e.run.startedAt)}</td>
                    <td className="fw-words" style={{ whiteSpace: "normal" }}><Rich text={e.title} /><br /><span className="text-[var(--text-tertiary)]">{e.run.label}, run {e.run.number}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="text-xs text-[var(--text-tertiary)] mt-3">Print on both sides of the paper. Each experiment starts on a right-hand page, and graphs have the left-hand pages.</p>
      </div>
    </div>
  );
}
