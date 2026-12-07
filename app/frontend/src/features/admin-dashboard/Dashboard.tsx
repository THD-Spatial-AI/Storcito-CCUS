import React, { useState, lazy, Suspense } from "react";
import { UserCog } from "lucide-react";
import { useTranslation } from "@/i18n";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { useAuth } from "@/providers/auth-provider";
import { useAdminUsersCount } from "./hooks/useAdminUsersCount";
import { useWebservices } from "./hooks/useWebservices";
import { AdminMetricCards } from "./components/AdminMetricCards";
import { useAdminMetricsQuery } from "@/features/model-dashboard/hooks/useModelsQuery";
import { AdminOverview } from "./components/AdminOverview";
import { BackButton } from "@/components/ui/BackButton";
import { getAdminNavGroups, type DashboardTabKey } from "./utils/dashboardHelpers";
import { SectionNav } from "@/components/ui/SectionNav";
import type { StatusTab } from "@/features/model-dashboard/utils/statusHelpers";

// lazy tab sections
const WebservicesManagement = lazy(() => import("./WebservicesManagement"));
const UserManagement = lazy(() => import("./UserManagement").then(m => ({ default: m.UserManagement })));
const AdminModelsPanel = lazy(() => import("./components/admin-models/AdminModelsPanel").then(m => ({ default: m.AdminModelsPanel })));
const FeedbackManagement = lazy(() => import("./FeedbackManagement").then(m => ({ default: m.FeedbackManagement })));

// tab loading fallback
const TabLoadingFallback = () => {
	const { t } = useTranslation();
	return (
	<div className="flex items-center justify-center py-16">
		<div className="flex flex-col items-center gap-4">
			<div className="relative">
				<div className="w-12 h-12 rounded-full border-4 border-gray-200"></div>
				<div className="absolute top-0 left-0 w-12 h-12 rounded-full border-4 border-gray-600 border-t-transparent animate-spin"></div>
			</div>
			<span className="text-sm text-gray-500 dark:text-gray-400 font-medium">{t('adminDashboard.loadingContent')}</span>
		</div>
	</div>
);
};

export const Dashboard: React.FC = () => {
	const { t } = useTranslation();
	useDocumentTitle(t('adminDashboard.title'));
	
	const { user } = useAuth();

	const isExpert = user?.access_level === "expert";
	const isManager = user?.access_level === "manager";
	const canManageUsers = isExpert || isManager;
	const { usersCount, usersCountLoading, onlineCount, refreshUsersCount } = useAdminUsersCount(canManageUsers);

	const { data: adminMetrics, isLoading: metricsLoading, isError: metricsError } = useAdminMetricsQuery(canManageUsers);
	// engine status poll
	const { webservices, summary: webserviceSummary, error: webserviceError } = useWebservices({}, { autoRefresh: true, refreshInterval: 15000 });

	const navGroups = getAdminNavGroups(t, canManageUsers, isExpert);
	const [activeTab, setActiveTab] = useState<DashboardTabKey>("overview");
	// overview deep links
	const [modelsTab, setModelsTab] = useState<StatusTab>("all");
	const openTab = (key: DashboardTabKey) => {
		if (key === "models") setModelsTab("all");
		setActiveTab(key);
	};
	const openModels = (tab: StatusTab) => {
		setModelsTab(tab);
		setActiveTab("models");
	};

	return (
		<div className="min-h-full bg-background">
			<div className="w-full px-4 py-6 sm:px-6 lg:px-8 [@media(pointer:coarse)]:py-3">

				{/* touch compact header */}
				<div className="md-rise mb-8 [@media(pointer:coarse)]:mb-4">
					<div className="flex flex-wrap items-center gap-2.5">
						{/* back before title */}
						<BackButton iconOnly />
						<h1 className="text-lg font-semibold tracking-tight text-foreground sm:text-xl">
							{t('common.sidebar.admin', 'Admin')}
						</h1>
						{/* role beside title */}
						{canManageUsers && (
							<span className="inline-flex h-6 items-center gap-1.5 rounded-full border border-border bg-muted/60 px-2.5 text-xs font-medium text-foreground">
								<UserCog className="h-3.5 w-3.5 text-muted-foreground" />
								{t('adminDashboard.administrator')}
							</span>
						)}
					</div>
					<p className="mt-0.5 text-sm text-muted-foreground [@media(pointer:coarse)]:hidden">{t('adminDashboard.managePlatform')}</p>
				</div>

				<div className="grid grid-cols-1 gap-6 2xl:grid-cols-[232px_minmax(0,1fr)] 2xl:gap-8 [@media(pointer:coarse)]:gap-4">
					{/* section menu */}
					<SectionNav wideOnly groups={navGroups} active={activeTab} onSelect={openTab} ariaLabel={t('adminDashboard.title')} />

					{/* section content */}
					<div key={activeTab} className="md-fade-in min-w-0">
						<Suspense fallback={<TabLoadingFallback />}>
							{activeTab === "overview" && (
								// cards stay compact
								<div className="max-w-[1120px] space-y-6 [@media(pointer:coarse)]:space-y-4">
									{canManageUsers && (
										<AdminMetricCards
											metrics={adminMetrics}
											metricsLoading={metricsLoading}
											metricsError={metricsError}
											usersOnline={onlineCount}
											usersTotal={usersCountLoading && !usersCount ? null : usersCount}
											usersLoading={usersCountLoading}
											engines={webservices}
											engineError={webserviceError}
										/>
									)}
									<AdminOverview
										canManageUsers={canManageUsers}
										onOpenModels={openModels}
										onOpenUsers={() => setActiveTab("users")}
									/>
								</div>
							)}
							{activeTab === "models" && canManageUsers && (
								<AdminModelsPanel
									key={modelsTab}
									initialStatusTab={modelsTab}
									hasAvailableWebservice={(webserviceSummary?.available ?? 0) > 0}
								/>
							)}
							{activeTab === "webservices" && <WebservicesManagement readOnly={!isExpert} />}
							{activeTab === "feedback" && isExpert && <FeedbackManagement />}
							{activeTab === "users" && canManageUsers && <UserManagement onUsersMutated={refreshUsersCount} />}
						</Suspense>
					</div>
				</div>
			</div>
		</div>
	);
};
