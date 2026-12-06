# Terceiro Gestor — Plano de Revisão das Ferramentas de UI (ListView, painel de busca, diálogos, telas de administração)

> **Substituído em 2026-12-04, mesmo dia** por
> `docs/terceiro-gestor-plano-revisao-ui-tela-por-tela.md` — o usuário
> pediu o mesmo escopo reorganizado em tarefas pequenas, tela por tela,
> mais duas frentes novas (redesenho do filtro personalizado, revisão
> do `GraphView`). As 5 fases abaixo foram absorvidas lá como Blocos
> A/C/E/F(parcial)/G. Mantido aqui só como registro histórico da
> pesquisa original — não usar como plano ativo.

Pedido do usuário em 2026-12-04: a paginação do `ListView` devia aparecer
dentro do painel de busca fixo (`PainelSearch`/`ControlPanelShell`), não
solta embaixo da tabela — "assim é possível já saber o que vai existir
na tela... e como o painel já fica fixo se torna um lugar bem
estratégico". Junto, revisar outras ferramentas que crescem há semanas
sem revisão centralizada: o menu de Filtros/Agrupamentos, os diálogos
de "adicionar vínculo" em relation, e as telas de administração
(Tenant, Perfil, Permissões). Pedido explícito: nenhuma pergunta — este
documento já toma as decisões de design que normalmente eu perguntaria,
registradas inline, revisitáveis se o usuário quiser outra coisa.

**Isto é um plano, nada foi implementado ainda.** Toda pesquisa abaixo
foi feita por 3 agentes de exploração (código real, arquivo:linha) antes
de desenhar qualquer fase — não é especulação.

## Índice de implementação

| | Fase | Esforço | Risco | Depende de |
| --- | --- | --- | --- | --- |
| `[ ]` | 1 — Menu de Filtros/Agrupamentos: corrigir bugs já achados | baixo | baixo | nada |
| `[ ]` | 2 — Hook de paginação compartilhado | baixo | baixo | nada |
| `[ ]` | 3 — Paginação no painel de busca (`PainelSearch`) | médio | médio (35 arquivos) | Fase 2 |
| `[ ]` | 4 — Consolidar diálogos de picker de vínculo | médio-alto | médio (11 arquivos) | Fase 2 |
| `[ ]` | 5 — Telas de administração (sideSlot, Perfil, matriz de permissão) | médio | baixo-médio | nada (independente) |

Ordem pensada do mais barato/seguro pro mais caro, mesmo princípio já
usado no plano de padronização de módulos (2026-11-21). Cada fase é
testável e entregável isoladamente — não precisa fechar uma pra
começar a próxima, exceto 3/4 que dependem da 2.

---

## Fase 1 — Menu de Filtros/Agrupamentos: corrigir bugs já achados

**Onde:** `frontend/src/web-client/control-panel/SearchPanelMenu.tsx`
(689 linhas — 1 `DropdownMenu` com 3 seções: Filtros/Agrupar/Favoritos,
mais 2 `Dialog` internos: "Salvar favorito" e "Filtro personalizado")
e `AdvancedFilterBuilder.tsx` (renderizado dentro do segundo dialog).

**Achados (pesquisa de código, não suposição):**

1. **Violação de regra já documentada no próprio código.**
   `DetailFormSection.tsx:12-16` tem um comentário explícito: *"Nunca
   reescrever essa string em outro arquivo - importar daqui"*, sobre a
   constante `DETAIL_LINE_INPUT_CLASS_NAME`. `SearchPanelMenu.tsx` obedece
   (importa e usa no `QuickDateRangeFilter`, linhas 27/76/85).
   `AdvancedFilterBuilder.tsx:280-285` **não obedece** — reescreve a
   mesma string à mão, com valores levemente diferentes (`h-8`/`text-xs`
   em vez de `h-10`/`text-sm`, sem `focus-visible:border-primary`).
   Resultado: dentro do **mesmo menu**, o filtro rápido de data e o
   filtro avançado por campo têm aparência de input sutilmente
   diferente. Correção: importar a constante em `AdvancedFilterBuilder.tsx`
   e apagar a reescrita.
