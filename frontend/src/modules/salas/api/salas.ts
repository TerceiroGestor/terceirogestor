import { apiRequest, buildQuery } from "@/lib/api";
import type {
  ApiSala,
  SalaInput,
  SalaOccupancyResponse,
  SalasListResponse,
} from "./types";

export async function listSalas(
  token: string,
  params?: {
    q?: string;
    isActive?: boolean;
    page?: number;
    limit?: number;
    all?: boolean;
  },
) {
  const query = buildQuery(params);
  return apiRequest<SalasListResponse>(`/salas${query}`, {}, token);
}

export async function getSala(token: string, id: string) {
  return apiRequest<ApiSala>(`/salas/${id}`, {}, token);
}

export async function listSalaOccupancy(
  token: string,
  id: string,
  params?: { from?: string; to?: string },
) {
  const query = buildQuery(params);
  return apiRequest<SalaOccupancyResponse>(`/salas/${id}/occupancy${query}`, {}, token);
}

export async function createSala(token: string, payload: SalaInput) {
  return apiRequest<ApiSala>("/salas", { method: "POST", body: JSON.stringify(payload) }, token);
}

export async function updateSala(token: string, id: string, payload: Partial<SalaInput>) {
  return apiRequest<ApiSala>(`/salas/${id}`, { method: "PATCH", body: JSON.stringify(payload) }, token);
}

export async function deleteSala(token: string, id: string) {
  return apiRequest<{ ok: true }>(`/salas/${id}`, { method: "DELETE" }, token);
}
