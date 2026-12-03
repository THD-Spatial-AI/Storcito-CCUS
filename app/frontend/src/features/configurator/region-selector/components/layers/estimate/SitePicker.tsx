import { useEffect, useMemo, type FC } from "react";
import { Loader2 } from "lucide-react";
import { useTranslation } from "@/i18n";
import { cn } from "@/lib/utils";

import { isEmitter, isSink, useEnsureNodes, useNodesQuery, type CO2Node } from "@/features/co2-nodes";
import { checkboxClass, formatFlux } from "@/features/co2-nodes/components/selector/shared";
import { useAdoptSupported, useEstimateStore, type CaseApplication } from "@/features/optimisation";

// how many of each side a type takes, null = no limit
const LIMITS: Record<Exclude<CaseApplication, "region">, { emitters: number | null; sinks: number | null; total: number | null }> = {
  existing_projects: { emitters: null, sinks: null, total: null },
  point_to_point: { emitters: 1, sinks: 1, total: null },
  find_partners: { emitters: null, sinks: null, total: 1 },
};

// false when ticking it would go over the limit
const fits = (node: CO2Node, picked: CO2Node[], application: keyof typeof LIMITS): boolean => {
  const limit = LIMITS[application];
  if (limit.total !== null && picked.length >= limit.total) return false;
  if (isEmitter(node) && limit.emitters !== null) return picked.filter(isEmitter).length < limit.emitters;
  if (isSink(node) && limit.sinks !== null) return picked.filter(isSink).length < limit.sinks;
  return true;
};

/** Sites from the step 2 selection. */
export const SitePicker: FC<{ selectedNodeIds: number[]; application: keyof typeof LIMITS }> = ({
  selectedNodeIds,
  application,
}) => {
  const { t } = useTranslation();
  const { data: catalogue } = useNodesQuery();
  useEnsureNodes(selectedNodeIds);
  const { supportedIds, isLoading, isError } = useAdoptSupported();
  const siteIds = useEstimateStore((state) => state.siteIds);
  const setSiteIds = useEstimateStore((state) => state.setSiteIds);

  const nodes = useMemo(() => {
    const wanted = new Set(selectedNodeIds);
    return (catalogue ?? []).filter((node) => wanted.has(node.id) && (isEmitter(node) || isSink(node)));
  }, [catalogue, selectedNodeIds]);

  // drop picks that are gone from step 2
  useEffect(() => {
    const kept = siteIds.filter((id) => selectedNodeIds.includes(id));
    if (kept.length !== siteIds.length) setSiteIds(kept);
  }, [selectedNodeIds, siteIds, setSiteIds]);

  const picked = nodes.filter((node) => siteIds.includes(node.id));
  const usable = nodes.filter((node) => supportedIds.has(node.id)).length;

  const toggle = (node: CO2Node) =>
    setSiteIds(siteIds.includes(node.id) ? siteIds.filter((id) => id !== node.id) : [...siteIds, node.id]);

  if (isLoading) {
    return (
      <p className="flex items-center gap-2 text-xs text-muted-foreground">
        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
        {t("configurator.estimate.sites.loading", "Checking which sites AdOpT has data for…")}
      </p>
    );
  }
  if (isError) {
    return (
      <p className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-xs text-destructive">
        {t("configurator.estimate.sites.unavailable", "The AdOpT service can't be reached right now. Try again later.")}
      </p>
    );
  }

  return (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground">
        {t("configurator.estimate.sites.usable", {
          usable,
          total: nodes.length,
          defaultValue: "{{usable}} of your {{total}} sites have AdOpT data.",
        })}
      </p>
      <ul className="divide-y divide-border/60 overflow-hidden rounded-xl border border-border bg-card">
        {nodes.map((node) => {
          const checked = siteIds.includes(node.id);
          const supported = supportedIds.has(node.id);
          const disabled = !supported || (!checked && !fits(node, picked, application));
          return (
            <li
              key={node.id}
              className={cn("px-3 py-2.5", checked && "bg-primary/5", !supported && "opacity-50")}
              title={supported ? undefined : t("configurator.estimate.sites.noData", "No AdOpT data for this site")}
            >
              <label className={cn("flex items-center gap-3", disabled ? "cursor-not-allowed" : "cursor-pointer")}>
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={disabled}
                  onChange={() => toggle(node)}
                  className={checkboxClass}
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm text-foreground">{node.node_name || node.node_id}</span>
                  <span className="text-xs text-muted-foreground">
                    {isEmitter(node)
                      ? t("configurator.estimate.sites.emitter", "Emitter")
                      : t("configurator.estimate.sites.sink", "Sink")}
                    {!supported && ` · ${t("configurator.estimate.sites.noData", "No AdOpT data for this site")}`}
                  </span>
                </span>
                <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{formatFlux(node.annual_flux)}</span>
              </label>
            </li>
          );
        })}
      </ul>
    </div>
  );
};