2. **~38 linhas duplicadas entre as variantes "wide" e "compact".**
   `SearchPanelMenu.tsx:498-535` (compact) e `:551-588` (wide) repetem
   os mesmos 3 botões (Limpar filtros/Resetar análise/Limpar tudo) quase
   linha a linha, só o wrapper de grid muda. Extrair um componente
   `FilterMenuFooterActions` (props: `onClearFilters`, `onResetAnalysis`,
   `onClearAll`, booleans de visibilidade) usado pelas duas variantes.
3. **Lógica de "entre" (between) duplicada com responsabilidades
   diferentes.** `SearchPanelMenu.tsx` tem `getBetweenValue()` (linha 33)
   própria só pro `QuickDateRangeFilter`; `AdvancedFilterBuilder.tsx` já
   tem `toDomain`/`fromDomain` (linhas 133-265) genéricos que sabem lidar
   com `between` pra qualquer campo de data. Decisão (sem perguntar):
   não vale a reescrita agora — o filtro rápido de data é
   deliberadamente mais simples que o builder genérico (esse é o motivo
   dele existir). Só documentar a duplicação como aceita, não
   consolidar nesta fase — mexer aqui é risco desproporcional ao ganho.
4. **`renderGroupButtons` (linhas 136-221, ~85 linhas) inline, nunca
   extraído.** Baixa prioridade (não é bug, é só organização) — extrair
   pra `GroupByPanel.tsx` só se for tocar neste arquivo por outro motivo
   na mesma sessão; não abrir uma tarefa só pra isso.
5. **4 cadeias de ternário por "density"** (`AdvancedFilterBuilder.tsx:465-491`)
   — trocar por um mapa único `DENSITY_STYLES[density]` com as 4
   propriedades (`selectTriggerClassName`/`addButtonClassName`/
   `rowContainerClassName`/`gridTemplateClassName`). Cosmético, fazer
   junto do item 1 (mesmo arquivo, mesma sessão).

**Escopo desta fase:** itens 1, 2 e 5 (bugs/duplicação real, baixo
risco, 2 arquivos). Itens 3 e 4 ficam fora, registrados como decisão,
não esquecimento.

**Critério de teste:** abrir o menu de Filtros em qualquer lista,
confirmar visualmente que o campo de data do filtro rápido e o campo de
valor do filtro avançado têm a mesma altura/tipografia; confirmar que
"Limpar filtros"/"Resetar análise"/"Limpar tudo" continuam funcionando
nas duas larguras de tela (wide/compact, redimensionar a janela ou
forçar o variant).

---

## Fase 2 — Hook de paginação compartilhado

**Por que antes da Fase 3:** a pesquisa confirmou que mover a
paginação pro painel de busca **não é uma mudança central em 1
lugar** — a lógica de `pageIndex`/`pageSize`/`pageCount`/slice está
hoje duplicada em **35 arquivos** (`grep` por `PaginationBar` em
`frontend/src`), cada um calculando isso à mão dentro do próprio
`*-list-module-client-page.tsx`/`*-picker-dialog.tsx` (exemplo exato em
`tasks-list-module-client-page.tsx:412-415`:
`pageCount = Math.max(Math.ceil(Math.max(totalCount, 1) / state.pageSize), 1)`
+ `rows.slice(pageStart, pageStart + state.pageSize)`). Sem centralizar
essa conta antes, a Fase 3 significaria editar a mesma lógica 35 vezes
em vez de 1.

**Proposta:** um hook novo, `frontend/src/web-client/hooks/usePaginatedRows.ts`:

```ts
function usePaginatedRows<T>(rows: T[], pageIndex: number, pageSize: number) {
  const totalCount = rows.length;
  const pageCount = Math.max(Math.ceil(Math.max(totalCount, 1) / pageSize), 1);
  const pageStart = pageIndex * pageSize;
  const pagedRows = rows.slice(pageStart, pageStart + pageSize);
  return { totalCount, pageCount, pagedRows };
}
```

Mesma assinatura do que já é calculado hoje em todo lugar — migrar um
arquivo é trocar 3-4 linhas por 1 chamada de hook, sem mudar
comportamento. Não migra paginação de servidor (o padrão hoje é 100%
client-side, fora do escopo mudar isso aqui).

**Ordem de rollout dentro da fase:** migrar primeiro 1 tela de lista
simples (ex.: `eixos-list-module-client-page.tsx`, já citado como o
menor/mais simples de catálogo) como prova de conceito, confirmar
`tsc`/`eslint`/teste manual, só depois migrar os outros 34 em lote
(mudança mecânica, mesmo padrão, pode ser 1 commit grande ou vários
pequenos por módulo — decisão de quem executar, não trava o plano).

