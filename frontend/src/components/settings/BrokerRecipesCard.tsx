import React, { useCallback, useEffect, useRef, useState } from "react";
import { Trash2, Upload } from "../ui/icons";
import { apiJson } from "../../lib/api";
import type { BrokerRecipeDto } from "../../lib/inbox";
import { Button, Card, ConfirmDialog, Switch } from "../ui";
import { cx } from "../ui/cx";
import { PlainTable } from "./PlainTable";
import { RowName, SettingsHeading } from "./SettingsHeading";
import { recipeStatusLabel } from "../../lib/recipeStatus";

/** Bundled and user-loaded broker recipes (issue #211). */
export const BrokerRecipesCard: React.FC<{ onMessage?: (message: string) => void }> = ({
  onMessage,
}) => {
  const [items, setItems] = useState<BrokerRecipeDto[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busyIds, setBusyIds] = useState<Set<string>>(() => new Set());
  const [removing, setRemoving] = useState<BrokerRecipeDto | null>(null);
  const [uploading, setUploading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const markBusy = (id: string, busy: boolean) => {
    setBusyIds((prev) => {
      const next = new Set(prev);
      if (busy) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const load = useCallback(async () => {
    try {
      const rows = await apiJson<BrokerRecipeDto[]>("/api/settings/recipes");
      setItems(rows);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load broker recipes");
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleRecipe = async (recipe: BrokerRecipeDto, enabled: boolean) => {
    markBusy(recipe.id, true);
    setError(null);
    try {
      const updated = await apiJson<BrokerRecipeDto>(
        `/api/settings/recipes/${encodeURIComponent(recipe.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ enabled }),
        }
      );
      setItems((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      onMessage?.(`${updated.name} ${enabled ? "enabled" : "disabled"}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update broker recipe");
    } finally {
      markBusy(recipe.id, false);
    }
  };

  const removeRecipe = async (recipe: BrokerRecipeDto) => {
    markBusy(recipe.id, true);
    setError(null);
    try {
      await apiJson(`/api/settings/recipes/${encodeURIComponent(recipe.id)}`, {
        method: "DELETE",
      });
      setItems((prev) => prev.filter((r) => r.id !== recipe.id));
      onMessage?.(`Removed recipe ${recipe.name}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove broker recipe");
    } finally {
      markBusy(recipe.id, false);
    }
  };

  const handleUpload = async (file: File) => {
    setUploading(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const created = await apiJson<BrokerRecipeDto>("/api/settings/recipes", {
        method: "POST",
        body: fd,
      });
      await load();
      onMessage?.(`Loaded recipe ${created.name} (marked Unverified).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load .toml recipe");
    } finally {
      setUploading(false);
    }
  };

  return (
    <Card className="p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SettingsHeading
          about={[
            "Exact-column recipes let supported broker CSV and Excel exports import directly in the Inbox. Your own saved column mappings always take priority. Recipes you load yourself are marked Unverified, so always check the preview carefully.",
            ...items
              .filter((recipe) => recipe.download_hint)
              .map((recipe) => `${recipe.name}: ${recipe.download_hint}`),
          ].join("\n\n")}
        >
          Broker Recipes
        </SettingsHeading>
        <div className="flex flex-wrap items-center gap-4">
          <a
            href="https://github.com/shantanugoel/chavanni/blob/main/docs/extending/recipes.md"
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm text-accent underline underline-offset-4"
          >
            How to build a recipe
          </a>
          <input
            ref={fileInputRef}
            type="file"
            accept=".toml,text/plain"
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleUpload(f);
              e.target.value = "";
            }}
          />
          <Button
            icon={<Upload />}
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
          >
            {uploading ? "Loading…" : "Load .toml recipe"}
          </Button>
        </div>
      </div>

      {error && (
        <div role="alert" className="text-sm text-error">
          {error}
        </div>
      )}

      {items.length === 0 ? (
        <p className="text-sm text-ink-muted">
          {loaded ? "No broker recipes available." : "Loading broker recipes…"}
        </p>
      ) : (
        <PlainTable>
          <thead>
            <tr>
              <th>Recipe</th>
              <th>Reads</th>
              <th>Status</th>
              <th>
                <span className="sr-only">Remove</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {items.map((recipe) => (
              <tr key={recipe.id}>
                <td>
                  <div className="st-lead flex items-center gap-3">
                    <Switch
                      checked={recipe.enabled}
                      disabled={busyIds.has(recipe.id)}
                      aria-label={`Enable ${recipe.name}`}
                      onCheckedChange={(next) => void toggleRecipe(recipe, next)}
                    />
                    <span>
                      <RowName>{recipe.name}</RowName>
                      {recipe.source === "user" && (
                        <span className="ml-2 text-sm text-ink-muted">Loaded by you</span>
                      )}
                    </span>
                  </div>
                </td>
                <td className="text-sm whitespace-nowrap">
                  {recipe.file_kind.toUpperCase()} ·{" "}
                  {recipe.kind === "mutual_fund" ? "Mutual funds" : "Shares / ETFs"}
                  <span className="block font-mono-code text-ink-muted wrap-anywhere">{recipe.id}</span>
                </td>
                <td
                  className={cx(
                    "text-sm",
                    recipe.status === "unverified" ? "font-semibold text-warning" : "text-ink-muted"
                  )}
                >
                  {recipeStatusLabel(recipe.status)}
                </td>
                <td>
                  {recipe.source === "user" && (
                    <Button
                      variant="danger-quiet"
                      size="sm"
                      icon={<Trash2 />}
                      disabled={busyIds.has(recipe.id)}
                      onClick={() => setRemoving(recipe)}
                      aria-label={`Remove ${recipe.name}`}
                    >
                      {busyIds.has(recipe.id) ? "Removing…" : "Remove"}
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </PlainTable>
      )}
      {removing && (
        <ConfirmDialog
          open
          onOpenChange={(next) => {
            if (!next) setRemoving(null);
          }}
          title={`Remove ${removing.name}?`}
          description="Chavanni no longer reads this broker's files by itself. What you imported stays. To use the recipe again, load its file."
          confirmLabel="Remove"
          tone="danger"
          onConfirm={() => {
            const recipe = removing;
            setRemoving(null);
            void removeRecipe(recipe);
          }}
        />
      )}
    </Card>
  );
};
