import { useCallback, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Dialog, DialogTrigger, Popover, Button as AriaButton } from "react-aria-components";
import { parseDate } from "@internationalized/date";
import { Brain, Download, Filter, FolderInput, Trash2 } from "lucide-react";
import { AdminSectionHeader } from "../AdminSectionHeader";
import Notification from "@/components/ui/Notification";
import { RangeCalendar } from "@/components/ui/calendar-rac";
import { MoveModelModal } from "@/components/workspace";
import { useTranslation } from "@/i18n";
import { useAuthStore } from "@/store/auth-store";
import { useNotification } from "@/features/notifications";
import { useDeleteConfirm } from "@/hooks/useDeleteConfirm";
import type { ActionConfig } from "@/components/shared/ModelActionGroup";
import type { Model } from "@/features/model-dashboard/services/modelService";
import { useModelsQuery, useTabCountsQuery, useModelStatsQuery } from "@/features/model-dashboard/hooks/useModelsQuery";
import { useModelSelection } from "@/features/model-dashboard/hooks/useModelSelection";
import { useModelDashboardHandlers } from "@/features/model-dashboard/hooks/useModelDashboardHandlers";
import { useBulkOperations } from "@/features/model-dashboard/hooks/useBulkOperations";
import { useCalculationTiming } from "@/features/model-dashboard/hooks/useCalculationTiming";
import { buildModelFamilies, flattenFamilies } from "@/features/model-dashboard/utils/dashboardHelpers";
import {
	ADMIN_STATUS_TAB_ORDER,
	isModelDisabled,
	statusTabParam,
	TAB_LABEL_FALLBACK,
	TAB_LABEL_KEYS,
	type StatusTab,
} from "@/features/model-dashboard/utils/statusHelpers";
import { formatDateRange } from "@/utils/dateHelpers";
import { saveBlob } from "@/utils/fileDownload";
import { ShareModelModal } from "@/features/model-dashboard/components/ShareModelModal";
import { ModelDashboardTable } from "@/features/model-dashboard/components/model-dashboard/ModelDashboardTable";
import { ModelStatusTabs } from "@/features/model-dashboard/components/model-dashboard/ModelStatusTabs";
import { ModelDashboardBulkActions } from "@/features/model-dashboard/components/model-dashboard/ModelDashboardBulkActions";
import {
	ModelDashboardActionsProvider,
	type ModelDashboardActionsContextValue,
} from "@/features/model-dashboard/components/model-dashboard/ModelDashboardActionsContext";
import {
	FilterChip,
	RefreshButton,
	SearchInput,
	TOOLBAR_BUTTON_CLASS,
} from "@/features/model-dashboard/components/model-dashboard/ToolbarControls";

interface AdminModelsPanelProps {
	hasAvailableWebservice: boolean;
	/** opening tab */
	initialStatusTab?: StatusTab;
}

const FIELD_CLASS =
	"h-9 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/30";

const csvCell = (value: unknown) => `"${String(value ?? "").replace(/"/g, '""')}"`;

// selected rows csv
const exportCsv = (models: Model[]) => {
	const header = ["id", "title", "owner", "territory", "status", "created_at", "updated_at"];
	const rows = models.map((m) =>
		[m.id, m.title, m.user_email, m.region || m.country || "", m.status, m.created_at, m.updated_at].map(csvCell).join(",")
	);
	const blob = new Blob([[header.join(","), ...rows].join("\n")], { type: "text/csv;charset=utf-8" });
	saveBlob(blob, `storcito-models-${new Date().toISOString().slice(0, 10)}.csv`);
};

