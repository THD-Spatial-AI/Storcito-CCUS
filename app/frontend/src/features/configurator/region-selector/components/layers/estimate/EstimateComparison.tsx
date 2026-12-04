import type { FC } from "react";
import { useTranslation } from "@/i18n";

import type { Estimate, EstimatePoint } from "@/features/optimisation";

import { useFormat } from "./format";

type Row = { key: string; label: string; value: (point: EstimatePoint) => number; unit: "euro" | "t" | "mw" | "mwh" };

// what the model sends per point, grouped like the plan: money, CO2, energy
const GROUPS: Array<{ key: string; label: string; rows: Row[] }> = [
  {
    key: "costs",
    label: "Costs a year",
    rows: [
      { key: "capture", label: "Capture", value: (p) => p.summary.cost_capture_eur, unit: "euro" },
      { key: "transport", label: "Transport", value: (p) => p.summary.cost_transport_eur, unit: "euro" },
      { key: "storage", label: "Storage", value: (p) => p.summary.cost_storage_eur, unit: "euro" },
      { key: "grid", label: "Grid electricity", value: (p) => p.summary.cost_grid_electricity_eur, unit: "euro" },
      { key: "renewables", label: "PV, wind and battery", value: (p) => p.summary.cost_renewables_eur, unit: "euro" },
      {
        key: "bought",
        label: "CO₂ bought by utilisers",
        value: (p) => p.summary.cost_co2_bought_by_utilisers_eur,
        unit: "euro",
      },
      { key: "carbon", label: "Carbon cost", value: (p) => p.summary.co2_cost_eur, unit: "euro" },
      { key: "total", label: "Total with capture", value: (p) => p.verdict.total_with_capture_eur, unit: "euro" },
    ],
  },
  {
    key: "co2",
    label: "CO₂ a year",
    rows: [
      { key: "captured", label: "Captured", value: (p) => p.summary.co2_captured_t, unit: "t" },
      { key: "stored", label: "Stored", value: (p) => p.summary.co2_stored_t, unit: "t" },
      { key: "utilised", label: "To utilisers", value: (p) => p.summary.co2_delivered_to_utilisers_t, unit: "t" },
      { key: "vented", label: "Vented", value: (p) => p.summary.co2_vented_t, unit: "t" },
      { key: "net", label: "Net emissions", value: (p) => p.summary.net_emissions_t, unit: "t" },
      { key: "avoided", label: "Avoided", value: (p) => p.summary.avoided_t, unit: "t" },
    ],
  },
  {
    key: "energy",
    label: "On-site energy",
    rows: [
      { key: "pv", label: "PV", value: (p) => p.summary.pv_mw, unit: "mw" },
      { key: "wind", label: "Wind", value: (p) => p.summary.wind_mw, unit: "mw" },
      { key: "battery", label: "Battery", value: (p) => p.summary.battery_mwh, unit: "mwh" },
      { key: "electricity", label: "Electricity used", value: (p) => p.summary.electricity_mwh, unit: "mwh" },
    ],
  },
];

/** Point 1 and 3 next to each other, every number the estimate gives. */
export const EstimateComparison: FC<{ estimate: Estimate }> = ({ estimate }) => {
  const { t } = useTranslation();
  const { euro, whole, one } = useFormat();
  const [first, third] = [1, 3].map((n) => estimate.points.find((p) => p.point === n));
  if (!first || !third) return null;

  const show = (row: Row, point: EstimatePoint) => {
    const value = row.value(point);
    if (row.unit === "euro") return euro(value);
    if (row.unit === "t") return `${whole(value)} t`;
    return `${one(value)} ${row.unit === "mw" ? "MW" : "MWh"}`;
  };
  const { assumptions } = estimate;

  return (
    <div className="space-y-2">
      <div className="overflow-x-auto rounded-xl border border-border">
        <table className="w-full text-xs">
          <thead className="bg-muted/40 text-muted-foreground">
            <tr>
              <th scope="col" className="px-3 py-2 text-left font-medium">
                <span className="sr-only">{t("configurator.estimate.result.metric", "Metric")}</span>
              </th>
              <th scope="col" className="px-3 py-2 text-right font-medium">
                {t("configurator.estimate.run.point1", "Lowest cost")}
              </th>
              <th scope="col" className="px-3 py-2 text-right font-medium">
                {t("configurator.estimate.run.point3", "Lowest emissions")}
              </th>
            </tr>
          </thead>
          {GROUPS.map((group) => (
            <tbody key={group.key} className="border-t border-border">
              <tr>
                <th scope="colgroup" colSpan={3} className="px-3 pb-1 pt-2.5 text-left font-semibold text-foreground">
                  {t(`configurator.estimate.result.${group.key}`, group.label)}
                </th>
              </tr>
              {group.rows.map((row) => (
                <tr key={row.key} className={row.key === "total" ? "font-semibold text-foreground" : "text-foreground"}>
                  <th scope="row" className="px-3 py-1 text-left font-normal text-muted-foreground">
                    {t(`configurator.estimate.result.${row.key}`, row.label)}
                  </th>
                  <td className="px-3 py-1 text-right tabular-nums">{show(row, first)}</td>
                  <td className="px-3 py-1 text-right tabular-nums">{show(row, third)}</td>
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
      <p className="text-[11px] leading-snug text-muted-foreground">
        {t("configurator.estimate.result.assumptions", {
          price: whole(assumptions.co2_price),
          share: Math.round(assumptions.renewable_share * 100),
          year: assumptions.climate_year,
          snapshot: assumptions.snapshot,
          defaultValue:
            "Screening estimate, not an optimisation. CO₂ at {{price}} €/t, {{share}} % own renewables, weather {{year}}, STORE_CO₂ data {{snapshot}}.",
        })}
      </p>
    </div>
  );
};