**Critério de teste:** cada tela migrada continua paginando
exatamente igual (mesmo `pageCount`, mesma página ao trocar
`pageSize`); `tsc --noEmit` e `npm run build` limpos ao final do lote.

---

## Fase 3 — Paginação no painel de busca (`PainelSearch`)

**Depende da Fase 2.**

**Onde o controle vive hoje:** `PaginationBar.tsx` (87 linhas),
renderizado como **irmão** do `ListView`, embaixo da tabela, dentro do
grid que `RecordListHost.tsx:488` já prepara pra isso
(`lg:grid-rows-[minmax(0,1fr)_auto]` — linha de cima flexível pro
`ListView`, linha de baixo `auto` pro que vier depois).

**Onde o painel de busca fixo vive:** `ControlPanelShell.tsx`, montado
uma vez no layout (lido via `useControlPanel()`), alimentado por
`PageControlPanel` (um "publicador" sem render próprio,
`setControlPanel(props)` num `useEffect`) — que por sua vez é montado
por `RecordListHost.tsx:324-478`, não pela tela do módulo diretamente.

**O slot certo já existe, não precisa criar nada novo:** `RecordListHost`
já tem uma prop `rightSlot?: React.ReactNode` (linha 63) que é
repassada pro `rightSlot` do `SearchBar` (linha 378), renderizado
dentro da própria barra fixa, à direita do campo de busca, antes do
botão "Criar" (`SearchBar.tsx:81/310-312`:
`<div className="shrink-0 border-l border-border/40 pl-3">{rightSlot}</div>`).
Hoje nenhum módulo usa esse `rightSlot` pra paginação (confirmado por
grep) — é um slot livre, à espera.

**Proposta de design (decisão própria, sem perguntar):**

