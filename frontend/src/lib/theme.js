import { useEffect, useState } from "react";

export function useTheme() {
  const [mode, setMode] = useState(() => {
    try {
      return localStorage.getItem("bd-theme") || "system";
    } catch {
      return "system";
    }
  });
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: light)");
    const apply = () => {
      const resolved = mode === "system" ? (mq.matches ? "light" : "dark") : mode;
      document.documentElement.setAttribute("data-theme", resolved);
    };
    apply();
    mq.addEventListener("change", apply);
    try {
      localStorage.setItem("bd-theme", mode);
    } catch {}
    return () => mq.removeEventListener("change", apply);
  }, [mode]);
  return [mode, setMode];
}
