import { useEffect, useState } from "react";
import { ThemeProvider } from "./theme/ThemeContext";
import Home from "./framework/Home";
import LabPage from "./framework/LabPage";
import LabShell from "./components/LabShell";
import { LABS } from "./labs/registry";

const labInAddress = () => window.location.hash.slice(1);

/** The address names the lab (…/vlab/#hall-effect), so Back works and a lab can be linked to. */
function Pages() {
  const [id, setId] = useState(labInAddress);
  useEffect(() => {
    const follow = () => {
      setId(labInAddress());
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, []);

  const lab = LABS.find((l) => l.id === id);
  useEffect(() => {
    document.title = lab ? `${lab.name} · MAVENs Virtual Lab` : "MAVENs Virtual Lab";
  }, [lab]);

  if (!lab) return <Home labs={LABS} />;
  const Page = lab.page;
  return (
    <LabShell key={lab.id} labId={lab.id} name={lab.name} docs={lab.docs} record={lab.record} media={lab.media}>
      {lab.useLab ? <LabPage useLab={lab.useLab} /> : Page && <Page />}
    </LabShell>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <Pages />
    </ThemeProvider>
  );
}
