"use client";

export const ACTIONS_LIST_TEXT = {
  breadcrumbTitle: "Oficinas",
  pageTitle: "Oficinas",
  pageSubtitle: "Planejamento e registro das oficinas do educador.",
  noAccessTitle: "Oficinas",
  noAccessSubtitle: "Você não tem permissão para visualizar oficinas.",
  requestAccessHint: "Solicite acesso ao administrador do sistema.",
  loadProjectsErrorTitle: "Falha ao carregar projetos",
  loadActionsFallbackError: "Falha ao carregar oficinas.",
  newActionButton: "Nova oficina",
  filters: {
    projectLabel: "Projeto",
    projectPlaceholder: "Selecione um projeto",
    scopeLabel: "Escopo",
    scopeProject: "Projeto",
    scopeGroup: "Grupos",
    scopeCycle: "Grupos",
    scopeFilterLabel: "Filtro",
    groupPlaceholder: "Todos os Grupos",
    cyclePlaceholder: "Todos os Grupos",
    onlyMineTitle: "Somente minhas",
    onlyMineHint: "(desative para ver todas)",
    noneValueDash: "—",
  },
  table: {
    searchPlaceholder: "Pesquisar oficinas",
    summaryTotal: "Total",
    summaryFiltered: "Filtrados",
    colTitle: "Oficinas",
    colStatus: "Status",
    colPlanned: "Planejamento",
    colExecuted: "Execução",
    rowEdit: "Editar",
    unknownTypeDash: "—",
  },
  usage: {
    title: "Oficinas",
    sections: [
      {
        title: "Fluxo rápido",
        items: [
          "Selecione um projeto.",
          "Opcionalmente filtre por Grupos ou Segmento.",
          "Clique em “Nova oficina” para planejar uma oficina.",
          "Clique em uma linha para abrir a oficina e registrar execução, presença e conclusão.",
        ],
      },
      {
        title: "Permissões",
        items: [
          "Educadores veem por padrão apenas oficinas criadas por eles.",
          "Perfis com permissão de gestão podem desativar “Somente minhas” para ver todas.",
        ],
      },
    ],
  },
} as const;
