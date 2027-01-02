import React from "react";
import { cx } from "../ui/cx";

/** One thing to know at a glance: a strong line, and a quiet one under it with the particulars. */
export const StatusFact: React.FC<{
  tone: "gain" | "warning" | "muted";
  icon: React.ReactNode;
  title: string;
  children?: React.ReactNode;
}> = ({ tone, icon, title, children }) => (
  <div className="flex min-w-0 items-start gap-2.5">
    <span
      aria-hidden="true"
      className={cx(
        "mt-0.5 shrink-0 [&>svg]:size-4.5",
        { gain: "text-gain", warning: "text-warning", muted: "text-ink-muted" }[tone]
      )}
    >
      {icon}
    </span>
    <div className="min-w-0">
      <p className="text-md font-semibold">{title}</p>
      {children && <div className="mt-0.5 text-sm text-ink-muted wrap-anywhere">{children}</div>}
    </div>
  </div>
);
