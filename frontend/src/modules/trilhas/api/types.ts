export type ApiRequisito = {
  id: string;
  nivelId: string;
  percursoId: string;
  minAverageScore: number;
  createdAt: string;
  percurso?: { id: string; name: string } | null;
};

export type RequisitoInput = {
  percursoId: string;
  minAverageScore: number;
};

export type ApiNivel = {
  id: string;
  tenantId: string;
  eixoId: string;
  name: string;
  description: string | null;
  order: number;
  ageMin: number | null;
  ageMax: number | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  eixo?: { id: string; name: string } | null;
  _count?: { requisitos: number };
};

export type NivelInput = {
  eixoId: string;
  name: string;
  description?: string | null;
  order: number;
  ageMin?: number | null;
  ageMax?: number | null;
  isActive?: boolean;
};

export type NiveisListResponse = {
  data: ApiNivel[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
};
