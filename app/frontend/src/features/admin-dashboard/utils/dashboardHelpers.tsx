import { Brain, FileText, LayoutDashboard, Users, Zap } from 'lucide-react';
import type { SectionNavGroup } from '@/components/ui/SectionNav';

type TranslateFn = (key: string, options?: Record<string, unknown>) => string;

export type DashboardTabKey = 'overview' | 'models' | 'webservices' | 'feedback' | 'users';


// grouped admin menu
export function getAdminNavGroups(t: TranslateFn, canManageUsers: boolean, isExpert: boolean): SectionNavGroup<DashboardTabKey>[] {
  const keep = <T extends { key: DashboardTabKey }>(items: (T & { show: boolean })[]): T[] =>
    items.filter((item) => item.show);
  const groups: SectionNavGroup<DashboardTabKey>[] = [
    { items: [{ key: 'overview', label: t('adminDashboard.tabs.overview'), icon: LayoutDashboard }] },
    {
      label: t('adminDashboard.groups.platform'),
      items: keep([
        { key: 'models' as const, label: t('adminDashboard.tabs.allSimulationModels'), icon: Brain, show: canManageUsers },
        { key: 'webservices' as const, label: t('adminDashboard.tabs.simulationEngine'), icon: Zap, show: true },
      ]),
    },
    {
      label: t('adminDashboard.groups.people'),
      items: keep([
        { key: 'users' as const, label: t('adminDashboard.tabs.userManagement'), icon: Users, show: canManageUsers },
        { key: 'feedback' as const, label: t('adminDashboard.tabs.feedback'), icon: FileText, show: isExpert },
      ]),
    },
  ];
  return groups.filter((group) => group.items.length > 0);
}

export function getAccessLevelName(level: string, t: TranslateFn): string {
  const names: Record<string, string> = {
    expert: t('adminDashboard.accessLevels.expert'),
    manager: t('adminDashboard.accessLevels.manager'),
    intermediate: t('adminDashboard.accessLevels.intermediate'),
    very_low: t('adminDashboard.accessLevels.veryLow'),
  };
  return names[level] || t('adminDashboard.accessLevels.unknown');
}
