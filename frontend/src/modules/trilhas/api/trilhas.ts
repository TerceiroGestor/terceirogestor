import { apiRequest, buildQuery } from "@/lib/api";
import type {
  ApiNivel,
  ApiRequisito,
  NiveisListResponse,
  NivelInput,
  RequisitoInput,
} from "./types";

export async function listNiveis(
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
  return apiRequest<NiveisListResponse>(`/trilhas${query}`, {}, token);
}

export async function getNivel(token: string, id: string) {
  return apiRequest<ApiNivel>(`/trilhas/${id}`, {}, token);
}

export async function createNivel(token: string, payload: NivelInput) {
  return apiRequest<ApiNivel>("/trilhas", { method: "POST", body: JSON.stringify(payload) }, token);
}

export async function updateNivel(token: string, id: string, payload: Partial<NivelInput>) {
  return apiRequest<ApiNivel>(`/trilhas/${id}`, { method: "PATCH", body: JSON.stringify(payload) }, token);
}

export async function deleteNivel(token: string, id: string) {
  return apiRequest<{ ok: true }>(`/trilhas/${id}`, { method: "DELETE" }, token);
}

export async function listRequisitos(token: string, nivelId: string) {
  return apiRequest<ApiRequisito[]>(`/trilhas/${nivelId}/requisitos`, {}, token);
}

export async function createRequisito(token: string, nivelId: string, payload: RequisitoInput) {
  return apiRequest<ApiRequisito>(
    `/trilhas/${nivelId}/requisitos`,
    { method: "POST", body: JSON.stringify(payload) },
    token,
  );
}

export async function removeRequisito(token: string, nivelId: string, requisitoId: string) {
  return apiRequest<{ ok: true }>(
    `/trilhas/${nivelId}/requisitos/${requisitoId}`,
    { method: "DELETE" },
    token,
  );
}
