export type EnrollmentStatus = "ACTIVE" | "ENDED";

export type ApiTrilhaRequisitoResult = {
  percursoId: string;
  percursoName: string;
  minAverageScore: number;
  currentAverage: number | null;
  met: boolean;
};

export type ApiTrilhaNivelStatus = {
  nivel: {
    id: string;
    name: string;
    order: number;
    ageMin: number | null;
    ageMax: number | null;
  };
  status: "reached" | "current" | "locked";
  ageOk: boolean;
  requisitos: ApiTrilhaRequisitoResult[];
};

export type ApiConquista = {
  nivelId: string;
  nivelName: string;
  nivelOrder: number;
  grantedAt: string;
};

export type ApiTrilhaProgress = {
  niveis: ApiTrilhaNivelStatus[];
  currentNivel: { id: string; name: string; order: number } | null;
  nextNivel: ApiTrilhaNivelStatus | null;
  conquistas: ApiConquista[];
};

export type ApiMatriculaTrilha = {
  id: string;
  personId: string;
  eixoId: string;
  status: EnrollmentStatus;
  startsAt: string;
  endsAt: string | null;
  createdAt: string;
  updatedAt: string;
  eixo: { id: string; name: string };
  progress: ApiTrilhaProgress;
};
