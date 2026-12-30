import { useCallback } from 'react';
import { useMutation, useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { useAuth } from '../auth/AuthProvider';
import {
  recoverPendingAssignmentSubmission,
  submitAssignment,
  type SubmitAssignmentInput,
} from '../assignments/assignmentMutations';
import { loadCareersOverview } from './studentCareersRepository';
import { loadStudentAssignedTutors, loadStudentDashboard } from './studentDashboardRepository';
import { loadStudentResultsAnalytics } from './studentResultsRepository';

export const studentQueryKeys = {
  all: ['student'] as const,
  dashboard: (studentScope: string) => [...studentQueryKeys.all, studentScope, 'dashboard'] as const,
  results: (studentScope: string) => [...studentQueryKeys.all, studentScope, 'results'] as const,
  careers: (studentScope: string) => [...studentQueryKeys.all, studentScope, 'careers'] as const,
};

export function useStudentScope() {
  const auth = useAuth();
  return auth.profile?.id || auth.session?.user.id || 'anonymous';
}

const DEFAULT_STUDENT_STALE_TIME_MS = 60_000;

function useCachedStudentQuery<T>(
  queryKey: QueryKey,
  queryFn: (context: { signal: AbortSignal }) => Promise<T>,
  staleTime = DEFAULT_STUDENT_STALE_TIME_MS,
  refreshAssignments = false,
) {
  const query = useQuery({
    queryKey,
    queryFn,
    staleTime,
    refetchOnWindowFocus: refreshAssignments ? 'always' : false,
    refetchOnReconnect: refreshAssignments,
    refetchInterval: refreshAssignments ? 30_000 : false,
  });
  const { refetch } = query;
  const reload = useCallback(async () => {
    await refetch();
  }, [refetch]);

  return {
    data: query.data ?? null,
    loading: query.isPending,
    error: query.error instanceof Error ? query.error.message : query.error ? 'Unexpected error' : null,
    refetching: query.isRefetching,
    reload,
  };
}

export function useStudentDashboardQuery(refreshAssignments = false) {
  const studentScope = useStudentScope();
  return useCachedStudentQuery(
    studentQueryKeys.dashboard(studentScope),
    ({ signal }) => loadStudentDashboard(signal),
    DEFAULT_STUDENT_STALE_TIME_MS,
    refreshAssignments,
  );
}

export function useStudentAssignedTutorsQuery() {
  const studentScope = useStudentScope();
  return useQuery({
    queryKey: [...studentQueryKeys.all, studentScope, 'assigned-tutors'],
    queryFn: loadStudentAssignedTutors,
    staleTime: 10_000,
    refetchInterval: 20_000,
    refetchOnMount: 'always',
    refetchOnWindowFocus: 'always',
  });
}

export function useStudentResultsQuery() {
  const studentScope = useStudentScope();
  return useCachedStudentQuery(studentQueryKeys.results(studentScope), loadStudentResultsAnalytics);
}

export function useStudentCareersQuery() {
  const studentScope = useStudentScope();
  return useCachedStudentQuery(studentQueryKeys.careers(studentScope), loadCareersOverview, 5 * 60_000);
}

export function useSubmitStudentAssignmentMutation() {
  const queryClient = useQueryClient();
  const studentScope = useStudentScope();

  return useMutation({
    mutationFn: (input: SubmitAssignmentInput) => submitAssignment(input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: studentQueryKeys.dashboard(studentScope),
        exact: true,
      });
    },
  });
}

export function useRecoverPendingStudentAssignmentMutation() {
  const queryClient = useQueryClient();
  const studentScope = useStudentScope();

  return useMutation({
    mutationFn: (assignmentId: string) => recoverPendingAssignmentSubmission(assignmentId),
    onSuccess: async (result) => {
      if (result.status === 'confirmed') {
        await queryClient.invalidateQueries({
          queryKey: studentQueryKeys.dashboard(studentScope),
          exact: true,
        });
      }
    },
  });
}
