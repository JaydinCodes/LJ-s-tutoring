// src/features/students/useStudentNotifications.ts
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { studentNotificationsRepository } from './studentNotificationsRepository';
import { useStudentScope } from './studentQueries';

export const notificationKeys = {
  all: ['student_notifications'] as const,
  list: (scope: string) => [...notificationKeys.all, scope] as const,
};

export function useStudentNotifications() {
  const scope = useStudentScope();
  return useQuery({
    queryKey: notificationKeys.list(scope),
    enabled: scope !== 'anonymous',
    queryFn: () => studentNotificationsRepository.getNotifications(),
    staleTime: 30_000,
  });
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient();
  const scope = useStudentScope();
  return useMutation({
    mutationFn: (notificationId: string) => studentNotificationsRepository.markAsRead(notificationId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: notificationKeys.list(scope) }),
  });
}

export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient();
  const scope = useStudentScope();
  return useMutation({
    mutationFn: () => studentNotificationsRepository.markAllAsRead(),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: notificationKeys.list(scope) }),
  });
}
