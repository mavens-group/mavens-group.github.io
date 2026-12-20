import { useMemo } from "react";
import type { LabEntry, Picture } from "../labs/registry";
import { SiteBar } from "./TopBar";

/** A quiet line drawing of a lab's own data. */
function Sketch({ picture }: { picture: () => Picture }) {
  const paths = useMemo(() => {
    const lines = picture();
    const all = lines.flat();
    const [x0, x1] = [Math.min(...all.map((p) => p[0])), Math.max(...all.map((p) => p[0]))];
    const [y0, y1] = [Math.min(...all.map((p) => p[1])), Math.max(...all.map((p) => p[1]))];
    return lines.map((line) => line.map(([x, y], i) => `${i ? "L" : "M"}${(6 + ((x - x0) / (x1 - x0)) * 468).toFixed(1)} ${(194 - ((y - y0) / (y1 - y0)) * 188).toFixed(1)}`).join(""));
  }, [picture]);
  return <svg className="fw-sketch" viewBox="0 0 480 200" preserveAspectRatio="none" aria-hidden="true">{paths.map((d, i) => <path key={i} d={d} />)}</svg>;
}

export default function Home({ labs }: { labs: LabEntry[] }) {
  return (
    <>
      <SiteBar />
      <main className="fw-home">
        <header><h1>Virtual Lab</h1><p>Seven experiments in materials and computational physics, run in your browser.</p></header>
        <div className="fw-tiles">
          {labs.map((lab) => (
            <a key={lab.id} href={`#${lab.id}`} className="fw-tile">
              <Sketch picture={lab.picture} />
              <h2>{lab.name}</h2>
              <p>{lab.description}</p>
            </a>
          ))}
        </div>
      </main>
    </>
  );
}
