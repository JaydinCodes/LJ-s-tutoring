import { useSearchParams } from 'react-router-dom';
import { parseDateKey } from '../../lib/utils/format';
import { SchedulingCalendar } from './SchedulingCalendar';

export function AdminSchedulingRoute() {
  const [params] = useSearchParams();
  return <SchedulingCalendar role="admin" initialDate={parseDateKey(params.get('date'))} initialSessionId={params.get('session')} />;
}

export function TutorSchedulingRoute() {
  return <SchedulingCalendar role="tutor" />;
}
