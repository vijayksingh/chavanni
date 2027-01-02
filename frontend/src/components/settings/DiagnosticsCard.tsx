import { ChevronDown, ChevronRight, Download, RefreshCw } from "../ui/icons";
import React, { useCallback, useState } from "react";
import type { components } from "../../api/schema";
import { apiFetch, apiJson, dataModeHeaders } from "../../lib/api";
import { downloadBlob, filenameFromDisposition } from "../../lib/download";
import { Button, Callout, Card } from "../ui";
import { SettingsHeading } from "./SettingsHeading";

type DiagnosticsResponse = components["schemas"]["DiagnosticsResponse"];

export const DiagnosticsCard: React.FC = () => {
  const [expanded, setExpanded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [data, setData] = useState<DiagnosticsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchDiagnostics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiJson<DiagnosticsResponse>("/api/settings/diagnostics?lines=200");
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load diagnostics");
    } finally {
      setLoading(false);
    }
  }, []);

  const toggleLogs = async () => {
    if (expanded) {
      setExpanded(false);
      return;
    }
    setExpanded(true);
    if (!data) {
      await fetchDiagnostics();
    }
  };

  const downloadDiagnostics = async () => {
    setDownloading(true);
    setError(null);
    try {
      const res = await apiFetch("/api/settings/diagnostics/download?lines=1000", {
        method: "GET",
        headers: { ...dataModeHeaders() },
      });
      if (!res.ok) {
        let detail = `Download failed (${res.status})`;
        try {
          const body = await res.json();
          if (body?.detail) detail = String(body.detail);
        } catch {
          // ignore
        }
        throw new Error(detail);
      }
      const blob = await res.blob();
      const filename = filenameFromDisposition(
        res.headers.get("Content-Disposition"),
        "chavanni-diagnostics.txt"
      );
      downloadBlob(blob, filename);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not download diagnostics");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Card className="p-5 space-y-3 text-base">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SettingsHeading about="Recent server and scheduler logs, or a plain-text report for troubleshooting. PANs, PRANs, tokens, cookies, passphrases, recovery keys, and home directory paths are redacted.">
          {"Diagnostics & Logs"}
        </SettingsHeading>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            aria-expanded={expanded}
            onClick={toggleLogs}
          >
            {expanded ? (
              <ChevronDown className="w-3.5 h-3.5" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5" />
            )}
            <span>{expanded ? "Hide recent logs" : "View recent logs"}</span>
          </Button>
          <Button
            icon={<Download />}
            disabled={downloading}
            onClick={downloadDiagnostics}
          >
            {downloading ? "Preparing…" : "Download diagnostics (.txt)"}
          </Button>
        </div>
      </div>

      {error && (
        <Callout tone="error" className="break-words">
          {error}
        </Callout>
      )}

      {expanded && (
        <div className="space-y-2.5 pt-1">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-ink-muted">
            {data ? (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span>
                  <strong className="text-ink">Chavanni</strong> v{data.app_version}
                </span>
                <span>
                  Schema v{data.schema_version}
                  {data.db_schema_version != null ? ` (DB v${data.db_schema_version})` : ""}
                </span>
                <span>Python {data.python_version}</span>
                <span>
                  {data.os} ({data.arch})
                </span>
                <span>Mode: {data.launch_mode}</span>
                <span>Source: {data.log_source_label}</span>
              </div>
            ) : (
              <span>{loading ? "Loading environment details…" : "Logs not loaded."}</span>
            )}
            <Button size="sm" icon={<RefreshCw className={loading ? "animate-spin" : undefined} />}
              disabled={loading}
              onClick={fetchDiagnostics}
            >
              {data ? "Refresh" : "Retry"}
            </Button>
          </div>

          <pre
            tabIndex={0}
            aria-label="Recent diagnostic logs"
            className="max-h-[300px] overflow-auto rounded-box bg-surface-sunken p-3 font-mono-code text-xs leading-relaxed text-ink whitespace-pre-wrap break-words"
          >
            {loading && !data
              ? "Loading recent logs…"
              : data && data.lines.length > 0
              ? data.lines.join("\n")
              : "No recent log lines captured yet."}
          </pre>

          {data && (
            <div className="text-sm text-ink-muted">
              Showing {data.lines.length} of {data.total_available} available line
              {data.total_available === 1 ? "" : "s"}
              {data.truncated ? " (download diagnostics for up to 1,000 lines)" : ""}.
            </div>
          )}

          {data?.scheduler_lines && data.scheduler_lines.length > 0 && (
            <>
              <SettingsHeading level={3}>Scheduler</SettingsHeading>
              <pre
                tabIndex={0}
                aria-label="Recent scheduler logs"
                className="max-h-[300px] overflow-auto rounded-box bg-surface-sunken p-3 font-mono-code text-xs leading-relaxed text-ink whitespace-pre-wrap break-words"
              >
                {data.scheduler_lines.join("\n")}
              </pre>
            </>
          )}
        </div>
      )}
    </Card>
  );
};
