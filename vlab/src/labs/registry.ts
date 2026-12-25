// Every lab, in the order shown on the home page. Each gives `useLab`, a plain
// description drawn by the framework.
import type { CodeTask, LabView } from "../framework/types";
import { MEDIA_MANIFEST } from "../content/media";
import { useFtirLab } from "./ftir";
import { useHallLab } from "./hall";
import { useNonlinearLab } from "./nonlinear";
import { NONLINEAR_TASKS } from "./nonlinearTasks";
import { usePxrdLab } from "./pxrd";
import { useQeLab } from "./qe";
import { useSchrodingerLab } from "./schrodinger";
import { useUvvisLab } from "./uvvis";
import { ftirPicture, hallPicture, lorenzPicture, pxrdPicture, qePicture, schrodingerPicture, uvvisPicture } from "./pictures";
import pxrdDocs from "../content/docs/pxrd.md?raw";
import pxrdRecord from "../content/records/pxrd.md?raw";
import ftirDocs from "../content/docs/ftir.md?raw";
import ftirRecord from "../content/records/ftir.md?raw";
import uvvisDocs from "../content/docs/uvvis.md?raw";
import uvvisRecord from "../content/records/uvvis.md?raw";
import qeDocs from "../content/docs/qe.md?raw";
import qeRecord from "../content/records/qe.md?raw";
import schrodingerDocs from "../content/docs/schrodinger.md?raw";
import schrodingerRecord from "../content/records/schrodinger.md?raw";
import nonlinearBvpDocs from "../content/docs/nonlinear-bvp.md?raw";
import nonlinearBvpRecord from "../content/records/nonlinear-bvp.md?raw";
import hallDocs from "../content/docs/hall-effect.md?raw";
import hallRecord from "../content/records/hall-effect.md?raw";

export type Picture = Array<Array<[number, number]>>;

export interface LabEntry {
  id: string;
  name: string;
  description: string;
  picture: () => Picture;
  docs: string;
  record: string;
  media: string[];
  tasks?: CodeTask[]; // programs to write, on a page of their own
  useLab: () => LabView;
}

export const LABS: LabEntry[] = [
  { id: "pxrd", name: "Powder XRD", description: "Identify a powder and measure its crystallite size, strain and lattice.", picture: pxrdPicture, docs: pxrdDocs, record: pxrdRecord, media: MEDIA_MANIFEST.pxrd, useLab: usePxrdLab },
  { id: "hall-effect", name: "Hall effect", description: "Find the doping, mobility and band gap of a semiconductor.", picture: hallPicture, docs: hallDocs, record: hallRecord, media: MEDIA_MANIFEST.hallEffect, useLab: useHallLab },
  { id: "uvvis", name: "UV-Vis spectroscopy", description: "Band gap and particle size of a nanoparticle film.", picture: uvvisPicture, docs: uvvisDocs, record: uvvisRecord, media: MEDIA_MANIFEST.uvvis, useLab: useUvvisLab },
  { id: "ftir", name: "ATR-FTIR spectroscopy", description: "Identify the molecule on a nanoparticle and measure its coverage.", picture: ftirPicture, docs: ftirDocs, record: ftirRecord, media: MEDIA_MANIFEST.ftir, useLab: useFtirLab },
  { id: "qe", name: "Quantum ESPRESSO", description: "Converge DFT runs of crystals and molecules, then run your own in Colab.", picture: qePicture, docs: qeDocs, record: qeRecord, media: MEDIA_MANIFEST.qe, useLab: useQeLab },
  { id: "schrodinger", name: "Schrödinger equation", description: "Energy levels of a well, an oscillator and the hydrogen atom, and tunnelling between two wells.", picture: schrodingerPicture, docs: schrodingerDocs, record: schrodingerRecord, media: MEDIA_MANIFEST.schrodinger, useLab: useSchrodingerLab },
  { id: "nonlinear-ode", name: "Non-linear ODE", description: "A large-angle pendulum, the chaos of the Lorenz system, and solvers you write yourself.", picture: lorenzPicture, docs: nonlinearBvpDocs, record: nonlinearBvpRecord, media: MEDIA_MANIFEST.nonlinearOde, tasks: NONLINEAR_TASKS, useLab: useNonlinearLab },
];
