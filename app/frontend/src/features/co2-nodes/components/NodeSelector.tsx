import { useMemo, useState, type FC } from "react";
import { AlertCircle, Database, Factory, Globe, Loader2, RotateCcw, Search, X } from "lucide-react";
import { useTranslation } from "@/i18n";

import { useEnsureNodes, useLoadDeferredNodes, useNodesQuery } from "../hooks/useNodesQuery";
import {
  matchesCategory,
  matchesCountry,
  matchesState,
  matchesMunicipality,
  matchesFlux,
  matchesRegion,
  matchesRural,
  matchesRail,
  matchesPeriod,
  operatesIn,
  useNodeFilterStore,
  NO_FLUX_RANGE,
} from "../stores/nodeFilterStore";
import { isEmitterCategory, isSinkCategory, nodeCategory, type CO2Node } from "../types";
import { useRoutingRunStore } from "../stores/routingRunStore";
import { SourceCatalogue } from "./SourceCatalogue";
import { AdvancedFilters } from "./selector/AdvancedFilters";
import { CategoryFacilities } from "./selector/CategoryFacilities";
import { CategoryRow } from "./selector/CategoryRow";
import { EMITTER_COLOR, SINK_COLOR } from "../hooks/useNodeOLLayers";
import { FilterSection } from "./selector/FilterSection";
import { LocationRows } from "./selector/LocationRows";
import { checkboxClass, sameRange } from "./selector/shared";

// Sink label fallbacks.
const CATEGORY_LABELS: Record<string, string> = {
  greenhouse: "Greenhouses",
  brewery: "Breweries",
  ccu_chemicals: "CCU chemicals",
  urea: "Urea plants",
  mineralization: "Mineralisation",
};

interface NodeSelectorProps {
  selectedIds: number[];
  onChange: (ids: number[]) => void;
}

