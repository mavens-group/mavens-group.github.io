import type { LabRun } from "../utils/runStore";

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

/** What the student writes. The last section is always the result. */
export interface RunSection extends RecordField {
  before?: boolean; // written before the observations
  lines?: number; // ruled lines printed when it is still empty; default 4
}

export interface RunSchema {
  title: string;
  experiment: string | ((run: LabRun) => string); // its title in the record and on the index page
  apparatus: string[];
  formulae: string[] | ((run: LabRun) => string[]); // "V_H" and "x^2" as in the labs
  columns: RunColumn[]; // the uncertainty of `key` is the column `${key}Err`
  series?: SeriesSchema; // for labs that record whole spectra
  sections: RunSection[];
}

const experimentOf = (run: LabRun) => Number(run.config.experiment ?? 0);

export const RUN_SCHEMAS: Record<string, RunSchema> = {
  pxrd: {
    title: "PXRD Record Book",
    experiment: "Crystallite size, strain and lattice parameter of a powder by X-ray diffraction",
    apparatus: ["Powder X-ray diffractometer with Cu Kα radiation (simulated)", "LaB₆ standard, for the width added by the instrument", "Reference cards of ZnO, CeO₂, TiO₂ and Fe₃O₄"],
    formulae: ["λ = 2 d sin θ", "D = K λ / (β cos θ), with K = 0.9 and β in radians", "β cos θ = K λ / D + 4 ε sin θ  (Williamson–Hall)", "β^2 = FWHM^2 − (U tan^2 θ + V tan θ + W)  (instrument width removed)"],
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
      { key: "aim", label: "Aim", placeholder: "What will you determine from this sample?", before: true, lines: 2 },
      { key: "theory", label: "Theory", placeholder: "Why does a small or strained crystal give broad peaks, and how are the two effects told apart?", before: true, lines: 5 },
      { key: "settings", label: "Procedure", placeholder: "What you did, in order. Why this step, count time and slit? Did you strip Kα₂, and calibrate in the same way?", before: true, lines: 6 },
      { key: "indexing", label: "Indexing", placeholder: "Which reference card matches, which were ruled out, and which peaks are left over?" },
      { key: "calculation", label: "Calculations", placeholder: "One Scherrer size worked out in full, then D and strain from the Williamson–Hall intercept and slope.", lines: 8 },
      { key: "uncertainty", label: "Uncertainty", placeholder: "Standard errors, degrees of freedom and the matching t factor; effect of the Scherrer constant K." },
      { key: "conclusion", label: "Result", placeholder: "Phase, purity, size, strain and lattice parameter, each with its uncertainty." },
    ],
  },
  schrodinger: {
    title: "Schrödinger Equation Record Book",
    experiment: (run) => (experimentOf(run) === 1 ? "Tunnelling of an electron between two wells" : "Energy levels and wavefunctions from the Schrödinger equation"),
    apparatus: ["Computer program that solves the Schrödinger equation by Numerov's method"],
    formulae: (run) =>
      experimentOf(run) === 1
        ? ["V(x) = V_0 (x^2/a^2 − 1)^2", "ΔE = E_1 − E_0 = h / T", "ln(ΔE / V_0^¾) = constant − 6.83 a √V_0  (a in nm, energies in eV)"]
        : ["−(ħ^2/2m) ψ'' + V(x) ψ = E ψ", "Infinite well: E_n = n^2 h^2 / (8 m L^2)", "Harmonic oscillator: E_n = (n + ½) ħω", "Hydrogen-like atom: E_n = −13.6 Z^2 / n^2 eV"],
    columns: [
      { key: "level", label: "n", digits: 0 },
      { key: "l", label: "l", digits: 0 },
      { key: "energy", label: "Energy (eV)", digits: 5 },
      { key: "exact", label: "Exact (eV)", digits: 5 },
      { key: "nodes", label: "Nodes", digits: 0 },
      { key: "barrier", label: "V₀ (eV)", digits: 0 },
      { key: "halfDistance", label: "a (nm)", digits: 2 },
      { key: "splitting", label: "ΔE (meV)", digits: 4 },
      { key: "swing", label: "Swing (fs)", digits: 1 },
    ],
    sections: [
      { key: "aim", label: "Aim", placeholder: "Which system did you solve, and what did you want to find out?", before: true, lines: 2 },
      { key: "equation", label: "Theory", placeholder: "The Schrödinger equation for this potential, its boundary conditions, and why only some energies are allowed.", before: true, lines: 5 },
      { key: "procedure", label: "Procedure", placeholder: "What you set, what you varied, and what you recorded.", before: true, lines: 5 },
      { key: "levels", label: "Calculations", placeholder: "Which plot is straight, and what does its slope mean? Work out the quantity you were looking for from it.", lines: 8 },
      { key: "waves", label: "Wavefunctions", placeholder: "Number of nodes, symmetry, and where the electron is most likely to be found." },
      { key: "compare", label: "Comparison and uncertainty", placeholder: "Your values against the exact ones or the formula. For an unknown system: how sure are you?" },
      { key: "conclusion", label: "Result", placeholder: "State the result with its uncertainty, and what it shows." },
    ],
  },
  qe: {
    title: "Quantum ESPRESSO Record Book",
    experiment: (run) => `Convergence of a density-functional calculation: ${run.label.replace("Convergence task: ", "").toLowerCase()}`,
    apparatus: ["Quantum ESPRESSO 7.5 (pw.x), PBE functional, PAW pseudopotentials"],
    formulae: ["Plane waves kept: ħ^2 |k + G|^2 / 2m ≤ cutoff", "Error of a setting = |E − E(best setting)| / number of atoms", "Charged molecule in a box of length L: error ∝ q^2 / L"],
    columns: [
      { key: "cutoff", label: "Cutoff (Ry)", digits: 0 },
      { key: "size", label: "Cell or k-points" },
      { key: "mt", label: "MT correction" },
      { key: "energy", label: "E per atom (Ry)", digits: 5 },
      { key: "gap", label: "Gap (eV)", digits: 3 },
      { key: "moment", label: "Moment (μB)", digits: 2 },
    ],
    sections: [
      { key: "aim", label: "Aim", placeholder: "Which system, which quantity, and how accurate must it be?", before: true, lines: 2 },
      { key: "theory", label: "Theory", placeholder: "What do the cutoff and the k-points or box size control, and why must the result stop depending on them?", before: true, lines: 5 },
      { key: "procedure", label: "Procedure", placeholder: "Which setting you varied, which you kept fixed, and in what order.", before: true, lines: 5 },
      { key: "convergence", label: "Convergence", placeholder: "How the energy and the gap or moment change with the cutoff, and with the k-points or box size. For a molecule: what does the MT correction change?", lines: 6 },
      { key: "own", label: "Your own run", placeholder: "What you ran in Colab, and how it compares with the stored run." },
      { key: "conclusion", label: "Result", placeholder: "The settings you would use, and the converged result with its uncertainty." },
    ],
  },
  "nonlinear-ode": {
    title: "Non-linear ODE Record Book",
    experiment: (run) => (run.code ? run.label : (["Period of a pendulum at large angles", "Order of accuracy of a numerical method", "Sensitive dependence in the Lorenz system"][experimentOf(run)] ?? run.label)),
    apparatus: ["Computer program that integrates the equations of motion (Runge–Kutta 4 for reference)"],
    formulae: (run) =>
      [
        ["θ'' = −(g/L) sin θ", "T ≈ 2π √(L/g) (1 + θ_0^2/16 + 11 θ_0^4/3072), with θ_0 in radians"],
        ["θ'' = −(g/L) sin θ", "error = C h^p, so log(error) = log C + p log h"],
        ["dx/dt = σ (y − x),  dy/dt = x (ρ − z) − y,  dz/dt = x y − β z", "ln δ(t) = ln δ_0 + λ t"],
      ][run.code ? (run.label.includes("Lorenz") ? 2 : 0) : experimentOf(run)] ?? [],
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
      { key: "aim", label: "Aim", placeholder: "Which experiment, and what did you want to find out?", before: true, lines: 2 },
      { key: "theory", label: "Theory", placeholder: "The equation, why it has no simple solution, and what you expect.", before: true, lines: 5 },
      { key: "method", label: "Procedure", placeholder: "What you varied, how you measured it, and why that integrator and step.", before: true, lines: 5 },
      { key: "analysis", label: "Calculations", placeholder: "What the shape or slope of your graph means, with the result worked out.", lines: 8 },
      { key: "uncertainty", label: "Uncertainty", placeholder: "Timing scatter, fit error or run-to-run spread." },
      { key: "conclusion", label: "Result", placeholder: "Result with its uncertainty, compared with theory." },
    ],
  },
  ftir: {
    title: "ATR-FTIR Record Book",
    experiment: "Surface molecule of an oxide nanoparticle and its coverage by ATR-FTIR spectroscopy",
    apparatus: ["FTIR spectrometer with a single-reflection diamond ATR accessory (simulated)", "Oxide nanoparticle powder, as received and dried"],
    formulae: ["A = −log_10 (I / I_0), with I_0 from the clean crystal", "Probe depth ∝ 1 / ν", "Coverage = (A_s ν_s / S_s) / (A_o ν_o / S_o), s: surface band, o: oxide band"],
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
      { key: "aim", label: "Aim", placeholder: "What will you identify and measure?", before: true, lines: 2 },
      { key: "theory", label: "Theory", placeholder: "Why does a molecule absorb at certain wavenumbers, and what does the ATR crystal do?", before: true, lines: 5 },
      { key: "settings", label: "Procedure", placeholder: "What you did, in order. Why this resolution and number of scans? When did you take the background, and what did drying change?", before: true, lines: 6 },
      { key: "evidence", label: "Evidence", placeholder: "Which bands are present, which expected ones are absent, and what does each rule in or out?", lines: 6 },
      { key: "alternative", label: "Strongest alternative", placeholder: "Which other molecule came closest, and which observation excludes it?" },
      { key: "coverage", label: "Calculations", placeholder: "Areas, positions and strengths used, with the coverage and its uncertainty. Why a ratio and not a height?", lines: 8 },
      { key: "conclusion", label: "Result", placeholder: "Oxide, surface molecule and coverage, with your confidence in each." },
    ],
  },
  uvvis: {
    title: "UV-Vis Record Book",
    experiment: "Band gap and particle size of an oxide film by UV-Vis spectroscopy",
    apparatus: ["UV-Vis spectrophotometer, 250 to 800 nm (simulated)", "Nanoparticle films of three thicknesses, and a blank substrate"],
    formulae: ["A = −log_10 T", "Direct gap: (A hν)^2 = B (hν − E_g)", "Indirect gap: (A hν)^½ = B (hν − E_g)", "E_g = E_bulk + (h^2 / 8 R^2) (1/m_e + 1/m_h)"],
    columns: [
      { key: "specimen", label: "Specimen" },
      { key: "slit", label: "Slit (nm)", digits: 1 },
      { key: "averages", label: "Scans averaged", digits: 0 },
      { key: "max", label: "Highest absorbance", digits: 3 },
    ],
    series: { x0: 250, dx: 1, xLabel: "Wavelength (nm)", yLabel: "Absorbance" },
    sections: [
      { key: "aim", label: "Aim", placeholder: "What will you determine from this film?", before: true, lines: 2 },
      { key: "theory", label: "Theory", placeholder: "What sets the absorption edge, and why does it move when the particles are small?", before: true, lines: 5 },
      { key: "settings", label: "Procedure", placeholder: "What you did, in order. Why this film thickness, slit and number of scans? Which scan is the blank?", before: true, lines: 6 },
      { key: "transition", label: "Direct or indirect", placeholder: "How straight is each Tauc plot, over how wide a range? Why did you choose this one?" },
      { key: "calculation", label: "Calculations", placeholder: "Band gap from the fit, then the shift from the bulk gap and the particle radius.", lines: 8 },
      { key: "uncertainty", label: "Uncertainty", placeholder: "Fit error, and how far the gap moves when you shift the window or use another film. Carry it through to R." },
      { key: "conclusion", label: "Result", placeholder: "Transition type, band gap and radius with uncertainties, and what the model leaves out." },
    ],
  },
  "hall-effect": {
    title: "Hall Effect Record Book",
    experiment: "Carrier density, mobility and band gap of a semiconductor from the Hall effect",
    apparatus: ["Hall bar on a stage heated and cooled from 80 to 500 K (simulated)", "Electromagnet, constant-current source and two voltmeters"],
    formulae: ["V_H = [V(+I,+B) − V(+I,−B) − V(−I,+B) + V(−I,−B)] / 4", "R_H = V_H t / (I B)", "N = 1 / (e |R_H|)", "ρ = V_L w t / (I L),  μ = |R_H| / ρ", "ln(V_L / I) = E_g / (2 k T) + constant, at high T"],
    columns: [
      { key: "T", label: "T (K)", digits: 0 },
      { key: "I", label: "I (mA)", digits: 2 },
      { key: "B", label: "B (T)", digits: 2 },
      { key: "VH", label: "V_H (mV)", digits: 4 },
      { key: "VL", label: "V_L (mV)", digits: 4 },
    ],
    sections: [
      { key: "aim", label: "Aim", placeholder: "What will you determine, and how well do you need to know it?", before: true, lines: 2 },
      { key: "theory", label: "Theory", placeholder: "Where does the Hall voltage come from, and what do its sign and size tell you?", before: true, lines: 5 },
      { key: "plan", label: "Procedure", placeholder: "What you did, in order. Why these currents, fields and temperatures? How did you limit heating and cancel the offsets?", before: true, lines: 6 },
      { key: "calculation", label: "Calculations", placeholder: "The Hall coefficient, doping, resistivity, mobility and band gap worked out from your own slopes, with units.", lines: 10 },
      { key: "uncertainty", label: "Uncertainty", placeholder: "Combine the slope error with the thickness and field calibration. Which term dominates?" },
      { key: "discussion", label: "Discussion", placeholder: "Where does conduction become intrinsic? Did the Hall sign change, and why?" },
      { key: "conclusion", label: "Result", placeholder: "State each result with its uncertainty." },
    ],
  },
};
