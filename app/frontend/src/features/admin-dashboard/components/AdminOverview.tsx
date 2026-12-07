import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, CircleAlert, Loader2, UserPlus } from "lucide-react";
import { useTranslation } from "@/i18n";
import { TimeAgo } from "@/components/ui/TimeAgo";
import StatusBadge from "@/components/ui/StatusBadge";
import { listAdminUsers } from "@/services/userManagement";
import { useModelsQuery } from "@/features/model-dashboard/hooks/useModelsQuery";
import type { Model } from "@/features/model-dashboard/services/modelService";
import { displayTitle } from "@/features/model-dashboard/utils/modelDisplay";
import { statusTabParam, type StatusTab } from "@/features/model-dashboard/utils/statusHelpers";

interface AdminOverviewProps {
	canManageUsers: boolean;
	onOpenModels: (tab: StatusTab) => void;
	onOpenUsers: () => void;
}

const LIST_SIZE = 5;

interface PanelProps {
	icon: ReactNode;
	title: string;
	actionLabel: string;
	onAction: () => void;
	loading: boolean;
	error: boolean;
	empty: string;
	children: ReactNode[];
}

// one overview list
function Panel({ icon, title, actionLabel, onAction, loading, error, empty, children }: PanelProps) {
	const { t } = useTranslation();
	return (
		<section className="md-card flex flex-col">
			<header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3 [@media(pointer:coarse)]:py-2">
				<h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
					<span className="text-foreground/60">{icon}</span>
					{title}
				</h3>
				<button
					type="button"
					onClick={onAction}
					className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
				>
					{actionLabel}
					<ArrowRight className="h-3.5 w-3.5" />
				</button>
			</header>
			{loading ? (
				<div className="space-y-3 p-4">
					{Array.from({ length: 3 }, (_, i) => (
						<div key={i} className="md-skeleton h-4 rounded bg-muted" style={{ width: `${80 - i * 15}%` }} />
					))}
				</div>
			) : error ? (
				<p className="p-4 text-sm text-destructive">{t("adminDashboard.metrics.unavailable", "Could not load")}</p>
			) : children.length === 0 ? (
				<p className="p-4 text-sm text-muted-foreground [@media(pointer:coarse)]:py-3">{empty}</p>
			) : (
				<ul className="divide-y divide-border/70">{children}</ul>
			)}
		</section>
	);
}

/** needs attention now */
export function AdminOverview({ canManageUsers, onOpenModels, onOpenUsers }: AdminOverviewProps) {
	const { t } = useTranslation();
	const navigate = useNavigate();

	const recent = { limit: LIST_SIZE, offset: 0, sort_by: "last_activity", sort_order: "desc" };
	const failed = useModelsQuery({ ...recent, status: statusTabParam("failed") }, { requireWorkspace: false });
	const active = useModelsQuery({ ...recent, status: statusTabParam("running") }, { requireWorkspace: false });
	const users = useQuery({
		queryKey: ["admin", "newest-users"],
		queryFn: () => listAdminUsers({ page: 1, perPage: 100 }),
		enabled: canManageUsers,
		staleTime: 60_000,
	});
	// newest first
	const newestUsers = [...(users.data?.data?.data ?? [])]
		.sort((a, b) => (b.created_at ?? 0) - (a.created_at ?? 0))
		.slice(0, LIST_SIZE);

	const modelRow = (model: Model) => (
		<li key={model.id}>
			<button
				type="button"
				onClick={() =>
					navigate(model.status === "failed" || model.status === "cancelled"
						? `/app/model-dashboard/edit/${model.id}`
						: `/app/model-results/${model.id}`, { state: { from: "admin" } })
				}
				className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-muted/40 focus-visible:bg-muted/60 focus-visible:outline-none"
			>
				<span className="min-w-0 flex-1">
					<span className="block truncate text-sm font-medium text-foreground">{displayTitle(model)}</span>
					<span className="block truncate text-xs text-muted-foreground">{model.user_email}</span>
				</span>
				<StatusBadge status={model.status} size="small" />
				<span className="w-20 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
					<TimeAgo date={model.updated_at} />
				</span>
			</button>
		</li>
	);

	return (
		<div className={`grid grid-cols-1 gap-4 [@media(pointer:coarse)]:gap-3 ${canManageUsers ? "xl:grid-cols-3" : "lg:grid-cols-2"}`}>
			<Panel
				icon={<CircleAlert className="h-4 w-4" />}
				title={t("adminDashboard.overview.failed", "Recent failed runs")}
				actionLabel={t("adminDashboard.overview.viewAll", "View all")}
				onAction={() => onOpenModels("failed")}
				loading={failed.isLoading}
				error={failed.isError}
				empty={t("adminDashboard.overview.noFailed", "No failed runs. All good.")}
			>
				{(failed.data?.data ?? []).map(modelRow)}
			</Panel>
			<Panel
				icon={<Loader2 className="h-4 w-4" />}
				title={t("adminDashboard.overview.active", "Running and queued")}
				actionLabel={t("adminDashboard.overview.viewAll", "View all")}
				onAction={() => onOpenModels("in_progress")}
				loading={active.isLoading}
				error={active.isError}
				empty={t("adminDashboard.overview.noActive", "Nothing is running right now.")}
			>
				{(active.data?.data ?? []).map(modelRow)}
			</Panel>
			{canManageUsers && (
				<Panel
					icon={<UserPlus className="h-4 w-4" />}
					title={t("adminDashboard.overview.newUsers", "Newest users")}
					actionLabel={t("adminDashboard.overview.manageUsers", "Manage users")}
					onAction={onOpenUsers}
					loading={users.isLoading}
					error={users.isError || users.data?.success === false}
					empty={t("adminDashboard.overview.noUsers", "No users yet.")}
				>
					{newestUsers.map((u) => (
						<li key={u.id} className="flex items-center gap-3 px-4 py-2.5">
							<span aria-hidden className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold uppercase text-foreground/70">
								{(u.name || u.email || "?").charAt(0)}
							</span>
							<span className="min-w-0 flex-1">
								<span className="block truncate text-sm font-medium text-foreground">{u.name || u.email}</span>
								<span className="block truncate text-xs text-muted-foreground">{u.email}</span>
							</span>
							{u.created_at ? (
								<span className="w-20 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
									<TimeAgo date={new Date(u.created_at)} />
								</span>
							) : null}
						</li>
					))}
				</Panel>
			)}
		</div>
	);
}
