import React, { useCallback, useEffect, useState } from "react";
import { Trash2 } from "../ui/icons";
import { apiJson } from "../../lib/api";
import type { SavedColumnMapping } from "../../lib/inbox";
import { formatDayMonth, formatIstDate } from "../../lib/istDate";
import { Button, Callout, Card } from "../ui";
import { PlainTable } from "./PlainTable";
import { SettingsHeading } from "./SettingsHeading";

/** Saved column mappings (issue #40): the next file with those columns uses them. */
export const SavedColumnMappingsCard: React.FC<{ onMessage?: (message: string) => void }> = ({
  onMessage,
}) => {
  const [items, setItems] = useState<SavedColumnMapping[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    try {
      const rows = await apiJson<SavedColumnMapping[]>("/api/imports/mapping/saved");
      setItems(rows);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load saved mappings");
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const remove = async (id: number) => {
    setBusyId(id);
    setError(null);
    try {
      await apiJson(`/api/imports/mapping/saved/${id}`, { method: "DELETE" });
      await load();
      onMessage?.("Saved column mapping deleted.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the saved mapping");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Card className="p-5 space-y-3">
      <SettingsHeading about="Saved when a CSV or Excel file is imported with “Match the columns yourself”. A later file with the same columns in the same order offers the saved mapping. Delete one to ask for its columns and answers again.">
        Saved Column Mappings
      </SettingsHeading>
      {error && <Callout tone="error">{error}</Callout>}
      {items.length === 0 ? (
        <p className="text-sm text-ink-muted">
          {loaded ? "No saved column mappings yet." : "Loading saved mappings…"}
        </p>
      ) : (
        <PlainTable>
          <thead>
            <tr>
              <th>Columns</th>
              <th>Reads</th>
              <th>Saved</th>
              <th>
                <span className="sr-only">Action</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id}>
                <td className="text-md font-semibold whitespace-normal">{item.columns.join(", ")}</td>
                <td className="st-wide text-sm">
                  {item.file_kind === "excel" ? "Excel" : "CSV"} ·{" "}
                  {item.kind === "mutual_fund"
                    ? "Mutual funds"
                    : item.kind === "shares_etf"
                      ? "Shares or ETFs"
                      : "—"}
                </td>
                <td className="text-sm">
                  <span className="st-short text-ink-muted">Saved: </span>
                  {formatDayMonth(formatIstDate(item.created_at))}
                </td>
                <td>
                  <Button
                    variant="danger-quiet"
                    size="sm"
                    icon={<Trash2 />}
                    disabled={busyId === item.id}
                    onClick={() => void remove(item.id)}
                    aria-label={`Delete saved mapping for ${item.columns.join(", ")}`}
                  >
                    {busyId === item.id ? "Deleting…" : "Delete"}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </PlainTable>
      )}
    </Card>
  );
};
