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
  digits?: number; // numbers only
}

export interface SeriesSchema {
  x0: number;
  dx: number;
  xLabel: string;
  yLabel: string;
  reversed?: boolean; // large values on the left
}

export interface RunSchema {
  title: string;
  columns: RunColumn[];
  series?: SeriesSchema; // for labs that record whole spectra
  sections: RecordField[];
}

export const RUN_SCHEMAS: Record<string, RunSchema> = {
  pxrd: {
    title: "PXRD Record Book",
    columns: [
      { key: "card", label: "Card" },
      { key: "hkl", label: "hkl" },
      { key: "twoTheta", label: "2θ (°)", digits: 3 },
      { key: "twoThetaErr", label: "± (°)", digits: 3 },
      { key: "fwhm", label: "FWHM (°)", digits: 3 },
      { key: "fwhmErr", label: "± (°) ", digits: 3 },
      { key: "step", label: "Step (°)", digits: 2 },
      { key: "time", label: "Time (s)", digits: 1 },
      { key: "slit", label: "Slit (°)" },
      { key: "ka2", label: "Kα₂" },
    ],
    sections: [
      { key: "aim", label: "1. Aim", placeholder: "What will you determine from this sample?" },
      { key: "settings", label: "2. Choice of settings", placeholder: "Why this step, count time and slit? Did you strip Kα₂, and calibrate in the same way?" },
      { key: "indexing", label: "3. Indexing", placeholder: "Which reference card matches, which were ruled out, and which peaks are left over?" },
      { key: "calculation", label: "4. Calculation", placeholder: "One Scherrer size worked out in full, then D and strain from the Williamson–Hall intercept and slope." },
      { key: "uncertainty", label: "5. Uncertainty", placeholder: "Standard errors, degrees of freedom and the matching t factor; effect of the Scherrer constant K." },
      { key: "conclusion", label: "6. Conclusion", placeholder: "Phase, purity, size, strain and lattice parameter, each with its uncertainty." },
    ],
  },
  schrodinger: {
    title: "Schrödinger Equation Record Book",
    columns: [
      { key: "level", label: "n", digits: 0 },
      { key: "l", label: "l", digits: 0 },
      { key: "energy", label: "Energy (eV)", digits: 5 },
      { key: "exact", label: "Exact (eV)", digits: 5 },
      { key: "nodes", label: "Nodes", digits: 0 },
    ],
    sections: [
      { key: "aim", label: "1. Aim", placeholder: "Which system did you solve, and what did you want to find out?" },
      { key: "equation", label: "2. The equation", placeholder: "Write the Schrödinger equation for this potential and its boundary conditions." },
      { key: "levels", label: "3. Energy levels", placeholder: "How does the energy depend on n? Which plot is straight, and what does its slope mean?" },
      { key: "waves", label: "4. Wavefunctions", placeholder: "Number of nodes, symmetry, and where the electron is most likely to be found." },
      { key: "compare", label: "5. Comparison", placeholder: "Calculated against exact energies. For an unknown system: which one is it, and how sure are you?" },
      { key: "conclusion", label: "6. Conclusion", placeholder: "What sets the spacing of the levels in this system?" },
    ],
  },
  qe: {
    title: "Quantum ESPRESSO Record Book",
    columns: [
      { key: "cutoff", label: "Cutoff (Ry)", digits: 0 },
      { key: "size", label: "Cell or k-points" },
      { key: "energy", label: "E per atom (Ry)", digits: 5 },
      { key: "gap", label: "Gap (eV)", digits: 3 },
      { key: "moment", label: "Moment (μB)", digits: 2 },
    ],
    sections: [
      { key: "aim", label: "1. Aim", placeholder: "Which system, and which quantity?" },
      { key: "convergence", label: "2. Convergence", placeholder: "How the energy and the gap or moment change with the cutoff, and with the k-points or cell size." },
      { key: "own", label: "3. Your own run", placeholder: "What you ran in Colab, and how it compares with the stored run." },
      { key: "conclusion", label: "4. Conclusion", placeholder: "The settings you would use, and the result." },
    ],
  },
  "nonlinear-ode": {
    title: "Non-linear ODE Record Book",
    columns: [
      { key: "experiment", label: "Experiment" },
      { key: "angle", label: "θ₀ (°)", digits: 0 },
      { key: "length", label: "L (m)", digits: 1 },
      { key: "period", label: "T (s)", digits: 4 },
      { key: "method", label: "Method" },
      { key: "dt", label: "Step (s)", digits: 3 },
      { key: "error", label: "Error (rad)", digits: 8 },
      { key: "rho", label: "ρ" },
      { key: "lambda", label: "λ (1/s)", digits: 3 },
    ],
    sections: [
      { key: "aim", label: "1. Aim", placeholder: "Which experiment, and what did you want to find out?" },
      { key: "method", label: "2. Method", placeholder: "What you varied, how you measured it, and why that integrator and step." },
      { key: "analysis", label: "3. Analysis", placeholder: "Your plot and what its shape or slope means." },
      { key: "uncertainty", label: "4. Uncertainty", placeholder: "Timing scatter, fit error or run-to-run spread." },
      { key: "conclusion", label: "5. Conclusion", placeholder: "Result with its uncertainty, compared with theory." },
    ],
  },
  ftir: {
    title: "ATR-FTIR Record Book",
    columns: [
      { key: "what", label: "Recorded" },
      { key: "centre", label: "Centre (cm⁻¹)", digits: 1 },
      { key: "centreErr", label: "±", digits: 1 },
      { key: "width", label: "Width (cm⁻¹)", digits: 1 },
      { key: "area", label: "Area (cm⁻¹)", digits: 3 },
      { key: "areaErr", label: "± ", digits: 3 },
      { key: "assignment", label: "Assignment" },
    ],
    series: { x0: 400, dx: 2, xLabel: "Wavenumber (cm⁻¹)", yLabel: "Detector signal", reversed: true },
    sections: [
      { key: "aim", label: "1. Aim", placeholder: "What will you identify and measure?" },
      { key: "settings", label: "2. Choice of settings", placeholder: "Why this resolution and number of scans? When did you take the background? Did you dry the sample, and what changed?" },
      { key: "evidence", label: "3. Evidence", placeholder: "Which bands are present, which expected ones are absent, and what does each rule in or out?" },
      { key: "alternative", label: "4. Strongest alternative", placeholder: "Which other molecule came closest, and which observation excludes it?" },
      { key: "coverage", label: "5. Coverage", placeholder: "Areas, positions and strengths used, with the calculation and its uncertainty. Why a ratio and not a height?" },
      { key: "conclusion", label: "6. Conclusion", placeholder: "Oxide, surface molecule and coverage, with your confidence in each." },
    ],
  },
  uvvis: {
    title: "UV-Vis Record Book",
    columns: [
      { key: "specimen", label: "Specimen" },
      { key: "slit", label: "Slit (nm)", digits: 1 },
      { key: "averages", label: "Scans averaged", digits: 0 },
      { key: "max", label: "Highest absorbance", digits: 3 },
    ],
    series: { x0: 250, dx: 1, xLabel: "Wavelength (nm)", yLabel: "Absorbance" },
    sections: [
      { key: "aim", label: "1. Aim", placeholder: "What will you determine from this film?" },
      { key: "settings", label: "2. Choice of film and settings", placeholder: "Why this film thickness, slit and number of scans? Which scan is the blank?" },
      { key: "transition", label: "3. Direct or indirect", placeholder: "How straight is each Tauc plot, over how wide a range? Why did you choose this one?" },
      { key: "calculation", label: "4. Calculation", placeholder: "Band gap from the fit, then the shift from the bulk gap and the particle radius." },
      { key: "uncertainty", label: "5. Uncertainty", placeholder: "Fit error, and how far the gap moves when you shift the window or use another film. Carry it through to R." },
      { key: "conclusion", label: "6. Conclusion", placeholder: "Transition type, band gap and radius with uncertainties, and what the model leaves out." },
    ],
  },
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
      { key: "calculation", label: "3. Calculation", placeholder: "Show the Hall coefficient, doping, resistivity, mobility and band gap worked out from your own slopes, with units." },
      { key: "uncertainty", label: "4. Uncertainty", placeholder: "Combine the slope error with the thickness and field calibration. Which term dominates?" },
      { key: "discussion", label: "5. Discussion", placeholder: "Where does conduction become intrinsic? Did the Hall sign change, and why?" },
      { key: "conclusion", label: "6. Conclusion", placeholder: "State each result with its uncertainty." },
    ],
  },
};
