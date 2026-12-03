import { useMemo, useState, type FC, type FormEvent } from "react";
import { Plus } from "lucide-react";
import { useTranslation } from "@/i18n";
import { cn } from "@/lib/utils";

import { useEnsureNodes, useNodesQuery } from "@/features/co2-nodes";
import { useEstimateStore, type NutsLevel } from "@/features/optimisation";

const LEVELS: NutsLevel[] = ["nuts1", "nuts2", "nuts3"];

const chipClass = (active: boolean) =>
  cn(
    "rounded-full border px-2.5 py-1 text-xs font-medium transition-colors duration-150",
    active
      ? "border-primary bg-primary/10 text-primary"
      : "border-border bg-card text-muted-foreground hover:border-muted-foreground/40 hover:text-foreground",
  );

/** NUTS level and codes. */
export const RegionPicker: FC<{ selectedNodeIds: number[] }> = ({ selectedNodeIds }) => {
  const { t } = useTranslation();
  const { data: catalogue } = useNodesQuery();
  useEnsureNodes(selectedNodeIds);
  const { nutsLevel, nutsCodes, setNutsLevel, setNutsCodes } = useEstimateStore();
  const [typed, setTyped] = useState("");

  // codes of the step 2 nodes at this level, with how many nodes are in each
  const suggested = useMemo(() => {
    const wanted = new Set(selectedNodeIds);
    const counts = new Map<string, number>();
    for (const node of catalogue ?? []) {
      const code = wanted.has(node.id) ? node[nutsLevel] : null;
      if (code) counts.set(code, (counts.get(code) ?? 0) + 1);
    }
    return [...counts.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [catalogue, nutsLevel, selectedNodeIds]);

  const toggle = (code: string) =>
    setNutsCodes(nutsCodes.includes(code) ? nutsCodes.filter((c) => c !== code) : [...nutsCodes, code]);

  // codes not in the suggestions, typed by hand
  const extra = nutsCodes.filter((code) => !suggested.some(([c]) => c === code));

  const addTyped = (event: FormEvent) => {
    event.preventDefault();
    const code = typed.trim().toUpperCase();
    if (code && !nutsCodes.includes(code)) setNutsCodes([...nutsCodes, code]);
    setTyped("");
  };

  return (
    <div className="space-y-3">
      <div role="group" className="flex gap-2" aria-label={t("configurator.estimate.region.level", "NUTS level")}>
        {LEVELS.map((level) => (
          <button
            key={level}
            type="button"
            aria-pressed={nutsLevel === level}
            onClick={() => setNutsLevel(level)}
            className={chipClass(nutsLevel === level)}
          >
            {level.toUpperCase()}
          </button>
        ))}
      </div>

      {(suggested.length > 0 || extra.length > 0) && (
        <div className="space-y-1.5">
          {suggested.length > 0 && (
            <p className="text-xs text-muted-foreground">
              {t("configurator.estimate.region.fromSelection", "Regions of your selected sites:")}
            </p>
          )}
          <div className="flex flex-wrap gap-1.5">
            {suggested.map(([code, count]) => (
              <button
                key={code}
                type="button"
                aria-pressed={nutsCodes.includes(code)}
                onClick={() => toggle(code)}
                className={chipClass(nutsCodes.includes(code))}
              >
                {code} <span className="tabular-nums opacity-70">· {count}</span>
              </button>
            ))}
            {extra.map((code) => (
              <button key={code} type="button" aria-pressed onClick={() => toggle(code)} className={chipClass(true)}>
                {code}
              </button>
            ))}
          </div>
        </div>
      )}

      <form onSubmit={addTyped} className="flex gap-2">
        <input
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          placeholder={t("configurator.estimate.region.placeholder", "Other code, e.g. NL13")}
          aria-label={t("configurator.estimate.region.addCode", "Add a NUTS code")}
          className="min-w-0 flex-1 rounded-lg border border-border bg-background px-3 py-1.5 text-sm text-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring"
        />
        <button
          type="submit"
          disabled={!typed.trim()}
          aria-label={t("configurator.estimate.region.addCode", "Add a NUTS code")}
          className="rounded-lg border border-border bg-card px-2.5 text-muted-foreground transition-colors duration-150 hover:text-foreground disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
};
