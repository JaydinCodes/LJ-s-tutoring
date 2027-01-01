type JobCounts = { scheduled?: number; dispatched: number; failed: number; unknown?: number };
type SetJobCounts = (counts: JobCounts) => void;
type Handler = (request: Request, setJobCounts: SetJobCounts) => Response | Promise<Response>;

export function withOperationTelemetry(operation: string, deployment: string | undefined, handler: Handler) {
  const deploymentId = /^[a-z\d_-]{1,128}$/i.test(deployment ?? '') ? deployment : null;

  return async (request: Request): Promise<Response> => {
    if (request.method !== 'POST') return handler(request, () => {});

    const started = performance.now();
    const operationId = crypto.randomUUID();
    const suppliedRequestId = request.headers.get('sb-request-id');
    const requestId = /^[a-f\d-]{16,40}$/i.test(suppliedRequestId ?? '') ? suppliedRequestId : null;
    let counts: JobCounts | undefined;
    let status = 500;
    let threw = true;

    try {
      const response = await handler(request, (value) => { counts = value; });
      status = response.status;
      threw = false;
      return response;
    } finally {
      const category = threw ? 'unhandled_exception'
        : status === 401 || status === 403 ? 'access_denied'
        : status === 429 ? 'rate_limited'
        : status >= 500 ? 'service_failure'
        : status >= 400 ? 'request_rejected'
        : counts?.unknown ? 'job_outcomes_unknown'
        : counts?.failed ? 'job_failures' : 'completed';
      // Ingress failures before the handler are available in the gateway logs.
      console.log(JSON.stringify({
        event: 'edge_operation',
        operation,
        operation_id: operationId,
        request_id: requestId,
        deployment_id: deploymentId,
        duration_ms: Math.round(performance.now() - started),
        http_status: status,
        category,
        scheduled: counts?.scheduled,
        dispatched: counts?.dispatched,
        failed: counts?.failed,
        unknown: counts?.unknown,
      }));
    }
  };
}
