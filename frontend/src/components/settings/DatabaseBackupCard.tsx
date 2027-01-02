import { Check, Copy, RefreshCw, RotateCcw } from "../ui/icons";
import React, { useState } from "react";
import type { components } from "../../api/schema";
import { apiJson } from "../../lib/api";
import { fileSize } from "../../lib/fileSize";
import { formatIstDayAndTime } from "../../lib/istDate";
import { Button, Callout, Card } from "../ui";
import { More } from "./More";
import { PlainTable } from "./PlainTable";
import { RestoreConfirmDialog } from "./RestoreConfirmDialog";
import { RowName, SettingsHeading } from "./SettingsHeading";

type SettingsSummaryResponse = components["schemas"]["SettingsSummaryResponse"];
type BackupFileDto = components["schemas"]["BackupFileDto"];
type RestoreResponse = components["schemas"]["RestoreResponse"];

export interface DatabaseBackupCardProps {
  summary: SettingsSummaryResponse | null;
  sampleMode?: boolean;
  launchMode?: "start" | "web";
  onRunBackup: () => Promise<void>;
  onRestored?: (res: RestoreResponse) => Promise<void> | void;
}

/** Backups listed before "Show all", beside the ones made before a migration, upgrade or restore. */
const FEW = 6;

const KIND_LABELS: Record<string, string> = {
  daily: "Daily",
  monthly: "Monthly",
  "pre-migration": "Before migration",
  "pre-upgrade": "Before upgrade",
  "pre-restore": "Before restore",
};

const KIND_NOTES: Record<string, string> = {
  "pre-migration":
    "Automatic backup written before upgrading the database schema. Click Restore on this entry to roll back to it.",
  "pre-upgrade":
    "Automatic copy made before starting a newer version of Chavanni.",
  "pre-restore":
    "The database, master key, config and statements as they were before a restore (or the unverified files of a damaged one). Click Restore on this entry to undo that restore, including saved CAS passwords.",
};

