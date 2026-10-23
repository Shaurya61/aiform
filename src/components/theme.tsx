"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

export type ThemePreference = "light" | "dark" | "system";

const STORAGE_KEY = "sayso-theme";

/**
 * Runs before first paint (inlined in <head>) so the page never flashes the
 * wrong theme. Keep it dependency-free.
 */
export const themeScript = `(function(){try{var p=localStorage.getItem("${STORAGE_KEY}")||"system";var d=p==="dark"||(p==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d);}catch(e){}})();`;

function apply(pref: ThemePreference) {
  const dark = pref === "dark" || (pref === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
}

function read(): ThemePreference {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    return v === "light" || v === "dark" ? v : "system";
  } catch {
    return "system";
  }
}

const OPTIONS: { value: ThemePreference; label: string; icon: typeof Sun }[] = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
];

/** Light / Dark / System switch. `compact` shows icons only. */
export function ThemeToggle({ compact, className }: { compact?: boolean; className?: string }) {
  // Unknown until mounted; avoids rendering a mismatched selection on the server.
  const [pref, setPref] = useState<ThemePreference | null>(null);

  useEffect(() => setPref(read()), []);

  useEffect(() => {
    if (pref !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => apply("system");
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [pref]);

  const choose = (value: ThemePreference) => {
    setPref(value);
    try {
      localStorage.setItem(STORAGE_KEY, value);
    } catch {
      // Private mode: the choice still applies for this page view.
    }
    apply(value);
  };

  return (
    <div role="radiogroup" aria-label="Theme" className={cn("inline-flex rounded-md border bg-card p-0.5", className)}>
      {OPTIONS.map(({ value, label, icon: Icon }) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={pref === value}
          aria-label={label}
          title={label}
          onClick={() => choose(value)}
          className={cn(
            "flex flex-1 items-center justify-center gap-1.5 rounded-[5px] px-2 py-1 text-xs transition-colors",
            pref === value ? "bg-accent font-medium text-foreground" : "text-muted-foreground hover:text-foreground",
          )}
        >
          <Icon className="size-3.5" aria-hidden />
          {!compact && label}
        </button>
      ))}
    </div>
  );
}
