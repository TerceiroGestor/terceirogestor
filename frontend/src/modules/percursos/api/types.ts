export type ApiPercurso = {
  id: string;
  tenantId: string;
  eixoId: string;
  name: string;
  description: string | null;
  sensitive: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  eixo?: { id: string; name: string } | null;
};

export type PercursoInput = {
  eixoId: string;
  name: string;
  description?: string | null;
  sensitive?: boolean;
  isActive?: boolean;
};

export type PercursosListResponse = {
  data: ApiPercurso[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
};
