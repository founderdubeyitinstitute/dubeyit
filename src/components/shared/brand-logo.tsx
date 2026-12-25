import React from "react";
import { cn } from "@/lib/utils";

interface BrandLogoProps {
  subtitle?: string;
  accent?: "indigo" | "emerald" | "blue" | "royal" | "slate";
  dark?: boolean;
  className?: string;
}

const ACCENT_BG = {
  indigo: "from-indigo-600 to-cyan-500",
  emerald: "from-emerald-600 to-teal-500",
  blue: "from-blue-600 to-indigo-600",
  royal: "from-blue-700 to-sky-500",
  slate: "from-slate-800 to-indigo-700",
};

export function BrandLogo({
  subtitle = "Dubey IT Group",
  accent = "indigo",
  dark = false,
  className,
}: BrandLogoProps) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <div
        className={cn(
          "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white font-display font-bold text-sm shadow-sm",
          ACCENT_BG[accent]
        )}
      >
        D
      </div>
      <div className="leading-tight">
        <div
          className={cn(
            "font-display font-bold text-sm tracking-tight",
            dark ? "text-white" : "text-slate-900"
          )}
        >
          {subtitle}
        </div>
        <div
          className={cn(
            "text-[10px] font-medium tracking-wide uppercase",
            dark ? "text-slate-400" : "text-slate-500"
          )}
        >
          Dubey IT Group
        </div>
      </div>
    </div>
  );
}
