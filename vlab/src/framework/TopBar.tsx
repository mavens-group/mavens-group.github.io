import type { ReactNode } from "react";
import MavensLogo from "../components/MavensLogo";
import ThemeSwitcher from "../components/ThemeSwitcher";

export default function TopBar({ children }: { children?: ReactNode }) {
  return (
    <div className="fw-bar">
      <div className="fw-bar-inner">
        <a href="#" className="fw-brand" aria-label="MAVENs Virtual Lab, all labs"><MavensLogo className="fw-logo" /><span>Virtual Lab</span></a>
        {children}
        <ThemeSwitcher />
      </div>
    </div>
  );
}
