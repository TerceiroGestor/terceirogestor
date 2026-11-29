import type { SelectOption } from "@/web-client/forms/types";
import type { UsageDocumentationSection } from "@/components/UsageDocumentation/usage-documentation.helpers";

export const PENDENCIA_TIPO_LABELS: Record<string, string> = {
  PARTICIPANTE_FAIXA_VENCIDA: "Faixa etária vencida",
  OCORRENCIA_REQUER_ATENCAO_SOCIAL: "Requer atenção social",
};

export const PENDENCIA_STATUS_LABELS: Record<string, string> = {
  ABERTA: "Aberta",
  EM_ANDAMENTO: "Em andamento",
  RESOLVIDA: "Resolvida",
};

export const PENDENCIA_STATUS_OPTIONS: SelectOption[] = [
  { value: "ABERTA", label: "Aberta" },
  { value: "EM_ANDAMENTO", label: "Em andamento" },
  { value: "RESOLVIDA", label: "Resolvida" },
];

export const PENDENCIA_ENTITY_LABELS: Record<string, string> = {
  PeopleGroupParticipation: "Participação em Grupo",
  Occurrence: "Ocorrência",
  Case: "Caso",
};

export const PENDENCIA_USAGE_TEXT = {
  detail: {
    title: "Pendências",
    sections: [
      {
        title: "Dados principais",
        items: [
          "Pendência é gerada automaticamente por um gatilho do sistema (faixa etária vencida, ocorrência/caso marcado para atenção social) - o título e a descrição não são editáveis.",
          "Atribua a um responsável e registre o desfecho (obrigatório para marcar como Resolvida).",
        ],
      },
    ] satisfies UsageDocumentationSection[],
  },
} as const;
