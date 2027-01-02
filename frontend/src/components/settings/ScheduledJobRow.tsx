import React, { useEffect, useState } from "react";
import type { components } from "../../api/schema";
import { CRON_PRESETS, cronInWords } from "../../lib/cron";
import { formatDayMonth, formatIstDayAndTime } from "../../lib/istDate";
import { Button, Input, Select, Switch } from "../ui";
import { cx } from "../ui/cx";
import { RotateCcw } from "../ui/icons";
import { RowName } from "./SettingsHeading";

type ScheduledJobDto = components["schemas"]["ScheduledJobDto"];

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

const CUSTOM = "__custom__";

export const ScheduledJobRow: React.FC<{
  job: ScheduledJobDto;
  draft: string;
  onDraft: (cron: string) => void;
  busy: boolean;
  /** Another job is running, or this one can't run here. */
  cantRun: boolean;
  cantRunReason?: string;
  onToggle: (enabled: boolean) => void;
  onSave: () => void;
  onRun: () => void;
}> = ({ job, draft, onDraft, busy, cantRun, cantRunReason, onToggle, onSave, onRun }) => {
  const [typing, setTyping] = useState(false);
  // Saved, so it can be said in words again. A refused schedule stays as it was typed.
  useEffect(() => setTyping(false), [job.cron]);
  const cron = draft.trim();
  const dirty = cron !== job.cron;
  // A schedule with no words for it can only be read, or changed, as cron.
  const custom = typing || cronInWords(cron) === null;
  const choices = [cron, job.cron, ...CRON_PRESETS].filter(
    (c, i, all) => cronInWords(c) && all.findIndex((d) => cronInWords(d) === cronInWords(c)) === i
  );
  const lastRun = job.last_started_at ? formatIstDayAndTime(job.last_started_at) : "";
  const failed = job.last_status === "failed";
  return (
    <tr>
      <td>
        <div className="st-lead flex items-center gap-3">
          <Switch
            checked={job.enabled}
            disabled={busy}
            aria-label={`Toggle ${job.label}`}
            onCheckedChange={onToggle}
          />
          <RowName>{job.label}</RowName>
        </div>
      </td>
      <td>
        <div className="flex flex-wrap items-center gap-1.5">
          <Select
            label={`Schedule for ${job.label}`}
            size="sm"
            className="st-schedule"
            value={custom ? CUSTOM : cron}
            onValueChange={(next) => {
              setTyping(next === CUSTOM);
              if (next !== CUSTOM) onDraft(next);
            }}
            options={[
              ...choices.map((c) => ({ value: c, label: cronInWords(c) ?? c })),
              { value: CUSTOM, label: "Custom (cron)" },
            ]}
          />
          {custom && (
            <Input
              type="text"
              size="sm"
              mono
              aria-label={`Cron expression for ${job.label}`}
              title="Minute, hour, day of month, month, day of week"
              value={draft}
              onChange={(e) => {
                setTyping(true);
                onDraft(e.target.value);
              }}
              className="!w-32"
            />
          )}
        </div>
      </td>
      <td className="text-sm whitespace-nowrap">
        <span className="st-short text-ink-muted">Next: </span>
        {job.enabled && job.next_run_at ? capital(formatIstDayAndTime(job.next_run_at)) : "Paused"}
      </td>
      <td className="text-sm">
        <span className="st-short text-ink-muted">Last: </span>
        {job.last_status ? (
          <>
            <span className={cx("whitespace-nowrap", failed && "font-semibold text-error")}>
              {job.last_status === "ok"
                ? capital(lastRun || "ok")
                : capital(`${job.last_status} ${lastRun}`)}
            </span>
            {job.last_data_date && (
              <span className="st-under whitespace-nowrap text-ink-muted">
                {job.job_name === "sync-fund-costs" ? "Downloaded" : "Data as of"}{" "}
                {formatDayMonth(job.last_data_date)}
              </span>
            )}
            {job.last_error && (
              <span title={job.last_error} className="line-clamp-2 max-w-64 text-error wrap-anywhere">
                {job.last_error}
              </span>
            )}
          </>
        ) : (
          <span className="text-ink-muted">Never</span>
        )}
      </td>
      <td>
        {dirty ? (
          <Button
            size="sm"
            disabled={busy}
            aria-label={`Save schedule for ${job.label}`}
            onClick={onSave}
          >
            Save
          </Button>
        ) : busy ? (
          <span className="text-sm text-ink-muted">Working…</span>
        ) : failed ? (
          <Button
            size="sm"
            icon={<RotateCcw />}
            disabled={cantRun}
            title={cantRunReason}
            aria-label={`Try ${job.label} again`}
            onClick={onRun}
          >
            Try again
          </Button>
        ) : null}
      </td>
    </tr>
  );
};
