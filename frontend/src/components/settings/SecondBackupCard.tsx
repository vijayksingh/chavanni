import { AlertTriangle, CheckCircle2, Clock } from "../ui/icons";
import React, { useEffect, useState } from "react";
import type { components } from "../../api/schema";
import { ApiError } from "../../lib/api";
import { fileSize } from "../../lib/fileSize";
import { formatDayMonth, formatIstDate, formatIstDayAndTime } from "../../lib/istDate";
import { SecondBackupEncryption } from "./SecondBackupEncryption";
import { Button, Callout, Card, Input } from "../ui";
import { SettingsHeading } from "./SettingsHeading";
import { StatusFact } from "./StatusFact";

type SettingsSummaryResponse = components["schemas"]["SettingsSummaryResponse"];
type PreferencesUpdateResponse = components["schemas"]["PreferencesUpdateResponse"];

export interface SecondBackupCardProps {
  summary: SettingsSummaryResponse | null;
  onUpdatePreferences: (
    prefs: Record<string, string>,
    confirmBackupSecondDir?: boolean
  ) => Promise<PreferencesUpdateResponse>;
  onChanged: () => Promise<void>;
}

export const SecondBackupCard: React.FC<SecondBackupCardProps> = ({
  summary,
  onUpdatePreferences,
  onChanged,
}) => {
  const saved = summary?.preferences?.backup_second_dir ?? "";
  const status = summary?.second_backup ?? null;
  const [draft, setDraft] = useState(saved);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [needsConfirm, setNeedsConfirm] = useState(false);

  useEffect(() => {
    setDraft(saved);
  }, [saved]);

  const save = async (value: string, confirm = false) => {
    setBusy(true);
    setError(null);
    setMessage(null);
    setWarning(null);
    setNeedsConfirm(false);
    try {
      const res = await onUpdatePreferences(
        { backup_second_dir: value.trim() },
        confirm
      );
      setMessage(
        value.trim()
          ? "Second backup folder saved."
          : "Second backup folder cleared."
      );
      if (res.warning) setWarning(res.warning);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setNeedsConfirm(true);
      }
      setError(err instanceof Error ? err.message : "Failed to save the second backup folder");
    } finally {
      setBusy(false);
    }
  };

  const healthy = status?.status === "ok";
  const state =
    { unavailable: "Unavailable", failed: "Backup failed", old: "Last copy is old" }[
      status?.status ?? ""
    ] ?? "No good copy in this folder yet";
  // A last try that made the last good copy says nothing new.
  const madeLastCopy =
    status?.last_attempt_status === "ok" &&
    formatIstDate(status.last_attempt_at ?? "") === status.last_good_date;
  const tried =
    status?.last_attempt_at && !madeLastCopy ? formatIstDayAndTime(status.last_attempt_at) : null;
  return (
    <Card className="p-5 space-y-3 text-base">
      <SettingsHeading
        about={
          "An optional extra copy, for example on a mounted drive. Choose a folder that exists. If it is unavailable, full or read-only, the local backup still succeeds and Quality shows a warning.\n\nWhen you confirm a folder, Chavanni writes a small marker with this installation's id in it, once. A drive that is not mounted is then never silently replaced by a folder on the same disk."
        }
      >
        Second backup folder
      </SettingsHeading>
      <div className="flex flex-col sm:flex-row gap-2">
        <label className="flex-1 min-w-0">
          <span className="sr-only">Second backup folder path</span>
          <Input
            type="text"
            mono
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              setNeedsConfirm(false);
            }}
            placeholder="/media/you/backup-drive/chavanni"
          />
        </label>
        <div className="flex flex-wrap gap-2">
          <Button disabled={busy || draft.trim() === saved} onClick={() => save(draft, false)}>
            Save folder
          </Button>
          {(needsConfirm || (status?.other_installation && draft.trim() === saved)) && draft.trim() && (
            <Button disabled={busy} onClick={() => save(draft, true)}>
              Use this folder for this installation
            </Button>
          )}
          {saved && (
            <Button variant="ghost" disabled={busy} onClick={() => save("")}>
              Clear
            </Button>
          )}
        </div>
      </div>
      {message && <Callout tone="success">{message}</Callout>}
      {error && (
        <Callout tone="error" className="break-words">
          {error}
        </Callout>
      )}
      {warning && (
        <Callout tone="warning" className="break-words">
          {warning}
        </Callout>
      )}
      {status && status.status !== "not_configured" && (
        <div className="space-y-4 pt-2">
          {!healthy && (
            <Callout tone="warning" title={state} className="break-words">
              {status.error && <p>{status.error}</p>}
              {tried && <p>Last tried {tried}</p>}
            </Callout>
          )}
          {/* Facts sit beside each other, so they don't pile up as lines of one size. */}
          <div className="grid gap-x-10 gap-y-4 lg:grid-cols-2">
            {status.last_good_date && (
              <StatusFact
                tone={healthy ? "gain" : "muted"}
                icon={healthy ? <CheckCircle2 /> : <Clock />}
                title={`${healthy ? "Backed up" : "Last good copy"} ${formatDayMonth(status.last_good_date)}${
                  (status.age_days ?? 0) > 1 ? `, ${status.age_days} days ago` : ""
                }`}
              >
                {[
                  status.kind && `${status.kind.charAt(0).toUpperCase()}${status.kind.slice(1)} copy`,
                  status.latest_encrypted &&
                    status.size_bytes &&
                    `encrypted, ${fileSize(status.size_bytes)}`,
                  status.file,
                ]
                  .filter(Boolean)
                  .join(" · ")}
                {healthy && status.error && <p className="text-warning">{status.error}</p>}
                {healthy && tried && (
                  <p>
                    Last tried {tried}
                    {status.last_attempt_status &&
                      status.last_attempt_status !== "ok" &&
                      ` (${status.last_attempt_status})`}
                  </p>
                )}
              </StatusFact>
            )}
            {status.same_device && (
              <StatusFact tone="warning" icon={<AlertTriangle />} title="Same disk as your data">
                One disk failure loses both copies. A separate mounted drive is safer.
              </StatusFact>
            )}
          </div>
          {draft.trim() !== status.configured_path && (
            <p className="text-sm text-ink-muted break-all">In use: {status.configured_path}</p>
          )}
        </div>
      )}
      {(needsConfirm || status?.status === "unavailable" || status?.other_installation) && (
        <p className="max-w-3xl text-sm">
          A missing marker is always a failure, so a drive that is not mounted is never replaced by a
          folder on the same disk. To mark a new drive, save this setting again and confirm.
        </p>
      )}
      {status && (status.status !== "not_configured" || status.encrypted) && (
        <SecondBackupEncryption status={status} onChanged={onChanged} />
      )}
    </Card>
  );
};
