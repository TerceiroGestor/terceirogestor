import { apiRequest } from "@/lib/api";
import type { ApiMatriculaTrilha, EnrollmentStatus } from "./types";

export async function listPersonTrilhas(token: string, id: string) {
  return apiRequest<ApiMatriculaTrilha[]>(`/people/${id}/trilhas`, {}, token);
}

export async function createPersonTrilhaMatricula(
  token: string,
  id: string,
  payload: { eixoId: string },
) {
  return apiRequest<ApiMatriculaTrilha>(
    `/people/${id}/trilhas`,
    { method: "POST", body: JSON.stringify(payload) },
    token,
  );
}

export async function updatePersonTrilhaMatricula(
  token: string,
  id: string,
  matriculaId: string,
  payload: { status: EnrollmentStatus },
) {
  return apiRequest<ApiMatriculaTrilha>(
    `/people/${id}/trilhas/${matriculaId}`,
    { method: "PATCH", body: JSON.stringify(payload) },
    token,
  );
}

export async function removePersonTrilhaMatricula(
  token: string,
  id: string,
  matriculaId: string,
) {
  return apiRequest<{ ok: true }>(
    `/people/${id}/trilhas/${matriculaId}`,
    { method: "DELETE" },
    token,
  );
}