/** Catalogue picker. */
export const NodeSelector: FC<NodeSelectorProps> = ({ selectedIds, onChange }) => {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const { data: nodes = [], isLoading, isError, deferredCounts, loadedGroups, isLoadingDeferred } = useNodesQuery();
  const loadDeferred = useLoadDeferredNodes();
  useEnsureNodes(selectedIds);

  // Map-linked.
  const countryFilter = useNodeFilterStore((state) => state.countries);
  const stateFilter = useNodeFilterStore((state) => state.states);
  const municipalityFilter = useNodeFilterStore((state) => state.municipalities);
  const emitterFilter = useNodeFilterStore((state) => state.emitterCategories);
  const sinkFilter = useNodeFilterStore((state) => state.sinkCategories);
  const fluxRange = useNodeFilterStore((state) => state.fluxRange);
  const regionFilter = useNodeFilterStore((state) => state.regions);
  const ruralFilter = useNodeFilterStore((state) => state.rural);
  const railDistance = useNodeFilterStore((state) => state.railDistance);
  const periodOnly = useNodeFilterStore((state) => state.periodOnly);
  const period = useNodeFilterStore((state) => state.period);
  const toggleCountry = useNodeFilterStore((state) => state.toggleCountry);
  const toggleState = useNodeFilterStore((state) => state.toggleState);
  const toggleMunicipality = useNodeFilterStore((state) => state.toggleMunicipality);
  const toggleEmitterCategory = useNodeFilterStore((state) => state.toggleEmitterCategory);
  const toggleSinkCategory = useNodeFilterStore((state) => state.toggleSinkCategory);
  const clearFilters = useNodeFilterStore((state) => state.clear);

  // Collapsed until needed.
  const [openSections, setOpenSections] = useState<ReadonlySet<string>>(new Set());
  const toggleSection = (key: string) => {
    const next = new Set(openSections);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setOpenSections(next);
  };

  // Opened category.
  const [drill, setDrill] = useState<string | null>(null);

  const [openLocations, setOpenLocations] = useState<ReadonlySet<string>>(new Set());
  const toggleLocationOpen = (key: string) => {
    const next = new Set(openLocations);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setOpenLocations(next);
  };

  const searched = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return nodes;
    return nodes.filter(
      (node) =>
        node.node_name?.toLowerCase().includes(term) || node.node_id.toLowerCase().includes(term),
    );
  }, [nodes, search]);

  const inFlux = useMemo(
    () => searched.filter((node) => matchesFlux(node, fluxRange)),
    [searched, fluxRange],
  );

  // Narrows everything.
  const locationScope = useMemo(
    () =>
      inFlux.filter(
        (node) =>
          matchesState(node, stateFilter) &&
          matchesMunicipality(node, municipalityFilter) &&
          matchesRegion(node, regionFilter) &&
          matchesRural(node, ruralFilter) &&
          matchesRail(node, railDistance) &&
          matchesPeriod(node, period, periodOnly),
      ),
    [inFlux, stateFilter, municipalityFilter, regionFilter, ruralFilter, railDistance, period, periodOnly],
  );

  // Facets exclude themselves.
  const countryScope = useMemo(
    () => locationScope.filter((node) => matchesCategory(node, emitterFilter, sinkFilter)),
    [locationScope, emitterFilter, sinkFilter],
  );

  const categoryScope = useMemo(
    () => locationScope.filter((node) => matchesCountry(node, countryFilter)),
    [locationScope, countryFilter],
  );

  const filtered = useMemo(
    () => categoryScope.filter((node) => matchesCategory(node, emitterFilter, sinkFilter)),
    [categoryScope, emitterFilter, sinkFilter],
  );

  const countries = useMemo(() => {
    const seen = new Set<string>();
    for (const node of nodes) {
      if (node.country_code) seen.add(node.country_code);
    }
    return [...seen].sort();
  }, [nodes]);

  // Scope plus picks.
  const categoriesIn = (
    scope: CO2Node[],
    belongs: (category: string) => boolean,
    picked: ReadonlySet<string>,
  ) => {
    const seen = new Set<string>();
    for (const node of scope) {
      const category = nodeCategory(node);
      if (belongs(category)) seen.add(category);
    }
    for (const category of picked) seen.add(category);
    return [...seen].sort();
  };

  const emitterCategories = useMemo(
    () => categoriesIn(categoryScope, isEmitterCategory, emitterFilter),
    [categoryScope, emitterFilter],
  );

  const sinkCategories = useMemo(
    () => categoriesIn(categoryScope, isSinkCategory, sinkFilter),
    [categoryScope, sinkFilter],
  );

  // Unloaded large groups.
  const pendingGroups = Object.entries(deferredCounts).filter(
    ([category, count]) =>
      count > 0 && (!loadedGroups.has(category) || (isLoadingDeferred && !sinkCategories.includes(category))),
  );

  const countByCountry = useMemo(() => {
    const counts = new Map<string, number>();
    for (const node of countryScope) {
      const code = node.country_code ?? "—";
      counts.set(code, (counts.get(code) ?? 0) + 1);
    }
    return counts;
  }, [countryScope]);

  // Nested count maps.
  // Empty-state bucket.
  const locationTree = useMemo(() => {
    const states = new Map<string, Map<string, number>>();
    const municipalities = new Map<string, Map<string, number>>();
    for (const node of countryScope) {
      const code = node.country_code ?? "";
      if (!code) continue;
      const stateName = node.state?.trim() ?? "";
      const municipality = node.municipality?.trim() ?? "";
      if (stateName) {
        const stateCounts = states.get(code) ?? new Map<string, number>();
        stateCounts.set(stateName, (stateCounts.get(stateName) ?? 0) + 1);
        states.set(code, stateCounts);
      }
      if (municipality) {
        const key = `${code}|${stateName}`;
        const municipalityCounts = municipalities.get(key) ?? new Map<string, number>();
        municipalityCounts.set(municipality, (municipalityCounts.get(municipality) ?? 0) + 1);
        municipalities.set(key, municipalityCounts);
      }
    }
    return { states, municipalities };
  }, [countryScope]);

  const statesOf = (code: string): [string, number][] =>
    [...(locationTree.states.get(code) ?? new Map<string, number>()).entries()].sort((a, b) =>
      a[0].localeCompare(b[0]),
    );

  const municipalitiesOf = (code: string, stateName: string): [string, number][] =>
    [...(locationTree.municipalities.get(`${code}|${stateName}`) ?? new Map<string, number>()).entries()].sort(
      (a, b) => a[0].localeCompare(b[0]),
    );

  const countByCategory = useMemo(() => {
    const counts = new Map<string, number>();
    for (const node of categoryScope) {
      const category = nodeCategory(node);
      counts.set(category, (counts.get(category) ?? 0) + 1);
    }
    return counts;
  }, [categoryScope]);

  // Biggest emitters first.
  const facilitiesByCategory = useMemo(() => {
    const byCategory = new Map<string, CO2Node[]>();
    for (const node of filtered) {
      const category = nodeCategory(node);
      const list = byCategory.get(category) ?? [];
      list.push(node);
      byCategory.set(category, list);
    }
    for (const list of byCategory.values()) {
      list.sort((a, b) => (b.annual_flux ?? 0) - (a.annual_flux ?? 0));
    }
    return byCategory;
  }, [filtered]);

  const selected = new Set(selectedIds);
  const isSelected = (node: CO2Node) => selected.has(node.id);

  const toggleNode = (node: CO2Node) => {
    const next = new Set(selected);
    if (next.has(node.id)) next.delete(node.id);
    else next.add(node.id);
    onChange([...next]);
  };

  const selectAll = (list: CO2Node[]) => {
    const next = new Set(selected);
    for (const node of list) next.add(node.id);
    onChange([...next]);
  };

  const clearAll = (list: CO2Node[]) => {
    const next = new Set(selected);
    for (const node of list) next.delete(node.id);
    onChange([...next]);
  };

  // Selected, outside period.
  const outsidePeriod = nodes.filter((n) => selected.has(n.id) && !operatesIn(n, period)).length;

  const pickedNodes = nodes.filter((n) => selected.has(n.id));
  const emitterCount = pickedNodes.filter((n) => isEmitterCategory(n.node_type)).length;
  const sinkCount = pickedNodes.filter((n) => isSinkCategory(n.node_type)).length;

  const hasActiveFilters =
    countryFilter.size > 0 ||
    stateFilter.size > 0 ||
    municipalityFilter.size > 0 ||
    emitterFilter.size > 0 ||
    sinkFilter.size > 0 ||
    regionFilter.size > 0 ||
    ruralFilter !== "all" ||
    railDistance !== null ||
    !periodOnly ||
    !sameRange(fluxRange, NO_FLUX_RANGE);

  // Blank step reset.
  const canStartOver = selectedIds.length > 0 || hasActiveFilters || search.trim() !== "" || drill !== null;
  const startOver = () => {
    onChange([]);
    clearFilters();
    setSearch("");
    setDrill(null);
    useRoutingRunStore.getState().reset();
  };

  const categoryLabel = (category: string) => t(`co2Nodes.types.${category}`, CATEGORY_LABELS[category] ?? category);
  // top matches, biggest first
  const searchHits = search.trim()
    ? [...filtered].sort((a, b) => (b.annual_flux ?? 0) - (a.annual_flux ?? 0)).slice(0, 8)
    : [];
  const pickedIn = (category: string) =>
    (facilitiesByCategory.get(category) ?? []).reduce((sum, node) => sum + (isSelected(node) ? 1 : 0), 0);

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/30 px-3 py-6 text-xs text-muted-foreground">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        {t("co2Nodes.loading", "Loading nodes…")}
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-6 text-xs text-destructive">
        <AlertCircle className="h-3.5 w-3.5" />
        {t("co2Nodes.loadError", "Could not load the node catalogue.")}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-border bg-muted/20 p-4">
        <div className="flex items-center justify-between gap-2">
          <span role="status" className="text-sm font-semibold tabular-nums">
            {t("co2Nodes.selectedCount", { count: selectedIds.length, defaultValue: "{{count}} selected" })}
          </span>
          {selectedIds.length > 0 && <button type="button" onClick={() => onChange([])} className="rounded text-xs text-muted-foreground hover:text-destructive focus-visible:ring-2 focus-visible:ring-ring">
            {t("co2Nodes.clearSelection", "Clear selection")}
          </button>}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {[
            { label: t("co2Nodes.legend.emitters", "Emission sources"), count: emitterCount, color: EMITTER_COLOR, Icon: Factory },
            { label: t("co2Nodes.legend.sinks", "Storage & utilisation"), count: sinkCount, color: SINK_COLOR, Icon: Database },
          ].map(({ label, count, color, Icon }) => (
            <div key={label} className="rounded-xl border border-border/60 bg-background p-3">
              <div className="flex items-center justify-between gap-2">
                <Icon aria-hidden="true" className="h-4 w-4" style={{ color }} />
                <span className="text-xl font-semibold tabular-nums">{count}</span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{label}</p>
            </div>
          ))}
        </div>
        {selectedIds.length === 0 && <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
          {t("co2Nodes.selectHint", "Nothing selected yet. Tick sites below or click them on the map.")}
        </p>}
        {pickedNodes.length > 0 && (
          <ul className="mt-3 max-h-48 space-y-1 overflow-y-auto">
            {pickedNodes.map((node) => (
              <li key={node.id} className="flex items-center gap-2 rounded-lg bg-background px-2 py-1.5 text-xs">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: isEmitterCategory(node.node_type) ? EMITTER_COLOR : SINK_COLOR }}
                />
                <span className="min-w-0 flex-1 truncate" title={node.node_name ?? node.node_id}>
                  {node.node_name || node.node_id}
                </span>
                <button
                  type="button"
                  onClick={() => toggleNode(node)}
                  aria-label={t("co2Nodes.removeSite", { name: node.node_name || node.node_id, defaultValue: "Remove {{name}}" })}
                  className="rounded p-0.5 text-muted-foreground hover:text-destructive focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>


      {drill ? (
        <CategoryFacilities
          key={drill}
          label={categoryLabel(drill)}
          facilities={facilitiesByCategory.get(drill) ?? []}
          isSelected={isSelected}
          onToggleNode={toggleNode}
          onSelectAll={selectAll}
          onClearAll={clearAll}
          onBack={() => setDrill(null)}
        />
      ) : (
        <>
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            aria-label={t("co2Nodes.searchPlaceholder", "Search by name or id…")}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t("co2Nodes.searchPlaceholder", "Search by name or id…")}
            className="h-11 w-full rounded-xl border border-border bg-background pl-8 pr-3 text-sm text-foreground transition-colors duration-150 placeholder:text-muted-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20"
          />
        </div>
        <AdvancedFilters nodes={nodes} />
      </div>

      {searchHits.length > 0 && (
        <ul className="divide-y divide-border/60 overflow-hidden rounded-xl border border-border bg-card">
          {searchHits.map((node) => (
            <li key={node.id} className={isSelected(node) ? "bg-primary/5" : "hover:bg-muted/40"}>
              <label className="flex cursor-pointer items-center gap-3 px-3 py-2">
                <input type="checkbox" checked={isSelected(node)} onChange={() => toggleNode(node)} className={checkboxClass} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm text-foreground">{node.node_name || node.node_id}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {[categoryLabel(nodeCategory(node)), node.municipality?.trim(), node.country_code].filter(Boolean).join(" · ")}
                  </span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      )}

      {/* Map-linked filters. */}
      <div className="space-y-2">
        <div className="space-y-2">
        <FilterSection
          title={t("co2Nodes.countrySection", "Country")}
          icon={Globe}
          expanded={openSections.has("country")}
          onToggle={() => toggleSection("country")}
          picked={countryFilter.size + stateFilter.size + municipalityFilter.size}
          total={countries.length}
        >
          <LocationRows
            countries={countries}
            countByCountry={countByCountry}
            statesOf={statesOf}
            municipalitiesOf={municipalitiesOf}
            countryFilter={countryFilter}
            stateFilter={stateFilter}
            municipalityFilter={municipalityFilter}
            onToggleCountry={toggleCountry}
            onToggleState={toggleState}
            onToggleMunicipality={toggleMunicipality}
            openKeys={openLocations}
            onToggleOpen={toggleLocationOpen}
            noStateLabel={t("co2Nodes.noState", "No state recorded")}
          />
        </FilterSection>

        <FilterSection
          title={t("co2Nodes.emittersSection", "Emitter categories")}
          icon={Factory}
          expanded={openSections.has("emitters")}
          onToggle={() => toggleSection("emitters")}
          picked={emitterFilter.size}
          total={emitterCategories.length}
        >
          {emitterCategories.map((category) => (
            <CategoryRow
              key={category}
              label={categoryLabel(category)}
              total={countByCategory.get(category) ?? 0}
              picked={pickedIn(category)}
              checked={emitterFilter.has(category)}
              onCheck={() => toggleEmitterCategory(category)}
              onOpen={() => setDrill(category)}
            />
          ))}
        </FilterSection>

        <FilterSection
          title={t("co2Nodes.sinksSection", "Sink categories")}
          icon={Database}
          expanded={openSections.has("sinks")}
          onToggle={() => toggleSection("sinks")}
          picked={sinkFilter.size}
          total={sinkCategories.length}
        >
          {pendingGroups.map(([category, count]) => (
            <div key={category} className="flex items-center gap-2 rounded-lg px-1.5 py-1 text-xs text-foreground">
              <span className="min-w-0 flex-1 truncate pl-5">
                {t(`co2Nodes.types.${category}`, CATEGORY_LABELS[category] ?? category)}
              </span>
              <span className="shrink-0 text-[10px] tabular-nums text-muted-foreground">{count.toLocaleString()}</span>
              <button
                type="button"
                onClick={() => loadDeferred(category)}
                disabled={isLoadingDeferred}
                className="flex shrink-0 items-center gap-1 rounded-md border border-border px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground transition-colors duration-150 hover:bg-muted/50 hover:text-foreground disabled:opacity-60"
              >
                {isLoadingDeferred && <Loader2 className="h-3 w-3 animate-spin" />}
                {t("co2Nodes.loadGroup", "Load")}
              </button>
            </div>
          ))}
          {sinkCategories.length === 0 && pendingGroups.length === 0 ? (
            <p className="px-1.5 py-1 text-[11px] text-muted-foreground">
              {t("co2Nodes.noSinks", "No sinks in the catalogue yet.")}
            </p>
          ) : (
            sinkCategories.map((category) => (
              <CategoryRow
                key={category}
                label={categoryLabel(category)}
                total={countByCategory.get(category) ?? 0}
                picked={pickedIn(category)}
                checked={sinkFilter.has(category)}
                onCheck={() => toggleSinkCategory(category)}
                onOpen={() => setDrill(category)}
              />
            ))
          )}
        </FilterSection>
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={clearFilters}
            className="text-[11px] font-medium text-muted-foreground underline-offset-2 transition-colors duration-150 hover:text-foreground hover:underline"
          >
            {t("co2Nodes.clearFilters", "Clear filters")}
          </button>
        )}
      </div>

        </>
      )}

      {filtered.length === 0 && (
        <p className="rounded-lg border border-border bg-muted/30 px-3 py-4 text-center text-xs text-muted-foreground">
          {nodes.length === 0
            ? t("co2Nodes.catalogueEmpty", "The node catalogue is empty.")
            : t("co2Nodes.empty", "No nodes match your search.")}
        </p>
      )}

      {canStartOver && (
        <div className="flex items-center gap-3 rounded-xl border border-dashed border-border px-3 py-3">
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-medium text-foreground">{t("co2Nodes.startOver", "Start over")}</span>
            <span className="block text-xs text-muted-foreground">
              {t("co2Nodes.startOverHint", "Clears selected sites, filters, search and routes.")}
            </span>
          </span>
          <button
            type="button"
            onClick={startOver}
            className="flex shrink-0 items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground transition-colors duration-150 hover:border-destructive/40 hover:bg-destructive/5 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {t("co2Nodes.clearEverything", "Clear everything")}
          </button>
        </div>
      )}

      <SourceCatalogue />
      {period && (
        <details className="rounded-xl border border-border bg-muted/20 p-3">
          <summary className="cursor-pointer text-xs font-medium focus-visible:ring-2 focus-visible:ring-ring">
            {t("co2Nodes.assessmentPeriod", "Assessment period")} · {period.start}–{period.end}
          </summary>
          <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
          {t("co2Nodes.periodNote", {
            start: period.start,
            end: period.end,
            defaultValue:
              "Assessment period {{start}}–{{end}}: plants count from their commissioning year, coal until its phase-out. Emissions are each plant's latest value, held constant; STORE_CO2 has no projections.",
          })}
          </p>
        </details>
      )}

      {outsidePeriod > 0 && (
        <p role="status" className="flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2 py-1.5 text-[11px] text-amber-700 dark:text-amber-400">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          {t("co2Nodes.outsidePeriod", {
            count: outsidePeriod,
            defaultValue: "{{count}} selected sites do not operate in the assessment period.",
          })}
        </p>
      )}

    </div>
  );
};