1. Criar `PaginationCompact.tsx` em `web-client/ui/` — versão compacta
   do `PaginationBar` pensada pra caber ao lado da busca (ex.: "1-20 de
   134" + 2 setas + um `Select` pequeno de tamanho de página), **não**
   um `PaginationBar` inteiro espremido. O `PaginationBar` atual
   (3 colunas largas, `grid-cols-[1fr_auto_1fr]`) foi desenhado pra
   rodapé de largura total, não cabe bem ao lado de um input de busca.
2. Cada tela de lista passa `rightSlot={<PaginationCompact ... />}` pro
   `RecordListHost`, usando os mesmos `pageIndex`/`pageSize`/`pageCount`
   já vindos do hook da Fase 2.
3. **O `PaginationBar` do rodapé não é removido nesta fase** — fica
   como está, redundante por um tempo (mesma paginação em 2 lugares).
   Decidir remover o do rodapé só depois de confirmar com uso real que
   o do painel de busca é suficiente/preferido — reversível sem
   re-trabalho se a decisão for "manter os dois" (ex.: painel de busca
   pode rolar fora de vista em listas muito longas, rodapé sempre visível
   ali).
4. **Diálogos de picker** (que também usam `PaginationBar`, ver Fase 4)
   ficam de fora desta fase — eles não têm "painel de busca fixo" no
   mesmo sentido (são modais menores); tratar paginação deles dentro da
   consolidação da Fase 4, não aqui.

**Ordem de rollout:** mesma lógica da Fase 2 — 1 módulo como prova de
conceito (mesmo `eixos`, já com o hook aplicado), validar visualmente
(o painel de busca é sticky — confirmar que o controle de paginação não
quebra em telas estreitas/mobile, onde `rightSlot` pode precisar de
`hidden sm:flex` como outros elementos do `SearchBar` já fazem), depois
rollout pros módulos de lista restantes (as 11 telas de picker ficam de
fora, tratadas na Fase 4).

**Critério de teste:** abrir uma lista, ver "1-20 de 134" no painel de
busca sem rolar a tela; trocar de página pelo controle novo e confirmar
que a tabela atualiza; redimensionar pra largura de celular e confirmar
que não quebra o layout do painel.

---

## Fase 4 — Consolidar diálogos de picker de vínculo

**Depende da Fase 2** (reaproveita o hook de paginação).

**Tamanho do problema, confirmado por código:** 11 arquivos
`*-picker-dialog.tsx` em `frontend/src/modules`, 3.676 linhas no total
(de 126 a 408 linhas cada). Nenhum componente genérico existe em
`web-client/` hoje — só o chrome (`SectionDialog`) é compartilhado; tudo
abaixo (busca, paginação, seleção, colunas, tratamento de erro) é
reescrito por arquivo:

- Bloco de identidade de pessoa (avatar + nome + tipo/status) copiado
  quase verbatim em **7 dos 11** arquivos.
- Padrão de paginação/busca (`pagination` state + reset de página ao
  mudar busca + `try/catch/finally`) repetido em **9 dos 11** (22
  ocorrências).
- Tratamento de erro de API reescrito à mão em todos, com mensagem de
  fallback levemente diferente em cada um.

**Proposta (decisão própria de design, sem perguntar):**

1. `web-client/ui/PersonIdentityCell.tsx` — componente novo pra
   renderizar avatar + nome + tipo/status de uma pessoa numa linha de
   tabela/lista. Substitui o bloco duplicado nos 7 arquivos que lidam
   com pessoa (não entra nos que lidam com outra entidade, como
   `referral-destination-picker-dialog.tsx` ou `case-picker-dialog.tsx`).
2. `web-client/hooks/useEntityPickerSearch.ts` — hook que encapsula
   busca + paginação (via o hook da Fase 2) + `try/catch/finally` +
   mensagem de erro parametrizável, pra qualquer picker que busque uma
   lista paginada de algo (pessoa, destino, etc.).
3. **Não criar um `<EntityPickerDialog>` genérico único nesta fase.**
   Os 11 arquivos têm formas reais diferentes (seleção simples vs.
   múltipla vs. abas "Equipe do Projeto"/"Buscar pessoa" em
   `team-member-picker-dialog.tsx`; formulário de criação inline em
   `referral-destination-picker-dialog.tsx`). Forçar um componente
   genérico único pra cobrir todas essas variações viraria uma API
   complicada com muitas props condicionais — pior que a duplicação
   atual. Os dois itens acima (célula de pessoa + hook de busca
   paginada) já eliminam a maior parte da duplicação real sem forçar
   uma abstração única.
4. Ordem de migração (do mais simples pro mais complexo, testável um
   por um): `case-people-picker-dialog.tsx` (126 linhas, mais simples)
   → `attendance-professional-picker-dialog.tsx` (190) →
   `occurrence-people-picker-dialog.tsx` (203) →
   `attendance-people-picker-dialog.tsx` (215) →
   `project-team-picker-dialog.tsx` (260) →
   `project-people-group-picker-dialog.tsx` (294) →
   `action-people-participation-picker-dialog.tsx` (393) →
   `team-member-picker-dialog.tsx` (396, tem abas, migrar por último
   entre os de pessoa) → `people-group-people-picker-dialog.tsx` (408,
   o maior, já tem filtro avançado embutido).
   `referral-destination-picker-dialog.tsx` e `case-picker-dialog.tsx`
   não lidam com pessoa — só ganham o hook de busca paginada (item 2),
   não a célula de identidade (item 1).

**Critério de teste por arquivo migrado:** abrir o diálogo, buscar,
paginar, selecionar e confirmar — mesmo comportamento de antes, visual
igual ou mais consistente (mesma célula de pessoa nos 7 que a usam).
`tsc`/`eslint` limpos a cada arquivo (não acumular 11 arquivos sem
checkpoint).

---

## Fase 5 — Telas de administração (Tenant, Perfil, Permissões/Papéis)

**Independente das outras fases — pode ser feita em paralelo.**

**Achados (pesquisa de código):**

1. **Tenant/Papel/Usuário (Detail) usam o motor canônico certo**
   (`DetailShellEngine`), mas o `sideSlot` ainda cai no fallback
   Histórico+Contexto (`admin-detail-layouts.tsx`, linhas 294/455/609/894
   = `history`, 313/474/628/913 = `contextPanel`) em vez das 4 abas
   canônicas Tags/Notas/Anexos/Auditoria — mesmo gap já mapeado (e já
   corrigido) em Projects/Programs/Tasks/People-Groups, só que em Admin
   isso nunca foi tocado. Exige decidir, por entidade (Tenant/Role/User):
   schema novo de Tag/Anexo faz sentido aqui (ex.: anexar documento à
   Instituição) ou só esconder Histórico/Contexto como já foi feito em
   Attendance (`tabOrder={["activity"]}`, sem Tags/Notas/Anexos de
   verdade, por não ter schema)? **Decisão própria:** esconder primeiro
   (barato, mesmo padrão de Attendance), registrar o schema novo como
   gatilho futuro se o usuário pedir anexo em Instituição/Papel/Usuário
   especificamente — não assumir que faz sentido sem pedido real.
2. **Permissões/Papéis/Usuários (List) já usam o motor canônico certo**
   (`EntityModuleShell`, mesmo componente das 27 listas de módulo de
   negócio) — **sem pendência aqui**, não confundir com o item 1.
3. **`features/profile/` é 100% fora do motor genérico** — tela própria
   sem `ScreenHost`/`DetailShellEngine`: abas feitas com `DropdownMenu`
   (visual diferente do `DetailTabsRenderer` canônico), 3 cards cada um
   estilizado diferente (`RecordForm` + card manual; HTML/shadcn cru
   pro TOTP; `AccessLogsPanel` com busca solta e paginação em botões
   "Anterior"/"Próxima" feitos à mão, sem `PaginationBar`/`SearchPanel`/
   `bg-toolbar`). **Proposta:** migrar as 3 seções pro vocabulário visual
   padrão sem necessariamente entrar no motor `ScreenHost` completo
   (Perfil não é uma lista/detail de entidade de negócio, é uma tela
   fixa) — trocar `ModuleSurface`/abas canônicas onde fizer sentido
   visualmente, e o `AccessLogsPanel` em particular pro padrão
   `RecordListHost`/`PaginationBar` (ele já é uma lista paginada de
   verdade, só não usa a infraestrutura certa).
4. **Matriz de permissão por papel** (`AdminPermissionMatrix`,
   `admin-detail-layouts.tsx:688-820`) é uma `<table>` HTML pura dentro
   de um dialog estreito — sem `sticky` no cabeçalho (desaparece ao
   rolar), sem busca/filtro por módulo, sem marcar linha/coluna em
   massa, sem comparar dois papéis lado a lado. **Proposta de correção
   mínima (decisão própria, sem redesenho completo agora):** `sticky
   top-0` no `<thead>`, um campo de busca por nome de módulo acima da
   tabela (filtra linhas, client-side, mesmo padrão simples de busca
   que o resto do sistema já usa), e 2 botões "marcar tudo"/"desmarcar
   tudo" por coluna de ação (ex.: marcar `read` pra todos os módulos de
   uma vez). Comparação papel×papel fica fora — é um redesenho de
   produto maior (visão lado a lado de 2+ papéis), registrar em
   `docs/backlog.md` com gatilho "se um admin real reportar dificuldade
   de comparar papéis", não assumir que vale a pena sem esse sinal.

