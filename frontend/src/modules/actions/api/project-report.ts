"use client";

import { apiRequest, buildQuery } from "@/lib/api";
import type {
  ApiProjectProgress,
  ProjectAttendanceSummaryResponse,
  ProjectOccurrencesReportResponse,
  ProjectPercursoProgressResponse,
} from "./types";

/**
 * Fase 17 (plano Oficinas/Percursos, Acompanhamento): os 4 relatorios
 * de Projeto - J7-01 (andamento), J7-02 (frequencia por pessoa/Oficina),
 * J7-03+J7-05 (Encontros por facilitador/periodo e extraordinarios,
 * mesma lista) e J7-04 (avanco por Percurso). Todos so leitura.
 */

export async function getProjectProgress(token: string, projectId: string) {
  return apiRequest<ApiProjectProgress>(`/projects/${projectId}/progress`, {}, token);
}

export async function listProjectAttendanceSummary(
  token: string,
  projectId: string,
  params?: { q?: string; from?: string; to?: string; actionId?: string; page?: number; limit?: number },
) {
  const query = buildQuery(params);
  return apiRequest<ProjectAttendanceSummaryResponse>(
    `/projects/${projectId}/attendance-summary${query}`,
    {},
    token,
  );
}

export async function listProjectOccurrencesReport(
  token: string,
  projectId: string,
  params?: {
    from?: string;
    to?: string;
    actionId?: string;
    facilitadorPersonId?: string;
    isExtraordinary?: boolean;
    page?: number;
    limit?: number;
  },
) {
  const query = buildQuery(params);
  return apiRequest<ProjectOccurrencesReportResponse>(
    `/projects/${projectId}/occurrences-report${query}`,
    {},
    token,
  );
}

export async function listProjectPercursoProgress(
  token: string,
  projectId: string,
  params?: { from?: string; to?: string },
) {
  const query = buildQuery(params);
  return apiRequest<ProjectPercursoProgressResponse>(
    `/projects/${projectId}/percurso-progress${query}`,
    {},
    token,
  );
}
