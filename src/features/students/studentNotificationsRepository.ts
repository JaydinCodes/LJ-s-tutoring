// src/features/students/studentNotificationsRepository.ts
import { requireSupabase } from '../../lib/supabase/client';
import { callRpc } from '../../lib/supabase/rpc';
import { isE2EAuthMockEnabled } from '../../lib/e2e/mockAuth';
import type { StudentNotification } from '../../types/lms';

export function studentNotificationHref(notification: Pick<StudentNotification, 'link' | 'entity_type' | 'entity_id' | 'type'>) {
  const origin = 'https://portal.invalid';
  const link = notification.link;
  if (typeof link === 'string' && link.startsWith('/') && !link.startsWith('//')) {
    try {
      const url = new URL(link, origin);
      if (url.origin === origin && /^\/dashboard\/student(?:\/|$)/.test(url.pathname)) {
        return url.pathname + url.search + url.hash;
      }
    } catch {
      // Use the notification's entity or type to choose a safe destination.
    }
  }
  if (notification.entity_type === 'assignment' && notification.entity_id
    && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(notification.entity_id)) {
    return `/dashboard/student/assignments/${notification.entity_id}`;
  }
  if (notification.type === 'GRADE_RELEASED') return '/dashboard/student/results';
  if (notification.type === 'ASSIGNMENT_DUE' || notification.type === 'ASSIGNMENT_RELEASED' || notification.type === 'ASSIGNMENT_UPDATED') {
    return '/dashboard/student/assignments';
  }
  return '/dashboard/student';
}

export const studentNotificationsRepository = {
  async getNotifications(): Promise<StudentNotification[]> {
    if (isE2EAuthMockEnabled()) return [];
    const supabase = requireSupabase();
    const { data, error } = await supabase
      .from('student_notifications')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw new Error(`Failed to fetch notifications: ${error.message}`);
    return data as StudentNotification[];
  },
  async markAsRead(notificationId: string): Promise<StudentNotification> {
    const supabase = requireSupabase();
    return callRpc(supabase, 'mark_notification_read', { p_notification_id: notificationId }) as Promise<StudentNotification>;
  },
  async markAllAsRead(): Promise<number> {
    const supabase = requireSupabase();
    return callRpc(supabase, 'mark_all_notifications_read', {});
  },
};
