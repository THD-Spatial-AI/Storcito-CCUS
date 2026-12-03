import type { FC, ReactNode } from "react";
import { useTranslation } from "@/i18n";

import { useEstimateStore, type CaseApplication, type CaseOptions } from "@/features/optimisation";

import { chipClass } from "./chip";

type Mode = NonNullable<CaseOptions["modes"]>[number];
type SinkKind = NonNullable<CaseOptions["partner_sink_kinds"]>[number];

const MODES: Mode[] = ["pipeline", "road", "rail"];
const SINK_KINDS: SinkKind[] = ["storage", "export_terminal", "utiliser"];

const Row: FC<{ label: string; hint?: string; children: ReactNode }> = ({ label, hint, children }) => (
  <div className="space-y-1.5">
    <p className="text-xs font-medium text-foreground">{label}</p>
    {children}
    {hint && <p className="text-[11px] leading-snug text-muted-foreground">{hint}</p>}
  </div>
);

const inputClass =
  "w-32 rounded-lg border border-border bg-background px-3 py-1.5 text-sm tabular-nums text-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring";

// toggles one item but never empties the list
const toggled = <T,>(list: T[], item: T): T[] =>
  list.includes(item) ? (list.length > 1 ? list.filter((x) => x !== item) : list) : [...list, item];

/** Options of the picked case type, model defaults until changed. */
export const CaseOptionsForm: FC<{ application: CaseApplication }> = ({ application }) => {
  const { t } = useTranslation();
  const options = useEstimateStore((state) => state.options);
  const setOptions = useEstimateStore((state) => state.setOptions);

  // only what the user touched goes to the backend, the rest stays the model default
  const set = <K extends keyof CaseOptions>(key: K, value: CaseOptions[K] | undefined) => {
    const next = { ...options };
    if (value === undefined) delete next[key];
    else next[key] = value;
    setOptions(next);
  };
  const numberOrUndefined = (raw: string) => (raw.trim() === "" ? undefined : Math.max(0, Number(raw)));

  const modes = options.modes ?? MODES;
  const sinks = options.sinks ?? "storage_and_utilisers";

  return (
    <div className="space-y-4">
      <Row label={t("configurator.estimate.options.modes", "Transport modes")}>
        <div className="flex flex-wrap gap-1.5">
          {MODES.map((mode) => (
            <button
              key={mode}
              type="button"
              aria-pressed={modes.includes(mode)}
              onClick={() => set("modes", toggled(modes, mode))}
              className={chipClass(modes.includes(mode))}
            >
              {t(`configurator.estimate.options.mode.${mode}`, mode)}
            </button>
          ))}
        </div>
      </Row>

      <Row label={t("configurator.estimate.options.sinks", "Sinks")}>
        <div className="flex flex-wrap gap-1.5">
          {(["storage_and_utilisers", "storage_only"] as const).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={sinks === value}
              onClick={() => set("sinks", value)}
              className={chipClass(sinks === value)}
            >
              {value === "storage_only"
                ? t("configurator.estimate.options.storageOnly", "Storage only")
                : t("configurator.estimate.options.storageAndUtilisers", "Storage and utilisers")}
            </button>
          ))}
        </div>
      </Row>

      {application === "existing_projects" && (
        <Row
          label={t("configurator.estimate.options.newConnections", "Connections")}
          hint={t(
            "configurator.estimate.options.newConnectionsHint",
            "By default only connections that already exist in STORE_CO2 are used. Most pairs of sites have none, so the check will say so.",
          )}
        >
          <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
            <input
              type="checkbox"
              checked={options.allow_new_connections ?? false}
              onChange={(event) => set("allow_new_connections", event.target.checked || undefined)}
              className="h-3.5 w-3.5 rounded border-border accent-foreground"
            />
            {t("configurator.estimate.options.allowNew", "Allow new connections")}
          </label>
        </Row>
      )}

      {application === "region" && (
        <>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
            <input
              type="checkbox"
              checked={options.rural_only ?? false}
              onChange={(event) => set("rural_only", event.target.checked || undefined)}
              className="h-3.5 w-3.5 rounded border-border accent-foreground"
            />
            {t("configurator.estimate.options.ruralOnly", "Rural sites only")}
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
            <input
              type="checkbox"
              checked={options.storage_anywhere ?? true}
              onChange={(event) => set("storage_anywhere", event.target.checked ? undefined : false)}
              className="h-3.5 w-3.5 rounded border-border accent-foreground"
            />
            {t("configurator.estimate.options.storageAnywhere", "Storage outside the region is allowed")}
          </label>
          <Row label={t("configurator.estimate.options.minEmitter", "Smallest emitter (t CO₂/yr)")}>
            <input
              type="number"
              min={0}
              step={1000}
              value={options.min_emitter_t_per_yr ?? ""}
              placeholder="0"
              onChange={(event) => set("min_emitter_t_per_yr", numberOrUndefined(event.target.value))}
              className={inputClass}
            />
          </Row>
        </>
      )}

      {(application === "region" || application === "find_partners") && (
        <Row
          label={t("configurator.estimate.options.maxKm", "Longest connection (km)")}
          hint={t("configurator.estimate.options.maxKmHint", "Empty means no limit.")}
        >
          <input
            type="number"
            min={0}
            step={10}
            value={options.max_km ?? ""}
            onChange={(event) => set("max_km", numberOrUndefined(event.target.value))}
            className={inputClass}
          />
        </Row>
      )}

      {application === "find_partners" && (
        <Row
          label={t("configurator.estimate.options.partnerKinds", "Partner sinks")}
          hint={t("configurator.estimate.options.partnerKindsHint", "Only used when the site is an emitter.")}
        >
          <div className="flex flex-wrap gap-1.5">
            {SINK_KINDS.map((kind) => {
              const kinds = options.partner_sink_kinds ?? SINK_KINDS;
              return (
                <button
                  key={kind}
                  type="button"
                  aria-pressed={kinds.includes(kind)}
                  onClick={() => set("partner_sink_kinds", toggled(kinds, kind))}
                  className={chipClass(kinds.includes(kind))}
                >
                  {t(`configurator.estimate.options.sinkKind.${kind}`, kind)}
                </button>
              );
            })}
          </div>
        </Row>
      )}
    </div>
  );
};
