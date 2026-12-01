"use client";

import { apiRequest } from "@/lib/api";
import type { ApiOficinaPercurso } from "./types";

/**
 * Fase 6 (plano Oficinas/Percursos): Percursos que a Oficina pode
 * trabalhar (OficinaPercurso) - usado pelo Select de Percurso no form
 * do Encontro, que so pode escolher entre esses.
 */
export async function listOficinaPercursos(
  token: string,
  projectId: string,
  actionId: string,
) {
  return apiRequest<ApiOficinaPercurso[]>(
    `/projects/${projectId}/actions/${actionId}/percursos`,
    {},
    token,
  );
}
