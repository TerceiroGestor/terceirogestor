/**
 * Fase 14 do plano de Oficinas/Percursos (Trilha): nucleo puro do
 * calculo de progresso, sem Prisma - o chamador (TrilhasService) ja
 * buscou os Niveis (so os `isActive:true`, em ordem), a idade da
 * pessoa e a media de nota por Percurso, e so entrega os dados prontos
 * aqui. Progressao e sequencial (decisao 2026-12-02): varre em ordem e
 * para no primeiro Nivel nao alcancado - todos os seguintes ficam
 * "locked", mesmo que isoladamente a pessoa os cumprisse.
 */

export type RequisitoInput = {
  percursoId: string;
  percursoName: string;
  minAverageScore: number;
};

export type NivelInput = {
  id: string;
  name: string;
  order: number;
  ageMin: number | null;
  ageMax: number | null;
  requisitos: RequisitoInput[];
};

export type RequisitoResult = RequisitoInput & {
  currentAverage: number | null;
  met: boolean;
};

export type NivelProgressStatus = {
  nivel: NivelInput;
  status: 'reached' | 'current' | 'locked';
  ageOk: boolean;
  requisitos: RequisitoResult[];
};

export type TrilhaProgress = {
  niveis: NivelProgressStatus[];
  currentNivel: NivelInput | null;
  nextNivel: NivelProgressStatus | null;
};

function resolveAgeOk(
  ageMin: number | null,
  ageMax: number | null,
  personAge: number | null,
): boolean {
  if (ageMin === null && ageMax === null) return true;
  if (personAge === null) return true;
  if (ageMin !== null && personAge < ageMin) return false;
  if (ageMax !== null && personAge > ageMax) return false;
  return true;
}

export function computeNivelProgress(params: {
  niveis: NivelInput[];
  personAge: number | null;
  averagesByPercursoId: Map<string, number | null>;
}): TrilhaProgress {
  const { niveis, personAge, averagesByPercursoId } = params;

  const statuses: NivelProgressStatus[] = [];
  let blocked = false;
  let currentNivel: NivelInput | null = null;
  let nextNivel: NivelProgressStatus | null = null;

  for (const nivel of niveis) {
    if (blocked) {
      statuses.push({ nivel, status: 'locked', ageOk: true, requisitos: [] });
      continue;
    }

    const ageOk = resolveAgeOk(nivel.ageMin, nivel.ageMax, personAge);
    const requisitos: RequisitoResult[] = nivel.requisitos.map((requisito) => {
      const currentAverage =
        averagesByPercursoId.get(requisito.percursoId) ?? null;
      const met =
        currentAverage !== null && currentAverage >= requisito.minAverageScore;
      return { ...requisito, currentAverage, met };
    });
    const requisitosMet = requisitos.every((requisito) => requisito.met);

    if (ageOk && requisitosMet) {
      statuses.push({ nivel, status: 'reached', ageOk, requisitos });
      currentNivel = nivel;
    } else {
      const status: NivelProgressStatus = {
        nivel,
        status: 'current',
        ageOk,
        requisitos,
      };
      statuses.push(status);
      nextNivel = status;
      blocked = true;
    }
  }

  return { niveis: statuses, currentNivel, nextNivel };
}
