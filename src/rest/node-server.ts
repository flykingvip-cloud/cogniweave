import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { CogniWeaveMemoryResourceAdapter } from "../resource/index.js";
import type {
  DistillRequest,
  FrameTaskRequest,
  ReasonRequest,
  RebuildFromTruthRequest,
  RepairIndexesRequest,
  ResolveEvidenceRequest,
  RestContext,
  RestHeaders,
  RestPrincipal,
  RestResponse,
  WriteBackRequest,
} from "./contracts.js";
import type { CogniWeaveRestService } from "./service.js";

export type CogniWeaveHttpAuthPrincipal = RestPrincipal;

export interface CogniWeaveHttpServerOptions {
  basePath?: string;
  /** Defaults to true for service/cloud environments (fail-closed); false only if explicitly disabled for local dev. */
  requireAuth?: boolean;
  validateToken?: (token: string) => Promise<CogniWeaveHttpAuthPrincipal | null>;
  /** Optional tenant-to-workspace authorization hook for body.scope validation. */
  authorizeTenantScope?: (
    principal: RestPrincipal,
    workspaceId: string,
  ) => Promise<boolean> | boolean;
  /** Optional Memory Resource Adapter to expose /v1/memory-resources/* HTTP routes. */
  resourceAdapter?: CogniWeaveMemoryResourceAdapter;
}

export interface CogniWeaveRequestEnvelope {
  method: string;
  url: string;
  headers: RestHeaders;
  body?: string;
}

const metrics = {
  requestsTotal: 0,
  errorsTotal: 0,
  unauthorizedTotal: 0,
};

function normalizeHeaders(headers: IncomingMessage["headers"]): RestHeaders {
  return Object.fromEntries(
    Object.entries(headers).flatMap(([key, value]) => {
      if (value === undefined) return [];
      if (Array.isArray(value)) return [[key.toLowerCase(), value.join(",")]];
      return [[key.toLowerCase(), value]];
    }),
  );
}

function normalizeBasePath(basePath = "/"): string {
  if (!basePath || basePath === "/") return "";
  return `/${basePath.replace(/^\/+|\/+$/g, "")}`;
}

function parseBody<T>(body: string | undefined): T {
  if (!body || !body.trim()) return {} as T;
  return JSON.parse(body) as T;
}

function responseBody(
  status: number,
  body: unknown,
  headers: Record<string, string> = {},
): RestResponse<unknown> {
  return { status, body, headers };
}

function writeJsonResponse(res: ServerResponse, response: RestResponse<unknown>): void {
  const payload = JSON.stringify(response.body);
  res.statusCode = response.status;
  for (const [key, value] of Object.entries(response.headers)) {
    const lower = key.toLowerCase();
    if (
      lower === "content-length" ||
      lower === "content-type" ||
      lower === "host" ||
      lower === "connection" ||
      lower === "transfer-encoding"
    ) {
      continue;
    }
    res.setHeader(key, value);
  }
  res.setHeader("content-type", "application/json; charset=utf-8");
  res.setHeader("content-length", String(Buffer.byteLength(payload, "utf8")));
  res.end(payload);
}

function stripBasePath(pathname: string, basePath: string): string | null {
  if (!basePath) return pathname;
  if (!pathname.startsWith(basePath)) return null;
  const next = pathname.slice(basePath.length);
  return next.startsWith("/") ? next : `/${next}`;
}

