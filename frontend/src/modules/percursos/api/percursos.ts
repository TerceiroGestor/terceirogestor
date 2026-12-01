import { apiRequest, buildQuery } from "@/lib/api";
import type { ApiPercurso, PercursoInput, PercursosListResponse } from "./types";

export async function listPercursos(
  token: string,
  params?: {
    q?: string;
    eixoId?: string;
    isActive?: boolean;
    page?: number;
    limit?: number;
    all?: boolean;
  },
) {
  const query = buildQuery(params);
  return apiRequest<PercursosListResponse>(`/percursos${query}`, {}, token);
}

export async function getPercurso(token: string, id: string) {
  return apiRequest<ApiPercurso>(`/percursos/${id}`, {}, token);
}

export async function createPercurso(token: string, payload: PercursoInput) {
  return apiRequest<ApiPercurso>("/percursos", { method: "POST", body: JSON.stringify(payload) }, token);
}

export async function updatePercurso(token: string, id: string, payload: Partial<PercursoInput>) {
  return apiRequest<ApiPercurso>(`/percursos/${id}`, { method: "PATCH", body: JSON.stringify(payload) }, token);
}

export async function deletePercurso(token: string, id: string) {
  return apiRequest<{ ok: true }>(`/percursos/${id}`, { method: "DELETE" }, token);
}
