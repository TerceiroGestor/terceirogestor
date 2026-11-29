import type { SelectOption } from "@/web-client/forms/types";
import type { UsageDocumentationSection } from "@/components/UsageDocumentation/usage-documentation.helpers";

export const EIXO_AUDIT_FIELD_LABELS = {
  name: "Nome",
  description: "Descrição",
  isActive: "Status",
  createdAt: "Criado em",
  updatedAt: "Atualizado em",
} as const;

export const EIXO_STATUS_OPTIONS: SelectOption[] = [
  { value: "active", label: "Ativo" },
  { value: "inactive", label: "Inativo" },
];

export const EIXO_USAGE_TEXT = {
  detail: {
    title: "Eixos",
    sections: [
      {
        title: "Dados principais",
        items: [
          "Eixo é um catálogo simples: nome e descrição opcional.",
          "Desative um Eixo (Status = Inativo) para parar de oferecê-lo em novos cadastros sem perder o histórico de quem já o usa.",
          "Excluir só é possível quando o Eixo ainda não foi usado em nenhum Percurso.",
        ],
      },
    ] satisfies UsageDocumentationSection[],
  },
} as const;
