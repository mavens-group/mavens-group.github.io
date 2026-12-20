// Defines the shape of each lab's fillable Record Book — the metadata
// fields, the measurement table columns, and the free-text sections.
// Add a new entry here (and pass it to LabShell as `recordSchema`) when
// wiring up a new lab's worksheet.

export interface RecordField {
  key: string;
  label: string;
  placeholder?: string;
}

export interface RecordSchema {
  title: string;
  meta: RecordField[];
  tableLabel: string;
  tableColumns: RecordField[];
  sections: RecordField[];
}

export const RECORD_SCHEMAS: Record<string, RecordSchema> = {
  pxrd: {
    title: "PXRD Record Book",
    meta: [
      { key: "sampleId", label: "Sample ID" },
      { key: "operator", label: "Operator" },
      { key: "date", label: "Date" },
      { key: "mode", label: "Mode (explore / unknown)" },
    ],
    tableLabel: "Peak measurements",
    tableColumns: [
      { key: "hkl", label: "hkl", placeholder: "1 0 1" },
      { key: "twoTheta", label: "2θ (°)", placeholder: "36.25" },
      { key: "fwhmMeas", label: "FWHM meas. (°)", placeholder: "0.640" },
      { key: "fwhmCorr", label: "FWHM corr. (°)", placeholder: "0.624" },
      { key: "d", label: "D (Scherrer, nm)", placeholder: "13.9" },
    ],
    sections: [
      { key: "objective", label: "1. Objective", placeholder: "What are you trying to determine from this sample?" },
      { key: "whAnalysis", label: "2. Williamson–Hall analysis", placeholder: "Intercept (D) and slope (ε) from your plot, with their standard errors and the degrees of freedom..." },
      { key: "uncertainty", label: "3. Uncertainty and error analysis", placeholder: "Fit uncertainty with the matching Student's t factor; effect of the Scherrer constant K; instrumental correction; why Scherrer and W-H sizes differ..." },
      { key: "phaseId", label: "4. Phase identification", placeholder: "Any secondary phase peaks observed? What detection limit does 'phase-pure' imply?" },
      { key: "conclusion", label: "5. Conclusion", placeholder: "Summarize crystallite size, strain, and phase purity, each with an uncertainty." },
      { key: "reflection", label: "6. Reflection", placeholder: "What was tricky? What would you do differently?" },
    ],
  },
  ftir: {
    title: "ATR-FTIR Record Book",
    meta: [
      { key: "sampleId", label: "Sample ID" },
      { key: "operator", label: "Operator" },
      { key: "date", label: "Date" },
      { key: "mode", label: "Mode (explore / unknown)" },
    ],
    tableLabel: "Observed bands",
    tableColumns: [
      { key: "band", label: "Band (cm⁻¹)", placeholder: "1050" },
      { key: "assignment", label: "Assignment", placeholder: "C–O (ring) stretch" },
      { key: "present", label: "Present?", placeholder: "Yes / No / Weak" },
    ],
    sections: [
      { key: "objective", label: "1. Objective", placeholder: "What are you trying to identify from this spectrum?" },
      { key: "reasoning", label: "2. Reasoning", placeholder: "Which bands are present/absent, and what does that rule in or out?" },
      { key: "uncertainty", label: "3. Evidence classification and uncertainty", placeholder: "Position uncertainty by band class, noise level used to call a band absent; each observation classed as diagnostic / supporting / non-diagnostic; the strongest alternative and what rules it out..." },
      { key: "conclusion", label: "4. Conclusion", placeholder: "Capping agent + metal oxide core identified, with a confidence for each." },
      { key: "reflection", label: "5. Reflection", placeholder: "What was tricky? What would you do differently?" },
    ],
  },
};

// Labs whose simulation records real readings. The Record Book shows these
// columns from the student's own run instead of a table typed in by hand.
export interface RunColumn {
  key: string;
  label: string;
  digits: number;
}

export interface RunSchema {
  title: string;
  columns: RunColumn[];
  sections: RecordField[];
}

export const RUN_SCHEMAS: Record<string, RunSchema> = {
  "hall-effect": {
    title: "Hall Effect Record Book",
    columns: [
      { key: "T", label: "T (K)", digits: 0 },
      { key: "I", label: "I (mA)", digits: 2 },
      { key: "B", label: "B (T)", digits: 2 },
      { key: "VH", label: "V_H (mV)", digits: 4 },
      { key: "VL", label: "V_L (mV)", digits: 4 },
    ],
    sections: [
      { key: "aim", label: "1. Aim", placeholder: "What will you determine, and how well do you need to know it?" },
      { key: "plan", label: "2. Choice of settings", placeholder: "Why these currents, fields and temperatures? How did you limit heating and cancel the offsets?" },
      { key: "calculation", label: "3. Calculation", placeholder: "Show R_H, N, resistivity, mobility and band gap worked out from your own slopes, with units." },
      { key: "uncertainty", label: "4. Uncertainty", placeholder: "Combine the slope error with the thickness and field calibration. Which term dominates?" },
      { key: "discussion", label: "5. Discussion", placeholder: "Where does conduction become intrinsic? Did the Hall sign change, and why?" },
      { key: "conclusion", label: "6. Conclusion", placeholder: "State each result with its uncertainty." },
    ],
  },
};
