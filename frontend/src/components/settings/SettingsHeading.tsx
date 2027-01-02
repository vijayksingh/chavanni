import React from "react";
import { InfoTip } from "../common/InfoTip";

/**
 * A heading on a settings card: 2 for the card, 3 for a part of it. What it means goes behind the
 * mark beside it, not in a line below. The size is on a span, because some themes set every
 * heading in a card to one small size.
 */
export const SettingsHeading: React.FC<{ level?: 2 | 3; about?: string; children: string }> = ({
  level = 2,
  about,
  children,
}) => {
  const Tag = level === 2 ? "h2" : "h3";
  return (
    <div className="flex items-center gap-1.5">
      <Tag className="min-w-0">
        <span className={level === 2 ? "text-xl font-semibold" : "text-lg font-semibold"}>
          {children}
        </span>
      </Tag>
      {about && <InfoTip label={children} explanation={about} />}
    </div>
  );
};

/** An item's name in a row, with a mark for the few that need explaining. */
export const RowName: React.FC<{ about?: string | null; children: string }> = ({ about, children }) => (
  <span className="inline-flex items-center gap-1.5">
    <span className="text-md font-semibold">{children}</span>
    {about && <InfoTip label={children} explanation={about} />}
  </span>
);