**Critério de teste:** abrir Tenant/Role/User Detail → side mostra só
Auditoria (sem Histórico/Contexto); abrir Perfil → as 3 seções com
visual mais alinhado ao resto do app; abrir a matriz de permissão de um
papel com muitos módulos, rolar verticalmente → cabeçalho continua
visível; buscar por nome de módulo → filtra linhas; marcar/desmarcar
uma coluna inteira → todas as checkboxes daquela ação mudam juntas.

---

## Fora do escopo deste plano (decisão própria, registrar se perguntado)

- Paginação de **servidor** (hoje tudo é client-side, slice de array já
  carregado) — fora de escopo; mexer nisso é mudança de arquitetura de
  dados, não de organização visual, mais arriscado e não foi o que o
  usuário pediu.
- Unificar `getBetweenValue`/builder genérico de filtro de data (Fase 1,
  item 3) — duplicação aceita, documentada, não corrigida agora.
- Comparação papel×papel na matriz de permissão (Fase 5, item 4) — vai
  pro backlog com gatilho, não entra neste plano.
- Qualquer mudança em `PantryHeaderNav`/`DepositHeaderNav` ou no
  `ModuleFlowSwitcher` (trabalho de navegação já fechado em sessão
  anterior, ver `PLAN.md`) — este plano é sobre as ferramentas
  *dentro* de uma tela (busca, filtro, paginação, picker), não sobre
  navegação entre telas.
