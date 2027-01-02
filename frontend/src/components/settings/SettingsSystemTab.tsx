import { RotateCcw } from "../ui/icons";
import React, { useState } from "react";
import type { components } from "../../api/schema";
import { apiJson } from "../../lib/api";
import { Button, Card, Field, Input, Select, Switch } from "../ui";
import { BrokerRecipesCard } from "./BrokerRecipesCard";
import { DatabaseBackupCard } from "./DatabaseBackupCard";
import { DiagnosticsCard } from "./DiagnosticsCard";
import { SavedColumnMappingsCard } from "./SavedColumnMappingsCard";
import { ExchangeRatesCard } from "./ExchangeRatesCard";
import { FullBackupCard } from "./FullBackupCard";
import { SecondBackupCard } from "./SecondBackupCard";
import { StatementFilesCard } from "./StatementFilesCard";
import { PlainTable } from "./PlainTable";
import { SettingsHeading } from "./SettingsHeading";
import { ScheduledJobRow } from "./ScheduledJobRow";
import { formatDayMonth, formatIstDate } from "../../lib/istDate";
import { instrumentKindLabel } from "../../lib/labels";

type SettingsSummaryResponse = components["schemas"]["SettingsSummaryResponse"];
type ScheduledJobDto = components["schemas"]["ScheduledJobDto"];
type PreferencesUpdateResponse = components["schemas"]["PreferencesUpdateResponse"];
type RestoreResponse = components["schemas"]["RestoreResponse"];

const STALENESS_DEFAULTS: Record<string, string> = {
  staleness_cas_days: "35",
  staleness_broker_days: "35",
  staleness_nav_days: "3",
  staleness_bhavcopy_days: "4",
  staleness_corporate_actions_days: "4",
  staleness_chavanni_csv_days: "90",
  staleness_mf_portfolios_days: "40",
};

/** Drops the edits that were just saved. Anything typed since then stays. */
function withoutSaved(drafts: Record<string, string>, saved: Record<string, string>) {
  return Object.fromEntries(Object.entries(drafts).filter(([key, value]) => value !== saved[key]));
}