async function routeEnvelope(
  service: CogniWeaveRestService,
  envelope: CogniWeaveRequestEnvelope,
  options?: CogniWeaveHttpServerOptions,
): Promise<RestResponse<unknown>> {
  metrics.requestsTotal += 1;
  const url = new URL(envelope.url, "http://localhost");
  const basePath = normalizeBasePath(options?.basePath);
  const pathname = stripBasePath(url.pathname, basePath);
  if (!pathname) {
    return responseBody(404, { error: "not found" });
  }

  const method = envelope.method.toUpperCase();

  // Only /healthz is unauthenticated. /v1/metrics and all /v1/* routes require auth in service/cloud mode.
  if (method === "GET" && pathname === "/healthz") {
    return responseBody(200, { ok: true, service: "cogniweave" });
  }

  const env = (service as unknown as { engine?: { config?: { environment?: string } } }).engine
    ?.config?.environment;
  const requireAuth = options?.requireAuth ?? env !== "local";

  let principal: RestPrincipal | undefined;
  if (requireAuth) {
    const authHeader = envelope.headers.authorization;
    const token = authHeader?.startsWith("Bearer ")
      ? authHeader.slice("Bearer ".length).trim()
      : "";
    if (!token || !options?.validateToken) {
      metrics.unauthorizedTotal += 1;
      return responseBody(401, { error: "unauthorized" });
    }
    const validated = await options.validateToken(token);
    if (!validated) {
      metrics.unauthorizedTotal += 1;
      return responseBody(401, { error: "invalid_token" });
    }
    principal = validated;
    const headerTenant = envelope.headers["x-cogniweave-tenant-id"];
    if (!headerTenant || headerTenant !== principal.tenantId) {
      metrics.unauthorizedTotal += 1;
      return responseBody(403, { error: "tenant_mismatch_or_missing" });
    }
  }

  const context: RestContext = {
    headers: {
      ...envelope.headers,
      ...(principal
        ? { "x-cogniweave-tenant-id": principal.tenantId, "x-cogniweave-user-id": principal.userId }
        : {}),
    },
    ...(principal ? { principal } : {}),
  };

  if (method === "GET" && pathname === "/v1/metrics") {
    return responseBody(200, {
      ok: true,
      ...metrics,
      timestamp: new Date().toISOString(),
    });
  }

  // CW-08-01: Mandatory unified resource/workspace authorization.
  // Never allows missing workspaceId, never compares workspaceId === tenantId, and never lets tenant_admin bypass.
  const authorizeRequestResource = async (
    workspaceId?: string,
  ): Promise<RestResponse<unknown> | null> => {
    if (!requireAuth) return null;
    if (!principal) {
      return responseBody(401, { error: "unauthorized" });
    }
    const targetWs = (workspaceId ?? envelope.headers["x-cogniweave-workspace-id"] ?? "").trim();
    if (!targetWs) {
      metrics.unauthorizedTotal += 1;
      return responseBody(403, { error: "missing_workspace_scope" });
    }
    if (options?.authorizeTenantScope) {
      const ok = await options.authorizeTenantScope(principal, targetWs);
      if (!ok) {
        metrics.unauthorizedTotal += 1;
        return responseBody(403, { error: "scope_tenant_forbidden" });
      }
      return null;
    }
    if (
      principal.allowedWorkspaceIds?.includes(targetWs) ||
      principal.allowedWorkspaceIds?.includes("*")
    ) {
      return null;
    }
    metrics.unauthorizedTotal += 1;
    return responseBody(403, { error: "scope_tenant_forbidden" });
  };

  const resolveScopeWorkspaceForResource = async (
    kind: "atom" | "package" | "session" | "journal",
    id: string,
  ): Promise<{ found: boolean; workspaceId?: string }> => {
    try {
      if (kind === "atom") {
        const t = await service.trace(id);
        return { found: true, workspaceId: t.atom.scope.workspaceId };
      }
      if (kind === "package") {
        const p = await service.tracePackage(id);
        return { found: true, workspaceId: p.taskFrame?.scope.workspaceId };
      }
      if (kind === "session") {
        const s = await service.traceReasoningSession(id);
        return { found: true, workspaceId: s.taskFrame?.scope.workspaceId };
      }
      const j = await service.getWriteJournal(id);
      return {
        found: true,
        workspaceId: j.objectIds ? envelope.headers["x-cogniweave-workspace-id"] : undefined,
      };
    } catch {
      return { found: false };
    }
  };

  if (method === "POST" && pathname === "/v1/tasks/frame") {
    const body = parseBody<FrameTaskRequest>(envelope.body);
    const denied = await authorizeRequestResource(body.scope?.workspaceId);
    if (denied) return denied;
    return service.handleFrameTask(body, context);
  }
  if (method === "POST" && pathname === "/v1/reason") {
    const body = parseBody<ReasonRequest>(envelope.body);
    const denied = await authorizeRequestResource(body.taskFrame?.scope?.workspaceId);
    if (denied) return denied;
    return service.handleReason(body, context);
  }
  if (method === "POST" && pathname === "/v1/reason/debug") {
    const body = parseBody<ReasonRequest>(envelope.body);
    const denied = await authorizeRequestResource(body.taskFrame?.scope?.workspaceId);
    if (denied) return denied;
    return service.handleReasonDebug(body, context);
  }
  if (method === "POST" && pathname === "/v1/ingest") {
    const body = parseBody<DistillRequest>(envelope.body);
    const denied = await authorizeRequestResource(body.scope?.workspaceId);
    if (denied) return denied;
    return service.handleIngest(body, context);
  }
  if (method === "POST" && pathname === "/v1/distill") {
    const body = parseBody<DistillRequest>(envelope.body);
    const denied = await authorizeRequestResource(body.scope?.workspaceId);
    if (denied) return denied;
    return service.handleDistill(body, context);
  }
  if (method === "POST" && pathname === "/v1/write-back") {
    const body = parseBody<WriteBackRequest>(envelope.body);
    const denied = await authorizeRequestResource(body.scope?.workspaceId);
    if (denied) return denied;
    return service.handleWriteBack(body, context);
  }

  // CW-06 Memory Resource HTTP routes
  if (options?.resourceAdapter) {
    if (method === "GET" && pathname === "/v1/memory-resources") {
      const denied = await authorizeRequestResource(envelope.headers["x-cogniweave-workspace-id"]);
      if (denied) return denied;
      return responseBody(200, await options.resourceAdapter.listResources(principal?.tenantId));
    }
    const resMatch = pathname.match(/^\/v1\/memory-resources\/([^/]+)$/);
    if (method === "GET" && resMatch) {
      const desc = await options.resourceAdapter.describeResource(resMatch[1]);
      if (!desc || (principal && desc.tenantId !== principal.tenantId)) {
        return responseBody(404, { error: "resource_not_found" });
      }
      const denied = await authorizeRequestResource(desc.scope.workspaceId);
      if (denied) return denied;
      return responseBody(200, desc);
    }
    const revokeMatch = pathname.match(/^\/v1\/memory-resources\/([^/]+)\/revoke$/);
    if (method === "POST" && revokeMatch) {
      const desc = await options.resourceAdapter.describeResource(revokeMatch[1]);
      if (!desc || (principal && desc.tenantId !== principal.tenantId)) {
        return responseBody(404, { error: "resource_not_found" });
      }
      const denied = await authorizeRequestResource(desc.scope.workspaceId);
      if (denied) return denied;
      if (!principal) {
        return responseBody(401, { error: "unauthorized" });
      }
      if (!options.resourceAdapter.authorizeResourceManagement(desc, principal)) {
        metrics.unauthorizedTotal += 1;
        return responseBody(403, { error: "resource_management_forbidden" });
      }
      return responseBody(
        200,
        await options.resourceAdapter.revokeAccess(revokeMatch[1], principal),
      );
    }
  }

  const traceAtomMatch = pathname.match(/^\/v1\/atoms\/([^/]+)\/trace$/);
  if (method === "GET" && traceAtomMatch) {
    if (requireAuth) {
      const resolved = await resolveScopeWorkspaceForResource("atom", traceAtomMatch[1]);
      if (!resolved.found) return responseBody(404, { error: "not_found" });
      const denied = await authorizeRequestResource(resolved.workspaceId);
      if (denied) return denied;
    }
    return service.handleTraceAtom(traceAtomMatch[1], context);
  }

  const evidenceRefsMatch = pathname.match(/^\/v1\/atoms\/([^/]+)\/evidence-refs$/);
  if (method === "GET" && evidenceRefsMatch) {
    if (requireAuth) {
      const resolved = await resolveScopeWorkspaceForResource("atom", evidenceRefsMatch[1]);
      if (!resolved.found) return responseBody(404, { error: "not_found" });
      const denied = await authorizeRequestResource(resolved.workspaceId);
      if (denied) return denied;
    }
    return service.handleGetEvidenceRefs(evidenceRefsMatch[1], context);
  }

  const packageTraceMatch = pathname.match(/^\/v1\/packages\/([^/]+)\/trace$/);
  if (method === "GET" && packageTraceMatch) {
    if (requireAuth) {
      const resolved = await resolveScopeWorkspaceForResource("package", packageTraceMatch[1]);
      if (!resolved.found) return responseBody(404, { error: "not_found" });
      const denied = await authorizeRequestResource(resolved.workspaceId);
      if (denied) return denied;
    }
    return service.handleTracePackage(packageTraceMatch[1], context);
  }

  const reasoningSessionTraceMatch = pathname.match(/^\/v1\/reasoning-sessions\/([^/]+)\/trace$/);
  if (method === "GET" && reasoningSessionTraceMatch) {
    if (requireAuth) {
      const resolved = await resolveScopeWorkspaceForResource(
        "session",
        reasoningSessionTraceMatch[1],
      );
      if (!resolved.found) return responseBody(404, { error: "not_found" });
      const denied = await authorizeRequestResource(resolved.workspaceId);
      if (denied) return denied;
    }
    return service.handleTraceReasoningSession(reasoningSessionTraceMatch[1], context);
  }

  if (method === "POST" && pathname === "/v1/evidence/resolve") {
    const body = parseBody<ResolveEvidenceRequest>(envelope.body);
    const denied = await authorizeRequestResource(body.scope?.workspaceId);
    if (denied) return denied;
    return service.handleResolveEvidence(body, context);
  }
  if (method === "POST" && pathname === "/v1/repair/indexes") {
    const body = parseBody<RepairIndexesRequest>(envelope.body);
    const denied = await authorizeRequestResource(body.scope?.workspaceId);
    if (denied) return denied;
    return service.handleRepairIndexes(body, context);
  }
  if (method === "POST" && pathname === "/v1/rebuild/from-truth") {
    const body = parseBody<RebuildFromTruthRequest>(envelope.body);
    const denied = await authorizeRequestResource(
      body.objectType === "atom"
        ? (await resolveScopeWorkspaceForResource("atom", body.objectId)).workspaceId
        : undefined,
    );
    if (denied) return denied;
    return service.handleRebuildFromTruth(body, context);
  }

  const journalMatch = pathname.match(/^\/v1\/journals\/([^/]+)$/);
  if (method === "GET" && journalMatch) {
    if (requireAuth) {
      const resolved = await resolveScopeWorkspaceForResource("journal", journalMatch[1]);
      if (!resolved.found) return responseBody(404, { error: "not_found" });
      const denied = await authorizeRequestResource(resolved.workspaceId);
      if (denied) return denied;
    }
    return service.handleGetWriteJournal(journalMatch[1], context);
  }

  return responseBody(404, { error: "not found" });
}

async function readBody(req: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks).toString("utf8");
}

export async function handleCogniWeaveHttpRequest(
  service: CogniWeaveRestService,
  req: IncomingMessage,
  res: ServerResponse,
  options?: CogniWeaveHttpServerOptions,
): Promise<void> {
  try {
    const envelope: CogniWeaveRequestEnvelope = {
      method: req.method ?? "GET",
      url: req.url ?? "/",
      headers: normalizeHeaders(req.headers),
      body: await readBody(req),
    };
    const response = await routeEnvelope(service, envelope, options);
    writeJsonResponse(res, response);
  } catch (error) {
    metrics.errorsTotal += 1;
    writeJsonResponse(res, {
      status: 500,
      headers: {},
      body: {
        error: error instanceof Error ? error.message : String(error),
      },
    });
  }
}

export function createCogniWeaveHttpServer(
  service: CogniWeaveRestService,
  options?: CogniWeaveHttpServerOptions,
): Server {
  return createServer((req, res) => {
    void handleCogniWeaveHttpRequest(service, req, res, options);
  });
}

export { routeEnvelope as routeCogniWeaveHttpRequest };
