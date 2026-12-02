import type { SelectOption } from "@/web-client/forms/types";
import type { UsageDocumentationSection } from "@/components/UsageDocumentation/usage-documentation.helpers";

export const NIVEL_AUDIT_FIELD_LABELS = {
  eixoId: "Eixo",
  name: "Nome",
  description: "Descrição",
  order: "Ordem",
  ageMin: "Idade mínima",
  ageMax: "Idade máxima",
  isActive: "Status",
  createdAt: "Criado em",
  updatedAt: "Atualizado em",
} as const;

export const NIVEL_STATUS_OPTIONS: SelectOption[] = [
  { value: "active", label: "Ativo" },
  { value: "inactive", label: "Inativo" },
];

export const NIVEL_USAGE_TEXT = {
  detail: {
    title: "Trilhas",
    sections: [
      {
        title: "Dados principais",
        items: [
          "Nível é um degrau da Trilha de um Eixo - pertence a exatamente 1 Eixo e tem uma Ordem própria (a progressão é sequencial: só alcança o Nível N depois do N-1).",
          "Faixa etária (opcional) bloqueia o avanço por esse Nível, não a matrícula na Trilha - uma Pessoa pode se matricular mesmo fora da faixa de um Nível futuro.",
          "Use a aba Requisitos para exigir uma nota média mínima (1 a 5) num Percurso do mesmo Eixo - sem Requisito, o Nível é alcançado só pela faixa etária.",
          "Desative um Nível (Status = Inativo) pra tirá-lo da progressão sem apagar o histórico.",
        ],
      },
    ] satisfies UsageDocumentationSection[],
  },
} as const;
