import type { SelectOption } from "@/web-client/forms/types";
import type { UsageDocumentationSection } from "@/components/UsageDocumentation/usage-documentation.helpers";

export const PERCURSO_AUDIT_FIELD_LABELS = {
  eixoId: "Eixo",
  name: "Nome",
  description: "Descrição",
  sensitive: "Conteúdo sensível",
  isActive: "Status",
  createdAt: "Criado em",
  updatedAt: "Atualizado em",
} as const;

export const PERCURSO_STATUS_OPTIONS: SelectOption[] = [
  { value: "active", label: "Ativo" },
  { value: "inactive", label: "Inativo" },
];

export const PERCURSO_USAGE_TEXT = {
  detail: {
    title: "Percursos",
    sections: [
      {
        title: "Dados principais",
        items: [
          "Percurso é a temática/trilha de conteúdo que um Encontro trabalha - pertence a exatamente 1 Eixo.",
          "Marque \"Conteúdo sensível\" quando esse Percurso tratar de tema que exige cuidado extra (ex.: saúde mental, abuso) - a Oficina em si não carrega essa marca, só os Percursos específicos que ela trabalha.",
          "Desative um Percurso (Status = Inativo) para parar de oferecê-lo em novas Oficinas sem perder o histórico de quem já o usa.",
          "Excluir só é possível quando o Percurso ainda não foi vinculado a nenhuma Oficina.",
        ],
      },
    ] satisfies UsageDocumentationSection[],
  },
} as const;
