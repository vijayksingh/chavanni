import React from "react";
import { cx } from "../ui/cx";
import "./plainTable.css";

/**
 * A table without a frame, for a card that is already one. In a narrow card each row stacks, so
 * nothing scrolls sideways: the first cell and any `st-wide` cell take a line of their own, and
 * `st-short` text names a figure whose column heading is gone.
 */
export const PlainTable: React.FC<{ className?: string; children: React.ReactNode }> = ({
  className,
  children,
}) => (
  <div className="st-table-room">
    <table className={cx("cv-ledger-table st-table", className)}>{children}</table>
  </div>
);
