import MavensLogo from "../components/MavensLogo";
import ThemeSwitcher from "../components/ThemeSwitcher";
import LabsMenu from "./LabsMenu";

/** The site's own bar: where you are, and settings that apply everywhere. Nothing about a lab goes here. */
export function SiteBar({ current }: { current?: string }) {
  return (
    <div className="fw-site-bar">
      <div className="fw-bar-inner">
        <div className="fw-site-nav">
          <a href="#" className="fw-brand" aria-label="MAVENs Virtual Lab, home"><MavensLogo className="fw-logo" /><span>Virtual Lab</span></a>
          <LabsMenu current={current} />
        </div>
        <ThemeSwitcher />
      </div>
    </div>
  );
}

/** One lab's bar: its name and its own pages. Stays in view while the page scrolls. */
export function LabBar<K extends string>({ name, tabs, current, onOpen }: { name: string; tabs: Array<[K, string]>; current: K; onOpen: (tab: K) => void }) {
  return (
    <div className="fw-lab-bar">
      <div className="fw-bar-inner">
        <h1 className="fw-lab-name">{name}</h1>
        <div className="fw-tabs" role="tablist" aria-label={name}>
          {tabs.map(([id, label]) => <button key={id} role="tab" aria-selected={current === id} onClick={() => onOpen(id)}>{label}</button>)}
        </div>
      </div>
    </div>
  );
}
