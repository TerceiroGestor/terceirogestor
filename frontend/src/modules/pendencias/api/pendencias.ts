import { apiRequest, buildQuery } from "@/lib/api";
import type {
  ApiAssignableUser,
  ApiPendencia,
  PendenciaStatus,
  PendenciaTipo,
  PendenciasListResponse,
  ScanAgeViolationsResponse,
  UpdatePendenciaInput,
} from "./types";

export async function listPendencias(
  token: string,
  params?: {
    q?: string;
    status?: PendenciaStatus;
    tipo?: PendenciaTipo;
    assignedToUserId?: string;
    page?: number;
    limit?: number;
    all?: boolean;
  },
) {
  const query = buildQuery(params);
  return apiRequest<PendenciasListResponse>(`/pendencias${query}`, {}, token);
}

export async function getPendencia(token: string, id: string) {
  return apiRequest<ApiPendencia>(`/pendencias/${id}`, {}, token);
}

export async function updatePendencia(
  token: string,
  id: string,
  payload: UpdatePendenciaInput,
) {
  return apiRequest<ApiPendencia>(
    `/pendencias/${id}`,
    { method: "PATCH", body: JSON.stringify(payload) },
    token,
  );
}

export async function deletePendencia(token: string, id: string) {
  return apiRequest<{ ok: true }>(`/pendencias/${id}`, { method: "DELETE" }, token);
}

export async function scanAgeViolations(token: string) {
  return apiRequest<ScanAgeViolationsResponse>(
    "/pendencias/scan/age-violations",
    { method: "POST" },
    token,
  );
}

export async function listAssignableUsers(token: string) {
  return apiRequest<ApiAssignableUser[]>("/pendencias/assignable-users", {}, token);
}
