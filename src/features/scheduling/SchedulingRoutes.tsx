import { SchedulingCalendar } from './SchedulingCalendar';

export function AdminSchedulingRoute() {
  return <SchedulingCalendar role="admin" />;
}

export function TutorSchedulingRoute() {
  return <SchedulingCalendar role="tutor" />;
}
