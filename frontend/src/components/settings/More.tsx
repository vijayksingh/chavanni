import React from "react";
import { ChevronRight } from "../ui/icons";

/** Reference text that is needed rarely, such as terminal commands, behind a line that names it. */
export const More: React.FC<{ label: string; open?: boolean; children: React.ReactNode }> = ({
  label,
  open,
  children,
}) => (
  <details open={open} className="group text-sm text-ink-muted leading-relaxed">
    <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-ink hover:text-accent [&::-webkit-details-marker]:hidden">
      <ChevronRight className="-ml-0.5 size-3.5 motion-transform group-open:rotate-90" aria-hidden="true" />
      {label}
    </summary>
    <div className="space-y-2 pt-1.5 pl-4.5">{children}</div>
  </details>
);
