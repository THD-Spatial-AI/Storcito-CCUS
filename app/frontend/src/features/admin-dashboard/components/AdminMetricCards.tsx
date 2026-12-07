import type { ReactNode } from "react";
import { Activity, Boxes, Server, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/i18n";
import type { AdminMetrics } from "@/features/model-dashboard/services/modelService";

type HealthState = "healthy" | "degraded" | "down";

// instance fields used
interface EngineInstance {
	status: string;
	available: boolean;
}

interface AdminMetricCardsProps {
	metrics?: AdminMetrics;
	metricsLoading: boolean;
	metricsError: boolean;
	usersOnline: number;
	usersTotal: number | null;
	usersLoading: boolean;
	engines: EngineInstance[];
	engineError: string | null;
}

// disabled instances ignored
const overallHealth = (engines: EngineInstance[], error: string | null): HealthState => {
	const active = engines.filter((e) => e.status === "active");
	const reachable = active.filter((e) => e.available);
	if (error || reachable.length === 0) return "down";
	if (reachable.length < active.length) return "degraded";
	return "healthy";
};

const ENGINE_TONE: Record<HealthState, { dot: string; text: string }> = {
	healthy: { dot: "bg-emerald-500", text: "text-emerald-700 dark:text-emerald-400" },
	degraded: { dot: "bg-amber-500", text: "text-amber-700 dark:text-amber-400" },
	down: { dot: "bg-red-500", text: "text-destructive" },
};

const formatRunTime = (seconds: number | null | undefined): string | null => {
	if (seconds == null || !Number.isFinite(seconds)) return null;
	const mins = Math.round(seconds / 60);
	if (mins < 1) return "<1 min";
	if (mins < 60) return `${mins} min`;
	const h = Math.floor(mins / 60);
	const m = mins % 60;
	return m ? `${h} h ${m} min` : `${h} h`;
};

interface MetricCardProps {
	icon: ReactNode;
	label: string;
	value: ReactNode;
	trend?: ReactNode;
	loading?: boolean;
}

function MetricCard({ icon, label, value, trend, loading }: MetricCardProps) {
	return (
		<div className="md-card flex flex-col gap-1.5 px-4 py-3.5 [@media(pointer:coarse)]:gap-1 [@media(pointer:coarse)]:px-3 [@media(pointer:coarse)]:py-2.5">
			<div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
				<span className="text-foreground/50">{icon}</span>
				{label}
			</div>
			{loading ? (
				<>
					<div className="md-skeleton h-6 w-16 rounded-md bg-muted" />
					<div className="md-skeleton h-3 w-28 rounded bg-muted" />
				</>
			) : (
				<>
					<div className="text-xl font-semibold tabular-nums tracking-tight text-foreground [@media(pointer:coarse)]:text-lg">{value}</div>
					{trend && <div className="text-xs text-muted-foreground">{trend}</div>}
				</>
			)}
		</div>
	);
}

/** system numbers above */
export function AdminMetricCards({
	metrics, metricsLoading, metricsError, usersOnline, usersTotal, usersLoading, engines, engineError,
}: AdminMetricCardsProps) {
	const { t } = useTranslation();
	const state = overallHealth(engines, engineError);
	const tone = ENGINE_TONE[state];
	const avg = formatRunTime(metrics?.avg_run_seconds);
	const dash = "—";

	return (
		// touch one row
		<div className="md-rise grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4 [@media(pointer:coarse)]:gap-2 [@media(pointer:coarse)]:sm:grid-cols-4" style={{ animationDelay: "60ms" }}>
			<MetricCard
				icon={<Boxes className="h-4 w-4" />}
				label={t("adminDashboard.metrics.totalModels", "Total models")}
				loading={metricsLoading}
				value={metricsError ? dash : metrics?.total_models ?? 0}
				trend={
					metricsError
						? t("adminDashboard.metrics.unavailable", "Could not load")
						: t("adminDashboard.metrics.today", { count: metrics?.created_today ?? 0, defaultValue: "+{{count}} today" })
				}
			/>
			<MetricCard
				icon={<Activity className="h-4 w-4" />}
				label={t("adminDashboard.metrics.runs24h", "Runs in the last 24h")}
				loading={metricsLoading}
				value={metricsError ? dash : metrics?.runs_24h ?? 0}
				trend={
					metricsError ? (
						t("adminDashboard.metrics.unavailable", "Could not load")
					) : (metrics?.failed_24h ?? 0) > 0 ? (
						<span className="font-medium text-destructive">
							{t("adminDashboard.metrics.failed", { count: metrics?.failed_24h ?? 0, defaultValue: "{{count}} failed" })}
						</span>
					) : (
						t("adminDashboard.metrics.noFailures", "No failures")
					)
				}
			/>
			<MetricCard
				icon={<Users className="h-4 w-4" />}
				label={t("adminDashboard.metrics.activeUsers", "Active users")}
				loading={usersLoading && usersTotal === null}
				value={
					<>
						{usersOnline}
						<span className="text-sm font-normal text-muted-foreground"> / {usersTotal ?? dash}</span>
					</>
				}
				trend={t("adminDashboard.metrics.onlineNow", "Online now / total")}
			/>
			<MetricCard
				icon={<Server className="h-4 w-4" />}
				label={t("adminDashboard.metrics.engine", "Engine status")}
				value={
					<span className={cn("inline-flex items-center gap-2", tone.text)}>
						<span className={cn("h-2.5 w-2.5 rounded-full", tone.dot)} aria-hidden />
						{t(`adminDashboard.metrics.${state}`, state === "healthy" ? "Healthy" : state === "degraded" ? "Degraded" : "Down")}
					</span>
				}
				trend={
					<>
						{t("adminDashboard.metrics.queue", { count: metrics?.queued ?? 0, defaultValue: "{{count}} in queue" })}
						{" · "}
						{avg
							? t("adminDashboard.metrics.avgRun", { time: avg, defaultValue: "avg {{time}}" })
							: t("adminDashboard.metrics.noAvg", "no recent runs")}
					</>
				}
			/>
		</div>
	);
}
