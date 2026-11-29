import { apiRequest, buildQuery } from "@/lib/api";
import type { ApiEixo, EixoInput, EixosListResponse } from "./types";

export async function listEixos(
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
  return apiRequest<EixosListResponse>(`/eixos${query}`, {}, token);
}

export async function getEixo(token: string, id: string) {
  return apiRequest<ApiEixo>(`/eixos/${id}`, {}, token);
}

export async function createEixo(token: string, payload: EixoInput) {
  return apiRequest<ApiEixo>("/eixos", { method: "POST", body: JSON.stringify(payload) }, token);
}

export async function updateEixo(token: string, id: string, payload: Partial<EixoInput>) {
  return apiRequest<ApiEixo>(`/eixos/${id}`, { method: "PATCH", body: JSON.stringify(payload) }, token);
}

export async function deleteEixo(token: string, id: string) {
  return apiRequest<{ ok: true }>(`/eixos/${id}`, { method: "DELETE" }, token);
}
