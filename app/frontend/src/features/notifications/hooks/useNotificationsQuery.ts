import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { QueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { notificationsService } from "@/features/notifications/services/notifications";
import { subscribeToNotificationStream } from "@/features/notifications/services/notificationStream";

export interface Notification {
  id: number | string;
  notification_id?: number;
  title: string;
  message: string;
  type: "warning" | "error" | "success" | "info" | "maintenance";
  read: boolean;
  created_at: string;
  service?: string;
  scheduled_at?: string;
  model_id?: number;
}

interface NotificationsResponse {
  success: boolean;
  notifications: Notification[];
}

// React Query keys
const notificationKeys = {
  all: ["notifications"] as const,
  lists: () => [...notificationKeys.all, "list"] as const,
  list: (params?: { last30Days?: boolean }) => [...notificationKeys.lists(), params] as const,
};

export { closeNotificationStream } from "@/features/notifications/services/notificationStream";

export const useNotificationsQuery = (params?: { last30Days?: boolean }) => {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: notificationKeys.list(params),
    queryFn: async () => {
      return notificationsService.list(params);
    },
    staleTime: Infinity,
    refetchInterval: false,
    refetchOnWindowFocus: false,
  });

  // Live updates over the tab's shared stream.
  useEffect(
    () => subscribeToNotificationStream({
      onNotification: (ev) => handleIncomingNotification(ev, queryClient),
    }),
    [queryClient],
  );

  return query;
};

// Incoming notification.
function handleIncomingNotification(ev: MessageEvent, queryClient: QueryClient) {
  try {
    const incoming = JSON.parse(ev.data) as Notification;
    updateNotificationsList(incoming, queryClient);
    // Refresh on completion.
    if (incoming.type === "success" || incoming.type === "error") {
      queryClient.invalidateQueries({ queryKey: ["models"] });
    }
  } catch {
    // Ignore parse errors
  }
}

// Prepend the notification.
function updateNotificationsList(incoming: Notification, queryClient: QueryClient) {
  queryClient.setQueriesData<NotificationsResponse>(
    { queryKey: notificationKeys.lists() },
    (old: NotificationsResponse | undefined) => {
      if (!old) return old;

      const exists = old.notifications?.some((n) => n.id === incoming.id);
      if (exists) return old;

      const next = [incoming, ...(old.notifications || [])];
      return { ...old, notifications: next.slice(0, 50) };
    }
  );
}

/** Optimistic list update. */
const useOptimisticNotificationsMutation = <TVariables = void>(
  mutationFn: (variables: TVariables) => Promise<unknown>,
  update: (old: NotificationsResponse, variables: TVariables) => NotificationsResponse,
) => {
  const queryClient = useQueryClient();
  const listKey = notificationKeys.lists();

  return useMutation({
    mutationFn,
    onMutate: async (variables: TVariables) => {
      await queryClient.cancelQueries({ queryKey: listKey });
      const previousData = queryClient.getQueriesData({ queryKey: listKey });
      queryClient.setQueriesData<NotificationsResponse>({ queryKey: listKey }, (old) =>
        old ? update(old, variables) : old,
      );
      return { previousData };
    },
    onError: (_error, _variables, context) => {
      for (const [queryKey, data] of context?.previousData ?? []) {
        queryClient.setQueryData(queryKey, data);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: listKey });
    },
  });
};

// Mark one read.
export const useMarkNotificationReadMutation = () =>
  useOptimisticNotificationsMutation(
    (id: number | string) => notificationsService.markRead(id),
    (old, id) =>
      old.notifications
        ? { ...old, notifications: old.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)) }
        : old,
  );

// Mark all read.
export const useMarkAllNotificationsReadMutation = () =>
  useOptimisticNotificationsMutation(
    () => notificationsService.markAllRead(),
    (old) =>
      old.notifications ? { ...old, notifications: old.notifications.map((n) => ({ ...n, read: true })) } : old,
  );

// Clear all.
export const useClearAllNotificationsMutation = () =>
  useOptimisticNotificationsMutation(
    () => notificationsService.clearAll(),
    (old) => ({ ...old, notifications: [] }),
  );

export type NotificationTab = "all" | "model" | "system";

// maintenance is system
export const isSystemNotification = (n: Notification) => n.type === "maintenance" || Boolean(n.service);

/** tab filter actions */
export function useNotificationTabs(notifications: Notification[]) {
  const [tab, setTab] = useState<NotificationTab>("all");
  const markOne = useMarkNotificationReadMutation();
  const markAll = useMarkAllNotificationsReadMutation();

  const visible = useMemo(
    () => (tab === "all" ? notifications : notifications.filter((n) => (tab === "system") === isSystemNotification(n))),
    [notifications, tab],
  );
  const unread = useMemo(() => {
    const open = notifications.filter((n) => !n.read);
    const system = open.filter(isSystemNotification).length;
    return { all: open.length, model: open.length - system, system };
  }, [notifications]);

  // only this tab
  const markVisibleRead = async () => {
    try {
      if (tab === "all") await markAll.mutateAsync();
      else await Promise.all(visible.filter((n) => !n.read).map((n) => markOne.mutateAsync(n.id)));
    } catch (error) {
      if (import.meta.env.DEV) console.error("Failed to mark as read:", error);
    }
  };

  const markRead = async (id: number | string) => {
    try {
      await markOne.mutateAsync(id);
    } catch (error) {
      if (import.meta.env.DEV) console.error("Failed to mark as read:", error);
    }
  };

  // server clears everything
  return { tab, setTab, visible, unread, markRead, markVisibleRead, canClear: tab === "all" };
}