export const DatabaseBackupCard: React.FC<DatabaseBackupCardProps> = ({
  summary,
  sampleMode = false,
  launchMode = "web",
  onRunBackup,
  onRestored,
}) => {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedState, setCopiedState] = useState<{
    kind: "command" | "path";
    value: string;
  } | null>(null);
  const [restoreTarget, setRestoreTarget] = useState<BackupFileDto | null>(null);
  const [restoreBusy, setRestoreBusy] = useState(false);
  const [restoreError, setRestoreError] = useState<string | null>(null);

  const backups: BackupFileDto[] = summary?.backups ?? [];
  const [showAll, setShowAll] = useState(false);
  const shown = showAll ? backups : backups.filter((b, i) => i < FEW || KIND_NOTES[b.kind]);
  const showCliCommands = launchMode !== "start";

  const copyValue = async (kind: "command" | "path", value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setError(null);
      setCopiedState({ kind, value });
      setTimeout(
        () =>
          setCopiedState((cur) =>
            cur && cur.kind === kind && cur.value === value ? null : cur
          ),
        1500
      );
    } catch {
      setCopiedState(null);
      setError(`Could not copy to clipboard. Copy manually: ${value}`);
    }
  };

  const handleConfirmRestore = async () => {
    if (!restoreTarget) return;
    setRestoreBusy(true);
    setRestoreError(null);
    try {
      const res = await apiJson<RestoreResponse>("/api/backup/restore", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: restoreTarget.kind,
          name: restoreTarget.name,
          confirm: true,
        }),
      });
      setRestoreTarget(null);
      setMessage(res.message);
      await onRestored?.(res);
    } catch (err) {
      setRestoreError(err instanceof Error ? err.message : "Restore failed");
    } finally {
      setRestoreBusy(false);
    }
  };

  return (
    <Card className="p-5 space-y-3 text-base">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SettingsHeading
          about={
            "Restore saves your current data under backups/pre-restore/ first, so you can undo it. A full restore also saves the old key, config and statements there. It refuses while another process or job is running.\n\nLocal backups keep 14 daily and 12 monthly copies. Pre-migration and pre-restore copies are never pruned automatically, and a pre-restore folder is one entry that restores the database, master key, config and statements together.\n\nAn import made from a ledger export does not need its original statement file; undo history is kept inside the export archive."
          }
        >
          {"Database & Backups"}
        </SettingsHeading>
        <Button
          variant="ghost"
          size="sm"
          disabled={busy}
          icon={<RefreshCw className={busy ? "animate-spin" : undefined} />}
          onClick={async () => {
            setBusy(true);
            setError(null);
            setMessage(null);
            try {
              await onRunBackup();
              setMessage("Backup completed and passed its consistency check.");
            } catch (err) {
              setError(err instanceof Error ? err.message : "Backup failed");
            } finally {
              setBusy(false);
            }
          }}
        >
          Run backup now
        </Button>
      </div>
      <p className="text-sm text-ink-muted">
        <span className="font-mono-code text-ink wrap-anywhere">{summary?.db_path}</span> ·{" "}
        {summary ? fileSize(summary.db_size_bytes) : "—"} · database version{" "}
        {summary?.schema_version}
      </p>
      {message && <Callout tone="success">{message}</Callout>}
      {error && (
        <Callout tone="error" className="break-words">
          {error}
        </Callout>
      )}
      {backups.length === 0 ? (
        <p className="text-sm text-ink-muted">
          No backups created yet. Click &ldquo;Run backup now&rdquo; above.
        </p>
      ) : (
        <PlainTable>
          <thead>
            <tr>
              <th>Backup</th>
              <th>Made</th>
              <th className="num">Size</th>
              <th>
                <span className="sr-only">Action</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {shown.map((b) => {
              const copied = (kind: "command" | "path", value: string) =>
                copiedState?.kind === kind && copiedState.value === value;
              return (
                <tr key={`${b.kind}-${b.path ?? b.name}`}>
                  <td>
                    <div className="flex items-center gap-1.5">
                      <RowName about={KIND_NOTES[b.kind]}>{KIND_LABELS[b.kind] ?? b.kind}</RowName>
                      {b.verified === false && (
                        <span className="text-sm font-semibold text-warning">unverified</span>
                      )}
                    </div>
                    <div className="font-mono-code text-sm text-ink-muted wrap-anywhere">{b.name}</div>
                  </td>
                  <td className="text-sm first-letter:uppercase">{formatIstDayAndTime(b.modified_at)}</td>
                  <td className="num text-sm whitespace-nowrap">{fileSize(b.size_bytes)}</td>
                  <td className="st-wide">
                    <div className="st-buttons flex flex-wrap items-center gap-x-1 gap-y-1.5">
                      {b.path && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="st-reveal"
                          title={b.path}
                          aria-label={`Copy path for ${b.name}`}
                          onClick={() => copyValue("path", b.path!)}
                          icon={copied("path", b.path) ? <Check /> : <Copy />}
                        >
                          {copied("path", b.path) ? "Copied" : "Copy path"}
                        </Button>
                      )}
                      {showCliCommands && b.restore_command && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="st-reveal"
                          title={b.restore_command}
                          aria-label={`Copy restore command for ${b.name}`}
                          onClick={() => copyValue("command", b.restore_command!)}
                          icon={copied("command", b.restore_command) ? <Check /> : <Copy />}
                        >
                          {copied("command", b.restore_command) ? "Copied" : "Copy restore command"}
                        </Button>
                      )}
                      {b.verified !== false && (
                        <Button
                          size="sm"
                          icon={<RotateCcw />}
                          disabled={sampleMode || restoreBusy}
                          title={sampleMode ? "Not available in sample mode" : `Restore ${b.name}`}
                          aria-label={`Restore ${b.name}`}
                          onClick={() => {
                            setRestoreError(null);
                            setRestoreTarget(b);
                          }}
                        >
                          Restore
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </PlainTable>
      )}
      {(showAll || shown.length < backups.length) && backups.length > FEW && (
        <Button variant="ghost" size="sm" aria-expanded={showAll} onClick={() => setShowAll(!showAll)}>
          {showAll ? "Show fewer" : `Show all ${backups.length} backups`}
        </Button>
      )}
      {sampleMode && backups.length > 0 && (
        <p className="text-sm text-ink-muted">
          In-app restore is disabled in sample mode. Leave sample mode to restore a real backup.
        </p>
      )}
      <div className="max-w-3xl space-y-2 pt-2 text-sm leading-relaxed">
        <p>
          Daily, monthly and unencrypted second-folder copies hold the database only. They leave out
          the master key (so saved CAS passwords do not work from them),{" "}
          <span className="font-mono-code">config.toml</span> and the statements. The encrypted ones
          include those.
        </p>
        {showCliCommands && (
          <More label="Restore from a terminal">
            <p>
              Stop the app, then run{" "}
              <span className="font-mono-code text-ink">uv run chavanni restore &lt;file&gt;</span>.
              In Docker use{" "}
              <span className="font-mono-code text-ink">
                docker compose run --rm web chavanni restore &lt;file&gt;
              </span>
              .
            </p>
          </More>
        )}
      </div>
      <RestoreConfirmDialog
        open={restoreTarget !== null}
        title={restoreTarget?.is_bundle ? "Restore pre-restore bundle?" : "Restore database backup?"}
        sourceName={restoreTarget?.name ?? ""}
        mode={restoreTarget?.is_bundle ? "bundle" : "db-only"}
        busy={restoreBusy}
        error={restoreError}
        mayHaveScheduler={showCliCommands}
        onConfirm={handleConfirmRestore}
        onClose={() => {
          setRestoreTarget(null);
          setRestoreError(null);
        }}
      />
    </Card>
  );
};
