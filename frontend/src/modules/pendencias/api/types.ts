/**
 * Fase 16 (plano Oficinas/Percursos): primeiro mecanismo de fila/
 * notificacao interna do sistema.
 */
export type PendenciaTipo =
  | "PARTICIPANTE_FAIXA_VENCIDA"
  | "OCORRENCIA_REQUER_ATENCAO_SOCIAL";

export type PendenciaStatus = "ABERTA" | "EM_ANDAMENTO" | "RESOLVIDA";

export type ApiPendencia = {
  id: string;
  tenantId: string;
  tipo: PendenciaTipo;
  status: PendenciaStatus;
  entity: string;
  entityId: string | null;
  title: string;
  description: string | null;
  assignedToUserId: string | null;
  assignedToUser: { id: string; name: string | null; email: string } | null;
  resolutionNotes: string | null;
  resolvedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ApiAssignableUser = {
  id: string;
  name: string | null;
  email: string;
};

export type UpdatePendenciaInput = {
  status?: PendenciaStatus;
  assignedToUserId?: string | null;
  resolutionNotes?: string | null;
};

export type PendenciasListResponse = {
  data: ApiPendencia[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
};

export type ScanAgeViolationsResponse = {
  participationsScanned: number;
  violationsFound: number;
  newlyCreated: number;
};