/** all users models */
export function AdminModelsPanel({ hasAvailableWebservice, initialStatusTab = "all" }: AdminModelsPanelProps) {
	const { t } = useTranslation();
	const navigate = useNavigate();
	const user = useAuthStore((s) => s.user);
	const { notification, showSuccess, hide: hideNotification } = useNotification();

	const [filterText, setFilterText] = useState("");
	const [owner, setOwner] = useState("");
	const [territory, setTerritory] = useState("");
	const [fromDate, setFromDate] = useState("");
	const [toDate, setToDate] = useState("");
	const [statusTab, setStatusTab] = useState<StatusTab>(initialStatusTab);
	const [orderBy, setOrderBy] = useState("last_activity");
	const [order, setOrder] = useState<"asc" | "desc">("desc");
	const [currentPage, setCurrentPage] = useState(0);
	const [itemsPerPage, setItemsPerPage] = useState(20);
	const [isRefreshing, setIsRefreshing] = useState(false);
	const [shareModel, setShareModel] = useState<Model | null>(null);
	const [moveModels, setMoveModels] = useState<Model[] | null>(null);

	const filters = {
		search: filterText.trim() || undefined,
		owner: owner.trim() || undefined,
		territory: territory.trim() || undefined,
		from_date: fromDate || undefined,
		to_date: toDate || undefined,
	};
	const resetPage = () => setCurrentPage(0);

	const { data: modelsResponse, isLoading, isError, refetch } = useModelsQuery(
		{
			...filters,
			limit: itemsPerPage,
			offset: currentPage * itemsPerPage,
			sort_by: orderBy,
			sort_order: order,
			status: statusTabParam(statusTab),
			grouped: true,
		},
		{ requireWorkspace: false }
	);
	const { data: tabCounts, isSuccess: countsLoaded } = useTabCountsQuery(filters, { requireWorkspace: false });
	const { data: statsResponse } = useModelStatsQuery();

	const families = useMemo(() => buildModelFamilies(modelsResponse?.data ?? []), [modelsResponse?.data]);
	const pageModels = useMemo(() => flattenFamilies(families), [families]);
	const { calculationStartTimes, calculationCompletionInfo } = useCalculationTiming(pageModels);
	// footer matches tab
	const totalItems = tabCounts?.[statusTab] ?? modelsResponse?.total ?? 0;

	const {
		selectedModels, editingModel, editTitle, isSelected, handleSelectModel, handleSelectAll,
		startTitleEdit, cancelTitleEdit, setEditTitle, clearSelection,
	} = useModelSelection();

	const { handleEdit, handleCopy, handleDelete, handleCalculate, handleDownload, updateTitle: saveTitle, handleBulkDelete } =
		useModelDashboardHandlers({ onRefresh: async () => { await refetch(); } });

	const canUserDeleteModel = useCallback(
		(model: Model) =>
			user?.access_level === "expert" ||
			String(model.user_id) === String(user?.id ?? "") ||
			(!!user?.email && model.user_email?.toLowerCase() === user.email.toLowerCase()),
		[user]
	);

	// idle and owned
	const canDelete = useCallback((m: Model) => !isModelDisabled(m.status) && canUserDeleteModel(m), [canUserDeleteModel]);

	const { handleSingleDelete } = useDeleteConfirm({ sortedModels: pageModels, onDelete: handleDelete });
	const performBulkDelete = useCallback(async () => {
		const ids = selectedModels.filter(canDelete).map((m) => m.id);
		await handleBulkDelete(ids);
		clearSelection();
	}, [selectedModels, canDelete, handleBulkDelete, clearSelection]);
	const { showBulkDeleteConfirm } = useBulkOperations({
		selectedModels,
		sortedModels: pageModels,
		isModelDisabled: (m) => isModelDisabled(m.status),
		onBulkDelete: performBulkDelete,
		onClearSelection: clearSelection,
	});

	const handleSort = useCallback((field: string) => {
		setOrder((prev) => (orderBy === field && prev === "asc" ? "desc" : "asc"));
		setOrderBy(field);
		resetPage();
	}, [orderBy]);

	const handleRefresh = useCallback(async () => {
		setIsRefreshing(true);
		try {
			await refetch();
		} finally {
			setTimeout(() => setIsRefreshing(false), 500);
		}
	}, [refetch]);

	const bulkActions: ActionConfig[] = [
		{
			key: "export",
			icon: Download,
			tooltip: t("model.export", "Export"),
			onClick: () => {
				exportCsv(selectedModels);
				showSuccess(t("adminDashboard.exported", { count: selectedModels.length, defaultValue: "Exported {{count}} models" }));
			},
		},
		{
			key: "move",
			icon: FolderInput,
			tooltip: t("common.tooltips.moveToWorkspace"),
			onClick: () => setMoveModels(selectedModels.filter(canUserDeleteModel)),
			disabled: !selectedModels.some(canUserDeleteModel),
		},
		{
			key: "delete",
			icon: Trash2,
			tooltip: t("common.delete"),
			variant: "danger",
			onClick: showBulkDeleteConfirm,
			disabled: !selectedModels.some(canDelete),
		},
	];

	const actions = useMemo<ModelDashboardActionsContextValue>(() => ({
		variant: "admin",
		selectedModels,
		handleSelectAll,
		handleSort,
		orderBy,
		order,
		user,
		isSelected,
		editingModel,
		editTitle,
		calculationStartTimes,
		runtimeEstimates: {},
		calculationCompletionInfo,
		canUserDeleteModel,
		hasAvailableWebservice,
		handleSelectModel,
		startTitleEdit,
		setEditTitle,
		updateTitle: async () => {
			await saveTitle(editingModel, editTitle);
			cancelTitleEdit();
		},
		cancelTitleEdit,
		handleView: (m) => navigate(`/app/model-results/${m.id}`, { state: { from: "admin" } }),
		handleEdit,
		handleDownload,
		handleCopy,
		handleCalculateSingle: (m) => void handleCalculate([m.id]),
		handleSingleDelete,
		handleShare: setShareModel,
		handleMoveToWorkspace: (m) => setMoveModels([m]),
		currentPage,
		itemsPerPage,
		handlePageChange: setCurrentPage,
		handleItemsPerPageChange: (n) => {
			setItemsPerPage(n);
			resetPage();
		},
		handleNewModel: () => navigate("/app/model-dashboard/new-model"),
		isModelLimitReached: false,
		statsTotal: undefined,
		statsModelLimit: undefined,
		statusTab,
	}), [
		selectedModels, handleSelectAll, handleSort, orderBy, order, user, isSelected, editingModel, editTitle,
		calculationStartTimes, calculationCompletionInfo, canUserDeleteModel, hasAvailableWebservice, handleSelectModel,
		startTitleEdit, setEditTitle, saveTitle, cancelTitleEdit, navigate, handleEdit, handleDownload, handleCopy,
		handleCalculate, handleSingleDelete, currentPage, itemsPerPage, statusTab,
	]);

	// active filter chips
	const tabLabel = (tab: StatusTab) => t(TAB_LABEL_KEYS[tab], TAB_LABEL_FALLBACK[tab] ?? "");
	const chips = [
		owner && { key: "owner", label: `${t("model.owner", "Owner")}: ${owner}`, clear: () => setOwner("") },
		territory && { key: "territory", label: `${t("model.territory", "Territory")}: ${territory}`, clear: () => setTerritory("") },
		statusTab !== "all" && { key: "status", label: `${t("model.status", "Status")}: ${tabLabel(statusTab)}`, clear: () => setStatusTab("all") },
		(fromDate || toDate) && {
			key: "date",
			label: fromDate && toDate ? formatDateRange(fromDate, toDate) : fromDate || toDate,
			clear: () => { setFromDate(""); setToDate(""); },
		},
	].filter(Boolean) as { key: string; label: string; clear: () => void }[];
	const activeFilterCount = chips.length;
	const clearAll = () => {
		setOwner(""); setTerritory(""); setStatusTab("all"); setFromDate(""); setToDate("");
		resetPage();
	};

	return (
		<div className="space-y-4">
			<AdminSectionHeader
				icon={Brain}
				title={t("modelsManagement.title", "All Models")}
				subtitle={t("modelsManagement.subtitle", "Models from all users in the system")}
			>
				<SearchInput
					value={filterText}
					onChange={(v) => { setFilterText(v); resetPage(); }}
					placeholder={t("modelsManagement.searchPlaceholder", "Search models…")}
					className="w-full sm:w-72 sm:flex-none"
				/>
				<DialogTrigger>
					<AriaButton className={`${TOOLBAR_BUTTON_CLASS} cursor-pointer`}>
						<Filter className="h-4 w-4 text-muted-foreground" />
						{t("adminDashboard.filters.filter", "Filter")}
						{activeFilterCount > 0 && (
							<span className="rounded-full bg-foreground px-1.5 py-0.5 text-[11px] leading-none text-background tabular-nums">
								{activeFilterCount}
							</span>
						)}
					</AriaButton>
					<Popover placement="bottom start" offset={6} className="z-50 w-[22rem] rounded-xl border border-border bg-popover shadow-lg outline-hidden">
						<Dialog aria-label={t("adminDashboard.filters.filter", "Filter")} className="space-y-3 p-4 outline-hidden">
							<label className="block space-y-1.5">
								<span className="text-xs font-medium text-muted-foreground">{t("model.owner", "Owner")}</span>
								<input
									className={FIELD_CLASS}
									value={owner}
									placeholder={t("adminDashboard.filters.ownerPlaceholder", "Owner email")}
									onChange={(e) => { setOwner(e.target.value); resetPage(); }}
								/>
							</label>
							<label className="block space-y-1.5">
								<span className="text-xs font-medium text-muted-foreground">{t("model.territory", "Territory")}</span>
								<input
									className={FIELD_CLASS}
									value={territory}
									placeholder={t("adminDashboard.filters.territoryPlaceholder", "e.g. Galicia")}
									onChange={(e) => { setTerritory(e.target.value); resetPage(); }}
								/>
							</label>
							<label className="block space-y-1.5">
								<span className="text-xs font-medium text-muted-foreground">{t("model.status", "Status")}</span>
								<select
									className={FIELD_CLASS}
									value={statusTab}
									onChange={(e) => { setStatusTab(e.target.value as StatusTab); resetPage(); }}
								>
									{ADMIN_STATUS_TAB_ORDER.map((tab) => (
										<option key={tab} value={tab}>{tabLabel(tab)}</option>
									))}
								</select>
							</label>
							<div className="space-y-1.5">
								<span className="text-xs font-medium text-muted-foreground">{t("adminDashboard.filters.dateRange", "Date range")}</span>
								<div className="rounded-lg border border-border">
									<RangeCalendar
										maxYear={new Date().getFullYear() + 1}
										value={fromDate && toDate ? { start: parseDate(fromDate), end: parseDate(toDate) } : null}
										onChange={(range) => {
											if (!range) return;
											setFromDate(range.start.toString());
											setToDate(range.end.toString());
											resetPage();
										}}
									/>
								</div>
							</div>
						</Dialog>
					</Popover>
				</DialogTrigger>
				<RefreshButton onClick={() => void handleRefresh()} spinning={isRefreshing || isLoading} label={t("modelsManagement.refresh", "Refresh")} />
			</AdminSectionHeader>

			<div className="md-card overflow-hidden">
				{/* active filters */}
				{chips.length > 0 && (
					<div className="flex flex-wrap items-center gap-2 px-4 pt-3 sm:px-5">
						{chips.map((chip) => (
							<FilterChip
								key={chip.key}
								label={chip.label}
								onRemove={() => { chip.clear(); resetPage(); }}
								removeLabel={t("adminDashboard.filters.remove", "Remove filter")}
							/>
						))}
						<button
							type="button"
							onClick={clearAll}
							className="text-xs font-medium text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
						>
							{t("adminDashboard.filters.clearAll", "Clear all")}
						</button>
					</div>
				)}

				<ModelStatusTabs
					stats={statsResponse?.data ?? { total: 0, draft: 0, queue: 0, running: 0, completed: 0, published: 0, failed: 0, cancelled: 0, model_limit: 0, remaining: -1, is_unlimited: true }}
					tabCounts={tabCounts}
					statsLoaded={countsLoaded}
					pinnedCount={0}
					activeTab={statusTab}
					onTabChange={(tab) => { setStatusTab(tab); resetPage(); }}
					tabs={ADMIN_STATUS_TAB_ORDER}
					showLimit={false}
				/>

				<ModelDashboardBulkActions selectedCount={selectedModels.length} actions={bulkActions} onClear={clearSelection} />

				<ModelDashboardActionsProvider value={actions}>
					<ModelDashboardTable
						isLoading={isLoading}
						isLoadingWorkspace={false}
						families={families}
						totalItems={totalItems}
						filterText={filterText}
						isError={isError}
						onRetry={() => void refetch()}
					/>
				</ModelDashboardActionsProvider>
			</div>

			<ShareModelModal
				isOpen={shareModel !== null}
				model={shareModel}
				onClose={() => setShareModel(null)}
				onSuccess={() => {
					setShareModel(null);
					showSuccess(t("modelsManagement.notifications.shared"));
				}}
			/>
			<MoveModelModal
				isOpen={moveModels !== null}
				model={moveModels?.length === 1 ? moveModels[0] : null}
				models={moveModels && moveModels.length > 1 ? moveModels : undefined}
				currentWorkspaceId={moveModels?.[0]?.workspace_id ?? null}
				onClose={() => setMoveModels(null)}
				onSuccess={() => {
					setMoveModels(null);
					clearSelection();
					void refetch();
				}}
			/>
			<Notification
				isOpen={notification.open}
				message={notification.message}
				severity={notification.severity}
				onClose={hideNotification}
			/>
		</div>
	);
}