export const SettingsSystemTab: React.FC<{
  summary: SettingsSummaryResponse | null;
  fxDate?: string | null;
  sampleMode?: boolean;
  launchMode?: "start" | "web";
  prefDraft: Record<string, string>;
  setPrefDraft: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  cronDraft: Record<string, string>;
  setCronDraft: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  schedBusyJob: string | null;
  setSchedBusyJob: React.Dispatch<React.SetStateAction<string | null>>;
  onUpdatePreferences: (prefs: Record<string, string>, confirmBackupSecondDir?: boolean) => Promise<PreferencesUpdateResponse>;
  onUpdateSchedule: (jobName: string, enabled: boolean, cron: string) => Promise<void>;
  onRunJob: (jobName: string) => Promise<unknown>;
  onRestoreIgnoredInstrument: (instrumentId: number) => Promise<void>;
  onRunBackup: () => Promise<void>;
  onRefresh?: () => Promise<void>;
  onRestored?: (res: RestoreResponse) => Promise<void> | void;
  setErrMsg: React.Dispatch<React.SetStateAction<string | null>>;
  setStatusMsg: React.Dispatch<React.SetStateAction<string | null>>;
}> = ({
  summary,
  fxDate = null,
  sampleMode = false,
  launchMode = "web",
  prefDraft,
  setPrefDraft,
  cronDraft,
  setCronDraft,
  schedBusyJob,
  setSchedBusyJob,
  onUpdatePreferences,
  onUpdateSchedule,
  onRunJob,
  onRestoreIgnoredInstrument,
  onRunBackup,
  onRefresh = async () => {},
  onRestored,
  setErrMsg,
  setStatusMsg,
}) => {
  const [backfillStart, setBackfillStart] = useState("");
  const [backfillEnd, setBackfillEnd] = useState("");
  const [backfillBusy, setBackfillBusy] = useState(false);
  const jobs = summary?.scheduled_jobs ?? [];
  const act = async (
    job: ScheduledJobDto,
    action: () => Promise<unknown>,
    done: string,
    failed: string
  ) => {
    setSchedBusyJob(job.job_name);
    setErrMsg(null);
    setStatusMsg(null);
    try {
      await action();
      setStatusMsg(done);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : failed);
    } finally {
      setSchedBusyJob(null);
    }
  };
  const runJob = (job: ScheduledJobDto) =>
    void act(job, () => onRunJob(job.job_name), `Completed ${job.label}.`, `${job.label} failed`);
  const caSyncEnabled =
    (summary?.preferences?.sched_sync_corporate_actions_enabled ?? "true") === "true";
  return (
        <div className="space-y-4">
          <Card className="p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
              <SettingsHeading
                about={[
                  "Changes apply at once. A job missed while Chavanni wasn't running runs once when it starts again.",
                  ...jobs.map((job) => `${job.label}: ${job.description}`),
                ].join("\n\n")}
              >
                {"Scheduled Sync & Backup Jobs"}
              </SettingsHeading>
              {/* One control for every job, so its button isn't repeated on each row. */}
              <Select
                label="Run a job now"
                className="st-run !w-full sm:!w-52"
                value=""
                placeholder={schedBusyJob ? "Working…" : "Run a job now"}
                disabled={schedBusyJob !== null || jobs.length === 0}
                onValueChange={(name) => {
                  const job = jobs.find((j) => j.job_name === name);
                  if (job) runJob(job);
                }}
                options={jobs
                  .filter((job) => !sampleMode || job.job_name === "backup")
                  .map((job) => ({ value: job.job_name, label: job.label }))}
              />
            </div>
            {sampleMode && (
              <p className="text-sm">
                Feeds and scheduled jobs do not run with sample data; only the backup job is available.
              </p>
            )}

            <PlainTable className="st-jobs">
              <thead>
                <tr>
                  <th>Job</th>
                  <th>Runs (IST)</th>
                  <th>Next run (IST)</th>
                  <th>Last run (IST)</th>
                  <th>
                    <span className="sr-only">Action</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {jobs.map((job) => {
                  const draft = cronDraft[job.job_name] ?? job.cron;
                  const unavailable = sampleMode && job.job_name !== "backup";
                  return (
                    <ScheduledJobRow
                      key={job.job_name}
                      job={job}
                      draft={draft}
                      onDraft={(cron) => setCronDraft((d) => ({ ...d, [job.job_name]: cron }))}
                      busy={schedBusyJob === job.job_name}
                      cantRun={schedBusyJob !== null || unavailable}
                      cantRunReason={unavailable ? "Not available with sample data" : undefined}
                      onToggle={(next) =>
                        void act(
                          job,
                          () => onUpdateSchedule(job.job_name, next, job.cron),
                          `${job.label} ${next ? "enabled" : "paused"}.`,
                          "Failed to update schedule"
                        )
                      }
                      onSave={() =>
                        void act(
                          job,
                          async () => {
                            await onUpdateSchedule(job.job_name, job.enabled, draft);
                            setCronDraft((d) => withoutSaved(d, { [job.job_name]: draft }));
                          },
                          `Saved schedule for ${job.label}.`,
                          "Invalid cron expression"
                        )
                      }
                      onRun={() => runJob(job)}
                    />
                  );
                })}
              </tbody>
            </PlainTable>
            <div className="pt-6 space-y-2.5">
              <SettingsHeading
                level={3}
                about="Corporate-action data finds splits, bonuses and ISIN changes in NSE's daily PR archives. BSE bhavcopy is fetched only when you hold a BSE-only share. Choose dates to download older files."
              >
                Older corporate actions
              </SettingsHeading>
              <form
                className="flex flex-wrap items-end gap-2.5"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!backfillStart || !backfillEnd) return;
                  setBackfillBusy(true);
                  setErrMsg(null);
                  setStatusMsg(null);
                  try {
                    const res = await apiJson<{ summary?: { days_fetched?: number; rows_upserted?: number; errors?: string[] } }>(
                      "/api/jobs/sync-corporate-actions/backfill",
                      {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          start_date: backfillStart,
                          end_date: backfillEnd,
                        }),
                      }
                    );
                    const days = res.summary?.days_fetched ?? 0;
                    const rows = res.summary?.rows_upserted ?? 0;
                    setStatusMsg(
                      `Backfilled corporate-action history (${days} trading days fetched, ${rows} rows stored).`
                    );
                    const errors = res.summary?.errors ?? [];
                    if (errors.length > 0) {
                      setErrMsg(
                        `Some NSE files couldn't be read, so a split or ISIN change may be missing. Try again later. ${errors.slice(0, 3).join("; ")}${errors.length > 3 ? `; and ${errors.length - 3} more` : ""}`
                      );
                    }
                  } catch (err) {
                    setErrMsg(
                      err instanceof Error ? err.message : "Corporate-action backfill failed"
                    );
                  } finally {
                    setBackfillBusy(false);
                  }
                }}
              >
                <div className="w-44">
                  <Field label="Backfill from">
                    <Input
                      size="sm"
                      type="date"
                      value={backfillStart}
                      onChange={(e) => setBackfillStart(e.target.value)}
                      disabled={sampleMode || !caSyncEnabled || backfillBusy}
                    />
                  </Field>
                </div>
                <div className="w-44">
                  <Field label="Backfill to">
                    <Input
                      size="sm"
                      type="date"
                      value={backfillEnd}
                      onChange={(e) => setBackfillEnd(e.target.value)}
                      disabled={sampleMode || !caSyncEnabled || backfillBusy}
                    />
                  </Field>
                </div>
                <Button
                  type="submit"
                  size="sm"
                  disabled={
                    sampleMode || !caSyncEnabled || backfillBusy || !backfillStart || !backfillEnd
                  }
                >
                  {backfillBusy ? "Backfilling…" : "Backfill history"}
                </Button>
              </form>
            </div>
          </Card>

          <Card className="p-5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <SettingsHeading
                about={
                  "Most feeds download files that are the same for everyone (AMFI NAVs, NSE bhavcopy, index lists, mutual-fund archives), so those servers learn nothing about what you hold. mfapi.in and Yahoo Finance are asked about one holding at a time: Indian tickers for history backfill, US ones daily after the market closes.\n\nTurn this off and neither is asked. Fund history then comes from the bulk archive only, Indian stock prices still come from daily bhavcopies, and you can enter US prices by hand in Holdings."
                }
              >
                Per-holding price lookups
              </SettingsHeading>
              <Switch
                checked={(summary?.preferences?.per_holding_lookups_enabled ?? "true") !== "false"}
                aria-label="Per-holding price lookups"
                onCheckedChange={async (next) => {
                  setErrMsg(null);
                  try {
                    await onUpdatePreferences({
                      per_holding_lookups_enabled: next ? "true" : "false",
                    });
                    setStatusMsg(
                      next
                        ? "Per-holding lookups turned on."
                        : "Per-holding lookups turned off. No request will name a holding."
                    );
                  } catch (err) {
                    setErrMsg(err instanceof Error ? err.message : "Failed to save setting");
                  }
                }}
              />
            </div>
            <p className="max-w-3xl text-sm">
              Sends each held fund&apos;s scheme code to mfapi.in, and each held stock, ETF or SGB
              ticker to Yahoo Finance. A US ticker can name your employer, if your only foreign share
              is an RSU.
            </p>
          </Card>

            <Card className="p-5 space-y-3">
              <SettingsHeading about="How many days old each source can get before Chavanni calls it stale.">
                {"Freshness & Staleness Thresholds (days)"}
              </SettingsHeading>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setErrMsg(null);
                  try {
                    const changed: Record<string, string> = {};
                    for (const [k, fallback] of Object.entries(STALENESS_DEFAULTS)) {
                      const saved = summary?.preferences?.[k] ?? fallback;
                      const next = prefDraft[k] ?? saved;
                      if (next !== saved) changed[k] = next;
                    }
                    if (Object.keys(changed).length === 0) {
                      setStatusMsg("No threshold changes to save.");
                      return;
                    }
                    await onUpdatePreferences(changed);
                    setPrefDraft((d) => withoutSaved(d, changed));
                    setStatusMsg("Staleness thresholds updated.");
                  } catch (err) {
                    setErrMsg(err instanceof Error ? err.message : "Failed to save thresholds");
                  }
                }}
                className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,15rem),1fr))] items-end gap-x-5 gap-y-3 text-base"
              >
                {(
                  [
                    ["staleness_cas_days", "CAS statements (CAMS, KFintech & MFCentral)"],
                    ["staleness_broker_days", "Broker & depository statements (Zerodha & CDSL)"],
                    ["staleness_nav_days", "AMFI NAV feed"],
                    ["staleness_bhavcopy_days", "NSE Bhavcopy"],
                    ["staleness_corporate_actions_days", "Corporate action announcements"],
                    ["staleness_chavanni_csv_days", "Chavanni CSV"],
                    ["staleness_mf_portfolios_days", "MF portfolio disclosures"],
                  ] as const
                ).map(([k, lbl]) => (
                  <Field key={k} label={lbl}>
                    <Input
                      type="number"
                      min={1}
                      value={prefDraft[k] ?? summary?.preferences?.[k] ?? STALENESS_DEFAULTS[k]}
                      onChange={(e) => {
                        const days = e.target.value;
                        setPrefDraft((d) => ({ ...d, [k]: days }));
                      }}
                    />
                  </Field>
                ))}
                <div className="col-span-full">
                  <Button type="submit">Save thresholds</Button>
                </div>
              </form>
            </Card>

            <DatabaseBackupCard
              summary={summary}
              sampleMode={sampleMode}
              launchMode={launchMode}
              onRunBackup={onRunBackup}
              onRestored={onRestored}
            />

          {sampleMode ? (
            <Card className="p-4 text-base text-ink-muted">
              A second backup folder is not available with sample data.
            </Card>
          ) : (
            <SecondBackupCard
              summary={summary}
              onUpdatePreferences={onUpdatePreferences}
              onChanged={onRefresh}
            />
          )}
          <FullBackupCard
            summary={summary}
            sampleMode={sampleMode}
            launchMode={launchMode}
            onRestored={onRestored}
          />
          {!sampleMode && (
            <StatementFilesCard
              summary={summary}
              onUpdatePreferences={onUpdatePreferences}
              onChanged={onRefresh}
            />
          )}
          <DiagnosticsCard />
          <BrokerRecipesCard onMessage={(m) => { setErrMsg(null); setStatusMsg(m); }} />
          <SavedColumnMappingsCard onMessage={(m) => { setErrMsg(null); setStatusMsg(m); }} />
          <ExchangeRatesCard
            askedDate={fxDate}
            onMessage={(m) => { setErrMsg(null); setStatusMsg(m); }}
          />

          <Card className="p-5 space-y-3">
            <SettingsHeading about="Holdings removed with “Ignore in future CAS / broker imports” are skipped when you upload new statements. Restore one here to import it again.">
              Ignored Instruments
            </SettingsHeading>
            {!summary?.ignored_instruments?.length ? (
              <p className="text-sm text-ink-muted">
                No ignored instruments.
              </p>
            ) : (
              <PlainTable>
                <thead>
                  <tr>
                    <th>Instrument</th>
                    <th>Ignored</th>
                    <th>
                      <span className="sr-only">Action</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {summary.ignored_instruments.map((inst) => (
                      <tr key={inst.instrument_id}>
                        <td>
                          <div className="text-md font-semibold">{inst.name}</div>
                          <div className="text-sm text-ink-muted">
                            {instrumentKindLabel(inst.kind)} ·{" "}
                            <span className="font-mono-code">
                              {inst.isin || inst.ticker || inst.amfi_code || "—"}
                            </span>
                          </div>
                        </td>
                        <td className="text-sm">
                          <span className="st-short text-ink-muted">Ignored: </span>
                          {inst.ignored_at ? formatDayMonth(formatIstDate(inst.ignored_at)) : "—"}
                        </td>
                        <td>
                          <Button
                            variant="ghost"
                            size="sm"
                            icon={<RotateCcw />}
                            onClick={async () => {
                              setErrMsg(null);
                              setStatusMsg(null);
                              try {
                                await onRestoreIgnoredInstrument(inst.instrument_id);
                                setStatusMsg(
                                  `Restored '${inst.name}' — future statements will import it again.`
                                );
                              } catch (err) {
                                setErrMsg(
                                  err instanceof Error
                                    ? err.message
                                    : "Failed to restore instrument"
                                );
                              }
                            }}
                          >
                            Restore
                          </Button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </PlainTable>
            )}
          </Card>
        </div>
  );
};
