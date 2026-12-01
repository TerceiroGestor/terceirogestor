import type { SelectOption } from "@/web-client/forms/types";
import type { UsageDocumentationSection } from "@/components/UsageDocumentation/usage-documentation.helpers";

export const SALA_AUDIT_FIELD_LABELS = {
  name: "Nome",
  capacity: "Capacidade",
  isActive: "Status",
  createdAt: "Criado em",
  updatedAt: "Atualizado em",
} as const;

export const SALA_STATUS_OPTIONS: SelectOption[] = [
  { value: "active", label: "Ativo" },
  { value: "inactive", label: "Inativo" },
];

export const SALA_USAGE_TEXT = {
  detail: {
    title: "Salas",
    sections: [
      {
        title: "Dados principais",
        items: [
          "Sala é um cadastro de logística: nome e capacidade opcional.",
          "Desative uma Sala (Status = Inativo) para parar de oferecê-la em novos Encontros sem perder o histórico de quem já a usou.",
          "Dois Encontros não podem reservar a mesma Sala no mesmo horário - a gravação é recusada quando há conflito.",
          "Excluir só é possível quando a Sala ainda não foi usada em nenhum Encontro.",
        ],
      },
    ] satisfies UsageDocumentationSection[],
  },
} as const;
