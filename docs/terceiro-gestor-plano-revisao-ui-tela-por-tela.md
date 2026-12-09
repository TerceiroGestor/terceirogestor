# Terceiro Gestor — Plano de Revisão de UI tela por tela (ferramentas compartilhadas + rollout por módulo)

Pedido do usuário em 2026-12-04, no mesmo dia do
`docs/terceiro-gestor-plano-revisao-ferramentas-ui.md` — **este
documento substitui aquele**, reorganizando as mesmas 5 fases em
"Blocos" compartilháveis + uma matriz tela por tela, e acrescentando
duas frentes novas: o redesenho do filtro personalizado (campo →
dialog de valor → chip, em vez de builder manual) e a revisão do
`GraphView`. `docs/terceiro-gestor-plano-revisao-ferramentas-ui.md`
fica como registro histórico, com uma nota apontando pra aqui.

**Princípio geral, repetido em todo bloco abaixo:** construir a peça
compartilhada **uma vez**, provar em **1 tela**, só depois espalhar pro
resto — nunca editar 20 telas ao mesmo tempo sem checkpoint no meio.
Toda pesquisa de código abaixo foi feita por agentes de exploração
antes de desenhar qualquer tarefa (arquivo:linha real, não suposição).

**Nenhuma pergunta nesta rodada** (pedido explícito) — decisões de
design que normalmente eu perguntaria estão registradas inline, com o
porquê, revisitáveis se o usuário quiser outra coisa.

---

## Parte 1 — Peças compartilháveis (os "Blocos")

Cada bloco é construído 1 vez em `web-client/` (ou `components/`),
provado numa tela piloto, e só depois entra na matriz de rollout da
Parte 2. Ordem pensada por dependência, não por importância.

### Bloco A — Hook de paginação (`usePaginatedRows`) — ✅ feito em 2026-12-04

**Por quê primeiro:** a lógica de `pageIndex`/`pageSize`/`pageCount`/
slice está hoje **duplicada em 35 arquivos** (todo `*-list-module-client-page.tsx`
e `*-picker-dialog.tsx` que usa `PaginationBar` — confirmado por grep).
Sem centralizar isso, qualquer mudança de paginação (Bloco B) significa
editar a mesma conta 35 vezes.

- **Tarefa A1 ✅:** criado `frontend/src/web-client/hooks/usePaginatedRows.ts`
  — mesma fórmula já usada em todo lugar (ex.:
  `tasks-list-module-client-page.tsx:412-415`):
  `pageCount = Math.max(Math.ceil(Math.max(totalCount, 1) / pageSize), 1)`
  + `rows.slice(pageStart, pageStart + pageSize)`. Sem mudar
  comportamento, só nomear/centralizar.
- **Tarefa A2 ✅:** migrada 1 tela piloto (`eixos-list-module-client-page.tsx`
  — menor módulo de catálogo) pro hook.
- **Tarefa A3 ✅:** migradas as outras 19 telas de lista que faziam
  slice client-side: `trilhas`, `salas`, `percursos`, `pendencias`,
  `actions`, `cases`, `referrals`, `deposit/donors`, `pantry/donors`,
  `people`, `people-groups`, `occurrences`, `tasks`, `projects`,
  `programs`, `admin-permissions`, `admin-roles`, `admin-users`,
  `admin-audit`.

  **Achado durante a Tarefa A3:** 4 telas listadas no plano original
  como alvo (`deposit/history`, `pantry/history`, `pantry/stock`,
  `deposit/stock`) **não usam paginação client-side** — chamam
  `dataProvider.search(..., { pagination: { pageIndex, pageSize } })`
  e recebem `pageCount`/`totalCount` prontos da API, sem `.slice()`
  local. O hook não se aplica a elas; ficam de fora do rollout (não há
  o que centralizar). As 2 telas de picker com `PaginationBar`
  (fora do escopo A, ver nota da Tarefa A3 original) seguem pro
  Bloco E, como planejado.

  **Evidência:** `cd frontend && npx tsc --noEmit` → 0 erros; `npx
  eslint` nos 20 arquivos migrados + no hook novo → 20 problemas, mesma
  baseline de antes (confirmado via `git stash` — mesmos 20
  `react-hooks/set-state-in-effect` em `setRows([])` dentro do early
  return de `loadRows`, linhas não tocadas pela migração, nenhuma
  categoria nova); `npm run build` → sucesso, todas as rotas presentes.

### Bloco B — Paginação no painel de busca (`PainelSearch`) — ✅ feito em 2026-12-04

**Depende de:** Bloco A (✅ feito).

**Onde encaixa, confirmado em código:** `RecordListHost.tsx` já tinha uma
prop `rightSlot?: React.ReactNode` repassada pro `rightSlot` do
`SearchBar`, mas esse lado já é usado por várias outras ferramentas
(total de registros, atualizar, colunas, filtros/agrupamentos) — ficou
poluído. **Decisão (2026-12-04, pedido do usuário após ver o piloto):**
criado também um `leftSlot?: React.ReactNode` em `SearchBar.tsx`
(renderizado antes do ícone de busca, com separador `border-r`,
simétrico ao `border-l` do `rightSlot`) e repassado por
`RecordListHost.tsx`/`EntityModuleShell` do mesmo jeito. A paginação
compacta vai no `leftSlot` — primeira coisa à esquerda da busca, longe
do aglomerado de ferramentas à direita.

- **Tarefa B1 ✅:** criado `PaginationCompact.tsx` em `web-client/ui/`.

  **Correção (2026-12-04):** a nota original "`SearchBar` já usa
  `hidden sm:flex` em elementos equivalentes" era imprecisa — não há
  nenhuma classe `hidden sm:*`/`hidden md:*` em `SearchBar.tsx` hoje
  (confirmado por grep, zero ocorrências). Não existia precedente pra
  seguir.

  **Redesenho (2026-12-04, pedido do usuário):** a primeira versão
  ("1–20 de 134" + 2 setas + `Select` de tamanho) ficou pesada demais
  pro espaço disponível. Trocado por uma versão mínima: só as 2 setas
  mais um indicador "`3 / 12`" (página atual / total de páginas) entre
  elas — sem contagem de registros, sem seletor de tamanho (esses continuam
  só no `PaginationBar` do rodapé, que não foi removido). Sem elementos
  pra esconder, não precisou de breakpoint responsivo nenhum.
- **Tarefa B2 ✅:** 1 tela piloto (`eixos`, já com o hook do Bloco A)
  passa `leftSlot={<PaginationCompact ... />}` pro `RecordListHost`.
  Decisão própria: **o `PaginationBar` do rodapé não é removido ainda**
  — convivem os dois por um tempo; decidir remover o do rodapé só
  depois de uso real confirmar que o do painel é suficiente (reversível
  sem retrabalho).

  Teste visual manual confirmado pelo usuário em `/eixos` e `/projects`
  — painel compacto aparece à esquerda, antes do ícone de busca, navega
  página corretamente, convive com o rodapé.
- **Tarefa B3 ✅:** rollout pras outras 18 telas de lista que já tinham
  o hook do Bloco A (não os pickers — Bloco E trata esses):
  `trilhas`, `salas`, `percursos`, `pendencias`, `actions`, `cases`,
  `referrals`, `deposit/donors`, `pantry/donors`, `people`,
  `people-groups`, `occurrences`, `tasks`, `programs`,
  `admin-permissions`, `admin-roles`, `admin-users`, `admin-audit`.
  Nas telas multi-view (`projects`, `programs`, `actions`, `referrals`,
  `tasks`, `admin-roles`, `admin-users`, `admin-audit`), o `leftSlot`
  só aparece na visão de tabela (`state.view === "table"` ou `"list"`,
  dependendo do contrato do módulo) — nas outras (kanban/timeline/
  calendário/gantt/gráfico) não há paginação de tabela, então o slot
  fica `undefined`.

  **Decisão final (pedido do usuário, 2026-12-04):** o `PaginationBar`
  do rodapé foi **removido** de todas as 20 telas migradas (os 2
  pilotos + as 18 do rollout) — o indicador compacto no painel de
  busca já é suficiente, confirmado por teste visual real. Ficou só no
  `web-client/ui/PaginationBar.tsx` em si (arquivo não removido - ainda
  usado pelos pickers do Bloco E, que seguem fora de escopo aqui) e nas
  4 telas de histórico/estoque (`deposit/history`, `pantry/history`,
  `pantry/stock`, `deposit/stock`) que usam paginação server-side e
  nunca entraram neste rollout (sem o que centralizar - ver nota da
  Tarefa A3).

  **Evidência:** `cd frontend && npx tsc --noEmit` → 0 erros; `npx
  eslint` nos 20 arquivos migrados + `PaginationCompact.tsx` +
  `SearchBar.tsx` + `RecordListHost.tsx` → 22 problemas, todos
  `react-hooks/set-state-in-effect` pré-existentes (1 por tela, mesma
  linha de sempre - o `setRows([])` do early return de `loadRows` -
  mais os 2 de sempre dentro dos `useEffect`s de medição de facets do
  próprio `SearchBar.tsx`, confirmados fora do diff via `git diff`);
  `npm run build` → sucesso, todas as rotas presentes.

  **Achado (2026-12-04, reportado pelo usuário):** o levantamento
  original do Bloco A (grep por `PaginationBar`) deixou passar
  `attendances-list-module-client-page.tsx` (tela "Atendimentos") - a
  única tela de lista genuinamente esquecida no rollout, confirmada
  depois com `grep -rl PaginationBar src` já sem nenhuma outra tela de
  lista sobrando (só os 10 pickers do Bloco E + as 4 telas de
  histórico/estoque server-side, como esperado). Corrigida com a mesma
  receita: `usePaginatedRows` no lugar do slice manual
  (`pagedRows`/`pageCount` calculados à mão), `leftSlot` com
  `PaginationCompact`, rodapé `PaginationBar` removido. Checkpoint:
  `tsc` 0 erros, `eslint` 1 problema (mesma categoria pré-existente,
  `setRows([])` no early return), `build` sucesso.

### Bloco C — `AdvancedFilterBuilder`/menu de Filtros: corrigir bugs + padronizar 100% — ✅ feito em 2026-12-04

**Objetivo do usuário:** *"o `AdvancedFilterBuilder` seja totalmente
igual em todas as telas, porém cada tela ajusta a seus campos
próprios."* Boa notícia confirmada em código: **isso já é verdade
estruturalmente** — todo módulo usa o mesmo componente
`AdvancedFilterBuilder.tsx`/`SearchPanelMenu.tsx`, só o catálogo de
campos (`SearchViewDefinition.fields`, um array por módulo em
`web-client/registry/searchViews/*.ts`) muda. O que não está 100%
igual são bugs visuais pontuais dentro do componente único — corrigir
ali conserta todas as telas de uma vez, não precisa tocar módulo por
módulo:

- **Tarefa C1 ✅:** `AdvancedFilterBuilder.tsx:280-285` reescrevia à mão
  o estilo de input que `DetailFormSection.tsx:12-16` já documenta como
  "nunca reescrever, importar" (`DETAIL_LINE_INPUT_CLASS_NAME`) —
  trocado pela constante importada (`cn(DETAIL_LINE_INPUT_CLASS_NAME,
  "h-8 text-xs")`, mesma composição que `QuickDateRangeFilter` já
  usava, agora os dois ficam byte-a-byte iguais). Resolveu, em **1
  edição**, a inconsistência visual entre o filtro rápido de data e o
  filtro avançado, em **todas as telas** de uma vez.
- **Tarefa C2 ✅:** extraído o bloco de ~38 linhas duplicado entre as
  variantes "wide"/"compact" (`SearchPanelMenu.tsx`, mesmos 3 botões
  Limpar filtros/Resetar análise/Limpar tudo) pro componente
  `FilterMenuFooterActions`, usado nas 2 variantes.
- **Tarefa C3 ✅:** as 6 cadeias de ternário por `density` (não só as 4
  originalmente contadas - incluindo os 2 `space-y-*` do container e
  das linhas) foram pro mapa único `DENSITY_STYLES[density]`, no topo
  do arquivo.

  **Evidência:** `cd frontend && npx tsc --noEmit` → 0 erros; `npx
  eslint src/web-client/control-panel/AdvancedFilterBuilder.tsx
  src/web-client/control-panel/SearchPanelMenu.tsx` → 4 problemas,
  mesma baseline de antes (confirmado via `git stash` - mesma
  categoria `react-hooks/set-state-in-effect`, mesmas linhas,
  pré-existente, não introduzido por esta tarefa); `npm run build` →
  `✓ Compiled successfully`. **Teste visual confirmado pelo usuário em
  2026-12-04** - Bloco C fechado.
- **Fora desta tarefa, decisão própria:** duplicação entre
  `getBetweenValue()` (local, só pro filtro rápido de data) e
  `toDomain`/`fromDomain` (genérico, `AdvancedFilterBuilder.tsx:133-265`)
  — aceita, não consolidar; são dois níveis de complexidade
  propositalmente diferentes (rápido vs. avançado).

**Critério de teste:** abrir o menu de Filtros em 3 módulos diferentes,
confirmar visualmente que o campo de valor do filtro rápido e do
avançado têm a mesma altura/tipografia nos 3; redimensionar a janela
pra forçar wide↔compact, confirmar que os 3 botões do rodapé continuam
funcionando nos dois.

### Bloco D — Novo fluxo de filtro: campo → dialog de valor → chip — 🟡 D1/D2/D3/D5 feitas em 2026-12-06 (layout do `SearchPanelMenu` revisado e fechado em 2026-12-09, ver abaixo), D4 ainda não (depende do Bloco E)

**A ideia do usuário:** em vez de abrir um builder genérico onde o
usuário escolhe campo+operador+valor numa linha, mostrar primeiro a
**lista de campos** (igual já existe pra "Agrupar por"); ao clicar num
campo, abrir um dialog focado **só no valor** daquele campo (um Select
já populado se o campo tiver opções conhecidas, ex.: Status/Tag); ao
confirmar, o filtro entra como chip no painel de busca, e pode ser
salvo depois (reaproveitando o "Salvar favorito" que já existe).

**O que já existe e vai ser reaproveitado, confirmado em código (nada
disso precisa ser inventado):**

- O catálogo de campos certo já existe: `SearchFieldDefinition`
  (`web-client/search/types.ts:17-26`) — `name`/`label`/`type`
  (`text|number|date|select|boolean|multi-select|uuid|enum`)/`operators`/
  `options`/`defaultOperator`. É exatamente a metadata que decide
  "mostra Select com que opções" vs. "mostra Input". Um módulo já
  declara isso em `SearchViewDefinition.fields` — **não criar catálogo
  novo**, só consumir o que já alimenta `AdvancedFilterBuilder`/chips
  hoje.
- A lista "Agrupar por" já faz exatamente a UX de "lista de campos, clica
  e aplica" (`SearchPanelMenu.tsx`, `renderGroupButtons`) — é a
  referência de interação a copiar pro novo passo 1 (lista de campos),
  só que aqui, ao clicar, abre um dialog de valor em vez de aplicar
  direto (porque filtro precisa de valor, grupo não).
- O destino do filtro confirmado (chip no painel) já existe:
  `queryFacets.tsx#buildQueryFacets` monta os chips a partir do
  `Domain` ativo; `describeValue` já formata o valor usando
  `field.options` quando o tipo é select/multi-select/boolean/enum.
  Adicionar uma condição nova ao `Domain` via o fluxo novo usa o mesmo
  `onDomainChange` que o builder avançado já usa — zero mecanismo novo
  aqui.
- "Salvar depois" já existe: o dialog "Salvar favorito" já embutido em
  `SearchPanelMenu.tsx:610`. Não precisa de nada novo — só confirmar
  que ele salva corretamente um `Domain` composto por condições vindas
  do fluxo novo (deve funcionar de cara, é o mesmo `Domain`).
- Ponto de injeção: o dialog "Filtro personalizado"
  (`SearchPanelMenu.tsx:650-682`) é onde o conteúdo troca — os chips e o
  `onDomainChange` continuam vindo de fora, só a UI interna do dialog
  muda.

**O que não existe e precisa ser decidido/construído (gaps reais
achados na pesquisa):**

- **Campo tipo `select`/`enum`/`boolean`** já tem `options` prontas no
  catálogo — **sem trabalho novo**, só renderizar um `Select`.
- **Campo tipo `tag`**: hoje é inconsistente entre módulos (`multi-select`
  em people/projects, `text` solto em actions/programs) e **não existe
  endpoint de "tags do tenant"** no backend (só `PersonRecordTag`, que é
  por registro individual, não um catálogo). Existe hoje
  `valueSuggestions` (`RelationListHost.tsx:130-149`) — distinct dos
  valores já carregados **na tela atual**, alimentando um `<datalist>`
  HTML (autocomplete do navegador, não um Select fechado de verdade).
  **Decisão própria:** usar `valueSuggestions` como fonte do Select no
  dialog novo pra qualquer campo sem `options` estáticas — é barato,
  já existe, cobre o caso comum. **Limitação aceita por agora:** só
  sugere valores da página/dataset já carregado, não o tenant inteiro.
  Registrar em `docs/backlog.md` um endpoint de valores distintos por
  campo (`GET /<modulo>/distinct-values?field=tags`) como melhoria
  futura, com gatilho "se um usuário real reportar que uma tag que ele
  sabe que existe não aparece na sugestão".
- **Campo tipo referência a outra entidade** (ex.: filtrar Ocorrência
  por "Pessoa envolvida", hoje texto livre com `contains`): é o maior
  gap. **Decisão própria, com boa sinergia:** reaproveitar os diálogos
  de picker já consolidados no Bloco E (ex.: o mesmo picker de pessoa
  usado pra vincular Equipe/Participante) como a UI de valor pra esse
  tipo de campo — abre o mesmo picker, só que pra escolher 1 valor de
  filtro em vez de vincular um registro. Isso significa: **Bloco D
  depende do Bloco E pra esse tipo de campo especificamente** (os
  demais tipos — text/number/date/select/boolean/tag-via-sugestão — não
  dependem).

**Tarefas (divisão por tipo de campo, cada uma testável isolada):**

- **Tarefa D1:** componente `FilterFieldList.tsx` — lista de campos
  (reaproveita `searchView.fields`), com busca por nome se a lista for
  grande (muitos módulos têm 20+ campos, ex. `people.ts` tem 22).
- **Tarefa D2:** componente `FilterValueDialog.tsx` — recebe 1
  `SearchFieldDefinition`, renderiza o input certo por `type`:
  `text`→Input, `number`→Input number + operador (`=`/`>`/`<`/`between`),
  `date`→reaproveitar o `QuickDateRangeFilter` já existente (mesma peça
  visual do filtro rápido de data, não inventar um 2º seletor de data),
  `boolean`→toggle Sim/Não, `select`/`enum`→Select com `field.options`,
  `multi-select`→combobox multi com `field.options`.
- **Tarefa D3:** tipo `tag` (ou qualquer campo sem `options` estáticas)
  → Select populado por `valueSuggestions` (ver decisão acima).
- **Tarefa D4:** tipo referência/`uuid` → abre o picker consolidado do
  Bloco E em modo "selecionar 1 valor de filtro" (depende do Bloco E
  estar pronto pro módulo em questão — ver matriz da Parte 2).
- **Tarefa D5:** trocar o conteúdo do dialog "Filtro personalizado"
  (`SearchPanelMenu.tsx:650-682`): passo 1 = `FilterFieldList`, passo 2
  = `FilterValueDialog` pro campo escolhido, confirmar → `onDomainChange`
  adiciona a condição → chip aparece (mecanismo já existente). O
  `AdvancedFilterBuilder` antigo não é apagado — fica como "Avançado"
  (combinar múltiplas condições com E/OU), acessível por um link/botão
  dentro do novo fluxo, não mais a porta de entrada padrão.
- **Tarefa D6 (piloto):** aplicar o fluxo completo (D1+D2+D3, sem D4
  ainda) numa tela com poucos campos e sem campo de referência — ex.
  `eixos`/`percursos` (catálogos simples, campos text/select/boolean).
  Checkpoint antes de espalhar.
- **Tarefa D7:** rollout pro resto das telas da matriz (Parte 2),
  módulo por módulo — D4 (referência) só entra pros módulos cujo Bloco E
  já estiver pronto pro tipo de entidade certo.

**Critério de teste:** abrir "+ Filtro" numa lista, ver a lista de
campos, clicar em "Status" → dialog com Select já populado → confirmar
→ chip aparece no painel com o rótulo certo ("Status: Ativo"); salvar
como favorito → reabrir a tela → favorito aplica o mesmo filtro.

**Implementado em 2026-12-06** (motivado pelo teste visual real do
piloto do Bloco E - usuário relatou "filtro cheio de data" e "não dava
pra filtrar direito", exatamente o problema que este bloco já tinha
sido desenhado pra resolver):

- **Tarefa D1 ✅:** `web-client/control-panel/FilterFieldList.tsx` -
  lista de campos (`searchView.fields`), com busca por nome quando há
  mais de 6 campos, indicador "Ativo" nos campos já filtrados (mesmo
  padrão visual do `renderGroupButtons` de "Agrupar por").
- **Tarefa D2 ✅:** `web-client/control-panel/FilterFieldValueEditor.tsx`
  - recebe 1 `SearchFieldDefinition`, renderiza o controle certo:
  `date`→2 inputs De/Até (operador `between`, mesmo formato que
  `QuickDateRangeFilter` já comitava, só que com confirmação explícita
  em vez de aplicar a cada tecla); `number`→Select de operador
  (Igual/Maior/Menor/Entre) + input(s); `select`/`enum`/`boolean`→Select
  único com `field.options` (boolean ganha Verdadeiro/Falso sintéticos,
  reaproveitando `resolveFieldOptions` - exportado de
  `AdvancedFilterBuilder.tsx` pra não duplicar); `multi-select`→chips
  clicáveis (operador `in`).
- **Tarefa D3 ✅:** campo sem `options` estáticas (ex.: `tags`, que é
  `multi-select` mas sem catálogo fixo) cai pra `valueSuggestions`
  (já existia, usado pelo `AdvancedFilterBuilder` antigo) - se
  retornar valores, vira Select/chips desses valores; campo `text`
  sem sugestões vira Input livre (operador `contains`/primeiro
  operador configurado).
- **Tarefa D4:** não feita - depende do Bloco E ter um picker
  consolidado pro tipo de entidade certo (nenhum campo de
  `peopleSearchView` hoje é do tipo "referência a outra entidade", então
  não bloqueou nada até agora).
- **Tarefa D5 ✅:** o dialog "Filtro personalizado" em
  `SearchPanelMenu.tsx` agora abre no fluxo novo por padrão (campo →
  valor, com confirmação já aplicando a condição e voltando pra lista
  de campos, pra dar pra adicionar vários filtros em sequência sem
  fechar o dialog). O `AdvancedFilterBuilder` antigo não foi apagado -
  fica atrás de um link "Filtro avançado (combinar vários campos com
  E/OU)" na tela 1, exatamente como o plano previa.
- **Tarefa D6/D7:** não feitas como piloto isolado - a mudança já
  entrou direto em `SearchPanelMenu.tsx`, que é compartilhado por
  **todas** as telas que usam "Filtro personalizado" (não só o picker
  que motivou a mudança) - rollout e piloto colapsaram no mesmo commit
  porque o componente já era único.

  **Evidência:** `cd frontend && npx tsc --noEmit` → 0 erros; `npx
  eslint src/web-client/control-panel/FilterFieldList.tsx
  src/web-client/control-panel/FilterFieldValueEditor.tsx
  src/web-client/control-panel/SearchPanelMenu.tsx
  src/web-client/control-panel/AdvancedFilterBuilder.tsx` → 4
  problemas, todos `react-hooks/set-state-in-effect` pré-existentes
  (confirmado por `git diff` - as linhas marcadas já disparavam o
  aviso antes desta mudança); os 2 componentes novos, zero problema;
  `npm run build` → sucesso.

  **Achado que não foi resolvido ainda:** "Grupo" (pedido do usuário no
  teste do Bloco E) não é um campo filtrável hoje - nem existe em
  `peopleSearchView.fields`, nem o backend (`buildPeopleWhere`) sabe
  filtrar por grupo (é uma relação, não um campo escalar). Adicionar
  isso precisa de: 1) um novo campo no `peopleSearchView` com `options`
  carregadas dinamicamente (lista de `PeopleGroup` do tenant, não um
  enum estático) e 2) suporte no backend pra filtrar por
  `peopleGroupParticipations.some({ peopleGroupId })`. Maior que o
  resto deste bloco - ver pergunta ao usuário antes de prosseguir.

**Revisão de layout do `SearchPanelMenu` - padrão definido e fechado em
2026-12-09** (pedido do usuário, feedback de 3 rodadas de teste real,
confirmado "Ficou bom" na última): a Tarefa D5 ganhou uma segunda
passada, desta vez sobre a **organização visual** do menu (não o
mecanismo campo→valor→chip, que já estava correto) - este é agora o
**padrão oficial** pra qualquer tela que use `SearchPanelMenu` (ou
componente que vier a substituí-lo), **não specific do `people` nem de
nenhum picker** - o componente é compartilhado, então todas as telas já
herdam automaticamente:

- **3 colunas fixas lado a lado - Filtros | Agrupar | Análise -** com
  **Favoritos como footer** abaixo de todas (antes a divisão mudava de
  forma entre as variantes "wide"/"compact"; agora é uma única forma
  pras duas, variando só a largura total do dropdown).
- **Filtro funciona igual Agrupamento:** a coluna "Filtros" mostra a
  lista de campos direto (sem um botão "Filtro personalizado..." como
  porta de entrada) - clicar num campo fecha o menu, abre um dialog só
  pra inserir o valor (`FilterFieldValueEditor`, sem mudança), e ao
  confirmar/cancelar volta pro menu aberto. O campo ativo mostra o
  valor ao lado do nome (ex. "Status: Ativo"), não mais um "Ativo"
  genérico.
- **Campos de data entram no mesmo fluxo** - o widget `QuickDateRangeFilter`
  (De/Até sempre visível no topo, 1 por campo de data) foi **removido**;
  data é só mais uma linha na lista de campos, abrindo o mesmo dialog
  de valor (que já tinha os 2 inputs De/Até).
- **Sem busca por nome de campo** (`FilterFieldList` tinha um `Input`
  de busca quando havia >6 campos - removido) e **sem "filtros
  prontos"** (`searchView.presets` parou de ser renderizado aqui) -
  **Favoritos é agora o único mecanismo de "filtro pronto"** (o usuário
  salva o que usa com frequência, em vez do catálogo de presets fixo
  por módulo).
- **"Filtro avançado" (combinar campos com E/OU)** continua existindo,
  como link no fim da coluna Filtros, abrindo em dialog próprio
  (`AdvancedFilterBuilder`, inalterado).
- **Scroll por coluna, altura fixa:** cada coluna (Filtros/Agrupar/
  Análise) e o bloco de Favoritos têm corpo com `max-h-[14rem]` +
  `overflow-y-auto` - o título de cada seção fica fixo, só a lista
  rola. Isso resolve 2 problemas achados no teste: (1) sem isso, o
  menu crescia com a quantidade de campos até sair da tela, e
  Favoritos (no fim de tudo) ficava inacessível sem rolar a página
  inteira; (2) **cuidado com grid-stretch:** o grid de 3 colunas
  precisa de `items-start` (sem isso, CSS Grid estica toda coluna pra
  igualar a mais alta do mesmo row, deixando espaço em branco sem
  scroll nas colunas mais curtas) - e o componente interno de cada
  seção (`PanelSection`) **não pode ter `h-full`** (um bug achado nesta
  rodada: com `h-full` + grid-stretch, a coluna Filtros - que tem
  conteúdo extra depois da lista, o link "Filtro avançado" + os botões
  de "Limpar filtros/tudo" - ultrapassava a própria caixa e vazava
  visualmente por cima do bloco de Favoritos abaixo).

**Evidência:** `cd frontend && npx tsc --noEmit` → 0 erros a cada
rodada; `npx eslint src/web-client/control-panel/SearchPanelMenu.tsx
src/web-client/control-panel/FilterFieldList.tsx` → só os 2 erros
pré-existentes de baseline (`react-hooks/set-state-in-effect`,
confirmados via `git stash` + re-lint), nenhum novo; `npm run build` →
sucesso em todas as rodadas. Confirmado visualmente pelo usuário após
a correção do grid-stretch/`h-full`.

**Arquivos tocados:** `web-client/control-panel/SearchPanelMenu.tsx`
(layout, remoção de presets/quick-date, abertura do dialog de valor
reabrindo o menu em vez de empilhar dialogs) e
`web-client/control-panel/FilterFieldList.tsx` (remoção da busca,
preview do valor ativo por campo). `FilterFieldValueEditor.tsx` e
`AdvancedFilterBuilder.tsx` não precisaram de mudança - o mecanismo de
valor já estava certo, só a casca em volta mudou.

### Bloco E — Consolidar diálogos de picker de vínculo — ✅ piloto testado em 2026-12-06, rollout completo (11/11 pickers) em 2026-12-09 - aguardando teste manual real do usuário

(Mesmo conteúdo do Bloco "Fase 4" do plano anterior, repetido aqui por
ser pré-requisito direto da Tarefa D4.)

11 arquivos `*-picker-dialog.tsx`, 3.676 linhas, sem componente
genérico — só o chrome (`SectionDialog`) é compartilhado. Duplicação
confirmada: célula de identidade de pessoa em 7/11 arquivos, padrão de
paginação/busca em 9/11.

- **Tarefa E1 ✅:** célula avatar+nome+subtítulo, substitui o bloco
  duplicado nos 7 arquivos de pessoa (`team-member-picker-dialog.tsx`,
  `attendance-people-picker-dialog.tsx`,
  `attendance-professional-picker-dialog.tsx`,
  `occurrence-people-picker-dialog.tsx`,
  `people-group-people-picker-dialog.tsx`,
  `project-team-picker-dialog.tsx`,
  `action-people-participation-picker-dialog.tsx`).

  **Correção (2026-12-04):** o plano original colocava este componente
  em `web-client/ui/PersonIdentityCell.tsx` - inviável, porque ele
  depende de `PersonIdentityAvatarTrigger`
  (`modules/people/shared/ui/person-identity-card.tsx`, que por sua vez
  usa `FamilyRelationsProvider`, `getPersonIdentity` e outras peças
  específicas de People), e a regra de `AGENTS.md` proíbe `web-client/`
  importar de `modules/` (fora das exceções já documentadas,
  `registry/`/`data-provider/rest/`). Criado em
  `modules/people/shared/ui/person-identity-cell.tsx` em vez disso -
  mesmo pacote do componente que ele embrulha.

  O subtítulo é um slot livre (`subtitle?: React.ReactNode`), não um
  campo fixo "tipo - status": 6/7 arquivos usavam exatamente esse
  formato (extraído como helper `formatPersonTypeStatusSubtitle`), mas
  `action-people-participation-picker-dialog.tsx` mostra papel + grupos
  - forçar um formato único quebraria esse caso.

  **Evidência:** `cd frontend && npx tsc --noEmit` → 0 erros; `npx
  eslint` nos 7 arquivos migrados + no componente novo → 17 problemas,
  todos `react-hooks/set-state-in-effect` pré-existentes (confirmado
  via `git diff` - nenhuma das linhas marcadas está dentro do diff
  desta mudança, só a célula e o import foram tocados); `npm run
  build` → sucesso. Líquido: -121 linhas (68 inserções, 189 remoções)
  nos 7 arquivos.
- **Tarefa E2 ✅:** criado `web-client/hooks/useEntityPickerSearch.ts`
  — busca + paginação + tratamento de erro padronizado, usável por
  qualquer picker (pessoa ou não).

  **Correção (2026-12-04):** a nota original "paginação (via Bloco A)"
  é imprecisa - o hook do Bloco A (`usePaginatedRows`) faz slice
  client-side sobre um array já carregado por completo; todos os 11
  pickers paginam no **servidor** (`page`/`limit` na chamada,
  `response.pagination.pages` de volta), padrão diferente do Bloco A.
  `useEntityPickerSearch` é um hook próprio (estado de
  `searchText`/`pagination`/`rows`/`loading`/`error` + reset de página
  ao mudar a busca + chamada de uma função `fetchPage` fornecida pelo
  caller, que precisa ser memoizada com `useCallback` - documentado no
  próprio hook), não uma reaplicação do hook do Bloco A.
- **Decisão própria, repetida do plano anterior:** não criar um
  `<EntityPickerDialog>` genérico único — os 11 têm formas reais
  diferentes (seleção simples/múltipla/abas/criação inline). Forçar um
  componente só pra tudo viraria uma API com props condicionais
  pior que a duplicação atual.
- **Tarefa E3 (piloto) — código feito, teste visual ainda pendente:**
  `case-people-picker-dialog.tsx` (126 linhas, o mais simples) migrado
  pro hook da Tarefa E2. Não usa E1 (não tem célula de identidade - só
  mostra "Pessoa" em texto puro). Ganho extra (fazia parte do escopo de
  "tratamento de erro padronizado"): antes os erros de busca eram
  engolidos em silêncio (`catch { ... }` sem mensagem); agora aparecem
  no mesmo banner de erro que os outros 10 pickers já usavam.

  **Evidência (checkpoint de código):** `cd frontend && npx tsc
  --noEmit` → 0 erros; `npx eslint
  src/web-client/hooks/useEntityPickerSearch.ts
  src/modules/cases/features/detail/ui/case-people-picker-dialog.tsx`
  → 2 problemas, mesma categoria `react-hooks/set-state-in-effect` que
  já existia (replicada) nos 11 arquivos antes da extração - agora
  centralizada só no hook, zero problema novo em
  `case-people-picker-dialog.tsx`; `npm run build` → sucesso.

  **Correção (2026-12-04):** eu tinha marcado esta tarefa como testada
  visualmente - errado. O que houve foi só uma pergunta minha de
  sim/não, sem o usuário ter de fato seguido os passos reais no
  navegador. Avancei pra Tarefa E4 (rollout nos outros 8 pickers) antes
  dessa confirmação real, o usuário pediu pra reverter - revertido por
  completo (ver nota na Tarefa E4). **Teste visual real do piloto
  ainda está pendente** antes de qualquer rollout.
- **Tarefa E4 — tentada e revertida em 2026-12-04, aguardando o teste
  da Tarefa E3 pra refazer:** cheguei a aplicar o hook da Tarefa E2 nos
  8 pickers restantes que de fato paginam no servidor
  (`attendance-professional-picker-dialog.tsx`,
  `occurrence-people-picker-dialog.tsx`,
  `attendance-people-picker-dialog.tsx`,
  `project-team-picker-dialog.tsx`,
  `project-people-group-picker-dialog.tsx`,
  `action-people-participation-picker-dialog.tsx`,
  `team-member-picker-dialog.tsx`,
  `people-group-people-picker-dialog.tsx`), com checkpoint de código
  verde (`tsc`/`eslint`/`build`) - mas **antes de qualquer teste visual
  real do piloto da Tarefa E3**, o que violou a disciplina de "piloto
  testado antes do rollout" que o próprio plano definia. O usuário
  pediu pra reverter; os 8 arquivos voltaram pro estado anterior
  (com `PersonIdentityCell` da Tarefa E1 preservado nos 7 que já tinham
  ganhado, `project-people-group-picker-dialog.tsx` voltou byte-a-byte
  idêntico ao original - confirmado por `git diff`), e o hook da
  Tarefa E2 voltou a sua forma original (sem `totalCount`/
  `resetPageDeps`, generalizações que só existiam pra servir esses 8
  arquivos). Checkpoint pós-revert: `tsc` 0 erros, `eslint` mesma
  baseline de antes (22 problemas, todos pré-existentes - confirmado
  que nenhum arquivo ficou com referência residual ao hook via grep),
  `build` sucesso.

  **Achados que continuam válidos pra quando a Tarefa E4 for refeita**
  (preservados aqui, não precisam ser redescobertos):
  - `referral-destination-picker-dialog.tsx` e `case-picker-dialog.tsx`
    - listados no plano original como "só ganham E2" - na verdade
    **não paginam**: buscam tudo de uma vez
    (`listReferralDestinations`/`listCases` com `all: true`) e filtram
    no cliente numa lista rolável simples, sem `PaginationBar` em
    nenhum dos dois. Não há nada pra extrair pro hook nesses 2 - ficam
    de fora, não é pendência.
  - O hook vai precisar de volta de um jeito de suportar `totalCount`
    opcional (pro "Total: X" do `project-people-group-picker-dialog.tsx`)
    e `resetPageDeps` opcional (pros 2 pickers que filtram por `domain`
    - `action-people-participation-picker-dialog.tsx` e
    `people-group-people-picker-dialog.tsx`) quando a Tarefa E4 for
    refeita de verdade.

  O teste visual real da Tarefa E3 (2026-12-06) trouxe feedback do
  usuário que **redefine o padrão de picker** - não é só um bug, é um
  novo requisito pra todos os `*-picker-dialog.tsx` de pessoa:

  **Padrão novo de "picker de pessoa" (pedido do usuário, 2026-12-06):**
  1. Painel de busca igual ao do typeview - busca + filtro completo +
     paginação (não só uma `SearchBar` de texto simples).
  2. Tabela sempre com foto, nome, tipo, idade e grupo.
  3. Filtro por todos os campos (não só texto livre).
  4. Seleção com checkbox à esquerda + checkbox de "selecionar todos"
     no cabeçalho (mesmo com pickers que hoje só pegam 1 pessoa por
     vez - dá pra chamar `onPick` em loop, como `handleBulkAdd` já faz
     em `people-group-people-picker-dialog.tsx`).

  **Achado que virou mudança de backend:** o item 2 (coluna "Grupo")
  não dava pra fazer só no frontend - `GET /people` nunca retornou os
  grupos da pessoa (confirmado no tipo `ApiPerson` e no módulo People
  do backend; só o módulo People-Groups sabe quem está em qual grupo,
  pelo lado inverso). Perguntei ao usuário, que pediu pra fazer a
  mudança de backend agora:
  - `backend/src/modules/people/people.service.ts` - `findAll` passou
    a incluir `peopleGroupParticipations` (filtradas por `isActive:
    true, deletedAt: null`, mesma convenção já usada em
    `people-groups.service.ts`) com `select` até `peopleGroup.name`
    (sem bare `include`, respeitando a regra de nunca vazar campo
    sensível); `mapPerson` passou a devolver `peopleGroups: string[]`
    a partir disso. Mudança aditiva, sem migration (o relacionamento
    já existia no schema).
  - `frontend/src/modules/people/api/types/people.ts` - `ApiPerson`
    ganhou `peopleGroups?: string[]`.

  **Piloto redesenhado:** `case-people-picker-dialog.tsx` reescrito do
  zero no novo padrão - `SearchBar` com `facets`/`leftSlot`
  (`PaginationCompact`, Bloco B)/`rightSlot` (`SearchPanelMenu` +
  `peopleSearchView`, filtro completo igual à tela de Pessoas);
  colunas `select` (checkbox + "selecionar todos" no header),
  `PersonIdentityCell` (foto+nome+tipo), Idade, Grupo; seleção múltipla
  com footer "Selecionados: N" + "Adicionar (N)" (chama `onPick` em
  loop, sem mudar o contrato da prop existente). Rodapé `PaginationBar`
  removido - só o `PaginationCompact` do painel, igual ao padrão que
  já fechamos no Bloco B pras telas de lista.

  Reaproveitamento em vez de nova duplicação: `serializePeopleDomain`
  (conversão de `Domain` pro formato `AdvancedFilter[]` que `/people`
  espera) já existia duplicada 2x antes desta sessão
  (`people-group-people-picker-dialog.tsx` e
  `web-client/data-provider/rest/people.ts`) - em vez de duplicar uma
  3ª vez, exportei a versão de `data-provider/rest/people.ts` (import
  de `modules/` → `web-client/data-provider/rest/` é a direção
  permitida pela regra do `AGENTS.md`) e o picker importa de lá.

  Generalização trazida de volta pro hook da Tarefa E2:
  `resetPageDeps` (removida no revert da Tarefa E4, precisa de novo
  agora que este piloto filtra por `domain`) - `totalCount` não foi
  trazida de volta, não tem uso neste piloto.

  **Evidência:** `cd backend && npx tsc --noEmit -p tsconfig.build.json`
  → 0 erros; `npx eslint src/modules/people/people.service.ts` → 20
  problemas, todos pré-existentes (confirmado por contagem antes/depois
  da mudança); `npm test -- people` → 4 suites, 15 testes, todos
  passando; `npm run build` → sucesso. `cd frontend && npx tsc
  --noEmit` → 0 erros; `npx eslint
  src/modules/cases/features/detail/ui/case-people-picker-dialog.tsx
  src/web-client/hooks/useEntityPickerSearch.ts
  src/web-client/data-provider/rest/people.ts` → 1 problema, mesma
  categoria pré-existente de sempre; `npm run build` → sucesso.

  **Teste visual real confirmado pelo usuário em 2026-12-06** - 4
  ajustes pedidos depois do primeiro teste (seletor de tamanho de
  página, contagem total, e o novo fluxo de filtro do Bloco D inteiro,
  motivado por este teste) já corrigidos e confirmados numa segunda
  rodada ("Bom!"). **Decisão do usuário:** pausar aqui por hora em vez
  de já espalhar pros outros 10 pickers - rollout registrado em
  `docs/backlog.md` ("Padrão novo de picker de pessoa (Bloco E) só
  aplicado no piloto, rollout pausado") com gatilho pra quando alguém
  tocar de novo num desses arquivos ou pedir explicitamente pra
  continuar. Filtro por "Grupo" também registrado separadamente lá
  (precisa de mais uma mudança de backend, decisão de quando fazer
  também adiada pelo usuário).
- **Tarefa E5 (habilita a Tarefa D4):** depois que um picker de uma
  entidade está consolidado (ex.: pessoa), ele pode ser aberto em "modo
  filtro" (1 seleção, devolve o valor em vez de vincular) — pequeno
  ajuste de prop (`mode: "link" | "filter-value"`) no componente já
  migrado, não um componente novo.

**Rollout retomado em 2026-12-09** (pedido do usuário - "quero fechar
essas pendências") - 3 dos 10 pickers restantes migrados pro padrão do
piloto, com um refinamento confirmado nesta rodada:

- `attendance-professional-picker-dialog.tsx` (Selecionar profissional
  responsável): ganhou `SearchBar`/`SearchPanelMenu`/`PaginationCompact`
  e colunas foto/nome/tipo/idade/grupo, **mas manteve seleção única**
  (clicar "Selecionar" por linha, sem checkbox) - decisão explícita do
  usuário (perguntado antes de implementar): o atendimento só tem **1**
  profissional responsável (`professionalId` é campo único, não uma
  lista), então checkbox + "selecionar todos" não teria sentido
  funcional aqui. **Esse é o critério pra decidir checkbox vs. seleção
  única em qualquer picker futuro:** se o destino aceita múltiplos
  valores, checkbox; se é um campo escalar único, seleção direta por
  linha.
- `attendance-people-picker-dialog.tsx` (3 papéis: Principal/
  Secundário/Familiar) e `occurrence-people-picker-dialog.tsx` (2
  papéis: Envolvido/Testemunha): **padrão novo pra picker com múltiplos
  papéis possíveis** - checkbox + "selecionar todos" (igual ao piloto),
  e os botões de papel saíram da linha da tabela (1 clique = 1 pessoa
  com 1 papel) e foram pro footer do diálogo, só aparecendo quando
  `selected.length > 0`: marca quantas pessoas quiser, depois clica no
  papel desejado uma vez só, que aplica aquele papel a todas as
  selecionadas (loop de `onPick(person, role)`, mesmo contrato de prop
  de antes).
- Foto abre perfil: já funcionava de graça via `PersonIdentityCell`
  (`PersonIdentityAvatarTrigger` já tem `stopPropagation`+
  `data-row-click-ignore` pra não disputar com o clique de seleção da
  linha) - nenhuma mudança precisou ser feita pra isso.

**Evidência:** `cd frontend && npx tsc --noEmit` → 0 erros; `npx eslint`
nos 2 arquivos convertidos pra checkbox → 1 erro cada, mesma categoria
`react-hooks/set-state-in-effect` já presente no piloto
(`case-people-picker-dialog.tsx`, confirmado por lint direto nele - não
é regressão); `npm run build` → sucesso.

**Rollout concluído em 2026-12-09** - os 7 pickers restantes migrados na
mesma sessão:

- **`project-team-picker-dialog.tsx`** e **`action-people-participation-picker-dialog.tsx`**:
  já tinham checkbox multi-select; ganharam `SearchBar`/`SearchPanelMenu`/
  `PaginationCompact` + colunas idade/grupo. O papel (6 opções em
  `ACTION_PEOPLE_PARTICIPATION_ROLE_OPTIONS`) continua em `Select` - a
  lista é grande demais pra virar botões de footer (esse padrão só faz
  sentido pra 2-3 opções, como Atendimento/Ocorrência). No
  `action-people-participation`, migrado pra `useEntityPickerSearch`
  (antes tinha paginação manual sem `totalCount`); o botão "Adicionar"
  por linha (pick imediato de 1) saiu - agora só checkbox + "Adicionar
  selecionados" em lote, consistente com o resto.
- **`team-member-picker-dialog.tsx`** (2 abas, Equipe do Projeto/Buscar
  pessoa): só a aba "Buscar pessoa" ganhou o padrão completo (filtro +
  paginação compacta); a aba "Equipe do Projeto" continua com filtro de
  texto local simples (lista já curta e escopada ao projeto, sem
  paginação server-side pra isso). Colunas Idade/Grupo adicionadas nas
  2 abas - na aba "Equipe", `listProjectTeamParticipations` não traz
  `birthDate` da pessoa (só a busca livre traz), então Idade mostra
  "-" ali - limitação real de dados, não bug.
- **`people-group-people-picker-dialog.tsx`**: já tinha
  `domain`/`SearchPanelMenu`/checkbox/idade; ganhou `PaginationCompact`
  (era `PaginationBar`), coluna Grupo, e passou a reaproveitar
  `serializePeopleDomain` de `data-provider/rest/people.ts` em vez de
  uma 4ª cópia local da mesma função (`toFilterValue`/
  `mapDomainOperatorToAdvancedFilter`/`serializePeopleDomain` duplicados
  - removidos).
- **`project-people-group-picker-dialog.tsx`** (entidade `PeopleGroup`,
  não pessoa): `PaginationBar`→`PaginationCompact` via
  `useEntityPickerSearch`, botão de pick imediato por linha removido
  (só checkbox + "Vincular" em lote). **Sem `SearchPanelMenu`/filtro por
  campo** - decisão deliberada: `listPeopleGroups` só aceita parâmetros
  escalares fixos (`groupType`/`category`/`isActive`...), não um filtro
  genérico por `Domain` como `listPeople`, e o próprio data-provider
  REST de people-groups (`searchPeopleGroups`) nem repassa `domain` pra
  API hoje - adicionar o menu de filtro aqui pareceria funcionar mas não
  filtraria nada. Registrado em `docs/backlog.md`.
- **`referral-destination-picker-dialog.tsx`** e **`case-picker-dialog.tsx`**
  (entidades não-pessoa, dataset pequeno carregado todo com `all: true`,
  escolha de 1 valor só - não é lista pra selecionar em lote): troca
  minima, só o `Input` de busca virou o componente `SearchBar`
  compartilhado (consistência visual), com contagem total ao lado.
  Sem paginação (não existe, já carrega tudo) e sem checkbox (seleção
  única já é o comportamento correto aqui - escolher 1 rede/1 caso pra
  vincular).

**Evidência (rollout completo):** `cd frontend && npx tsc --noEmit` →
0 erros em cada etapa; `npx eslint` nos 9 arquivos tocados → só a mesma
categoria pré-existente `react-hooks/set-state-in-effect` (confirmada
contra o piloto e, nos 2 últimos, contra as mesmas linhas antes da
edição), nenhum problema novo; `npm run build` → sucesso em cada etapa.

**Os 11 `*-picker-dialog.tsx` de pessoa/vínculo da Parte 2 estão todos
no padrão novo.** Pendente: teste manual real do usuário em cada um
(mesma disciplina das rodadas anteriores - confirmar antes de assumir
"feito").

### Bloco F — `GraphView`: corrigir bugs reais + preparar pra mais módulos

**✅ F1/F2/F3/F4 feitas, testadas manualmente (2 rodadas de ajuste) e
confirmadas pelo usuário em 2026-12-06, módulo `people` ("Ficou muito
bom!"). F5/F6 não entraram nesta rodada — ninguém pediu, ficam como
estavam no plano (ver Parte 3, item 9).**

Achados do teste real (2026-12-06), já corrigidos:

- CSV e corte/"Outros" confirmados OK pelo usuário.
- **PNG exportado com fonte diferente da tela e sem título** — causa:
  o `<svg>` clonado pra gerar o PNG é carregado isolado (via
  `<img>`/canvas), sem herdar o `font-family` do documento original,
  caindo na fonte genérica (serifada) do navegador. Corrigido em
  `GraphView.tsx` (`downloadPng`): `font-family` computado é copiado
  pro elemento raiz do clone (cascateia via CSS pra todo `<text>`
  interno sem a propriedade própria). Título também não existia no PNG
  (só no relatório HTML) — `GraphView` ganhou props novas `title?` (cai
  pra `downloadFileName` quando omitida — zero call site precisou
  mudar) e `subtitle?` (opcional, sem efeito se omitida); `downloadPng`
  agora desenha um cabeçalho (título + subtítulo) no canvas antes do
  gráfico, e `openReportWindow` ganhou a mesma linha de subtítulo.
  Módulo `people` não tinha `downloadFileName` configurado (caía no
  literal "grafico") — corrigido pra `"Pessoas"`
  (`people-module-contract.tsx`); `people-list-module-client-page.tsx`
  passa `subtitle` com um resumo legível do filtro ativo (busca +
  condições do domínio, reaproveitando `queryFacets` que o `SearchBar`
  já calculava) — os outros 14 módulos ganham só o título automático
  (via `downloadFileName`), sem subtítulo (não pedido, não implementado
  pra eles).
- **Pedido de padronização: gráfico de categoria única (1 métrica, ex.:
  contagem por Tag) deveria ficar tão rico visualmente quanto o de
  série-por-tempo (cada coluna com cor própria, legenda, rótulo com
  nome da categoria + valor)** — confirmado que o motivo da diferença
  era estrutural: `buildTimeSeriesModel` já gera 1 série por categoria
  (cor + legenda + rótulo automáticos), mas `buildCategorySeriesModel`
  sempre colapsava tudo numa única série "value" (1 cor só, sem
  legenda). Corrigido tornando esse visual o padrão: `BarChartView`/
  `HorizontalBarChartView` ganharam `colorByCategory?`/
  `categoryColors?` — quando há 1 série só e o tipo é barra (vertical
  ou horizontal), cada barra ganha uma cor do mesmo palette de 10 cores
  do F4 (via `<Cell>`, mesma técnica do gráfico de pizza) em vez de
  cor única; o rótulo acima da barra passa a mostrar o nome da
  categoria junto do valor (antes só o valor); `GraphView.tsx` monta a
  legenda a partir das categorias nesse caso (mesma lógica já usada pra
  pizza). Pizza/donut e gráficos com métrica múltipla (que já tinham
  cor+legenda por série) não mudam.
- Checkpoint desta rodada: `tsc --noEmit` 0 erros; `eslint` nos
  arquivos tocados → só os mesmos erros pré-existentes de baseline
  (`resolveCssColorToRgb`, `react-hooks/set-state-in-effect`), nenhum
  novo; `npm run build` sucesso.

**2ª rodada de teste real (mesmo dia) trouxe 2 ajustes, já corrigidos:**

- **Rótulo errado em cada barra ("Contagem" repetido).** Causa: pra
  mostrar o nome da categoria acima da barra colorida (tentativa
  inicial), o código dependia do `payload` que o `LabelList` do
  recharts injeta no componente de `content` - na prática esse
  `payload` não chega de forma confiável nesse ponto, então sempre
  caía no fallback (rótulo da métrica, ex. "Contagem", repetido em
  toda barra). Corrigido removendo essa tentativa: como o nome da
  categoria já aparece no eixo X embaixo de cada barra, o rótulo acima
  volta a mostrar só o valor (comportamento de antes, sem a cor por
  categoria) - `BarChartView.tsx`, `showSeriesLabel` não força mais
  `true` pra esse caso.
- **PNG precisava descrever a análise/agrupamento/filtro feito e ter
  legenda.** `GraphViewModel` ganhou `metricLabel: string` (a mesma
  descrição "Contagem"/"Soma de Idade" etc. que já existia por dentro
  de `graph-builder.ts`, agora exposta); `people-list-module-client-page.tsx`
  monta o `subtitle` do `GraphView` como
  `"Análise: <métrica> por <agrupamento> — Filtro: <resumo do filtro ou
  "Nenhum filtro ativo">"` (reaproveita `queryFacets`, que o `SearchBar`
  já calculava). Legenda: antes só existia como `<div>` HTML fora do
  SVG (não entrava no PNG, que só captura o `<svg>` do gráfico);
  `downloadPng` (`GraphView.tsx`) agora mede e desenha as mesmas
  `legendItems` direto no `canvas` (cor + texto, quebrando linha quando
  não cabe na largura), numa faixa abaixo do gráfico, antes de gerar o
  PNG final - mesmas informações, 2 lugares (tela via `ChartLegend`,
  export via `canvas`).
- Checkpoint desta 2ª rodada: `tsc --noEmit` 0 erros (precisou mover
  `isPie`/`isSingleCategorySeries`/`pieColors`/`legendItems` pra antes
  de `downloadPng` no arquivo, já que o TS acusa variável usada antes
  de declarada mesmo dentro de um `useCallback` cujo corpo só executa
  depois); `eslint` nos arquivos tocados → só os mesmos erros
  pré-existentes de baseline, nenhum novo; `npm run build` sucesso.
- **Confirmado pelo usuário** ("Ficou muito bom!") — único ajuste
  restante: faltava padding entre o cabeçalho (título/subtítulo) e o
  gráfico no PNG exportado (gráfico encostando no texto). Corrigido
  aumentando `headerHeight` (`GraphView.tsx`, `downloadPng`) de 34/58
  pra 46/70px (sem subtítulo/com subtítulo) - só a constante, sem
  mudar a lógica de desenho. `tsc --noEmit` 0 erros; mudança pontual
  de 2 números, sem necessidade de novo `eslint`/`build` completo.

**Bloco F encerrado em 2026-12-06.** F5/F6 e o rollout de `GraphView`
pros 7 módulos que não têm hoje continuam em aberto (Parte 3, item 9 -
"por último, maior esforço relativo por módulo"), sem pedido do
usuário até agora.

Evidência da rodada anterior (F1-F4, antes do teste real):

- **F1 (corte antes de ordenar por métrica) + F2 (bucket "Outros")**:
  `graph-builder.ts` → `buildCategorySeriesModel` agora finaliza o
  valor de cada categoria primeiro, ordena por valor desc, corta em
  `maxGroups` (padrão 24), e soma o que foi cortado numa entrada
  `Outros (N)` usando um merge correto dos acumuladores brutos (não dos
  valores já finalizados — importante pra `avg`/`min`/`max`/
  `distinct_count`, onde somar valores finalizados daria resultado
  errado). Função morta `compareGraphSortValues` removida.
- **F3 (cabeçalho "x" no CSV/relatório)**: `GraphViewModel` ganhou
  `xLabel: string` (preenchido com `groupField.label`/`timeField.label`
  em `graph-builder.ts`); `GraphView.tsx` recebe `xLabel?` como prop
  nova, com fallback pra "Categoria", e usa esse valor (escapado em
  `openReportWindow`) no lugar do literal `"x"` em `downloadCsv` e no
  relatório HTML. Prop `xLabel={graphModel.xLabel}` adicionada nos 15
  call-sites de `<GraphView>` (confirmado via grep: exatamente 15
  arquivos, igual o total de usos existente).
- **F4 (paleta curta + sem legenda)**: `globals.css` ganhou
  `--chart-6` a `--chart-10` (light + dark, hues espalhados — os 5
  originais estavam todos entre 200-260°) + os mapeamentos
  `--color-chart-6..10` no bloco `@theme inline`; `DEFAULT_COLOR_TOKENS`
  (`graph-builder.ts`) e `pieColors` (`GraphView.tsx`) passam de 5 pra
  10 cores; componente novo `ChartLegend.tsx` (não renderiza nada com
  <2 itens) exportado em `charts/index.ts` e montado em `GraphView.tsx`
  logo depois do `ChartContainer`.
- Checkpoint: `tsc --noEmit` 0 erros; `eslint` nos arquivos tocados →
  só erros pré-existentes confirmados via baseline (`resolveCssColorToRgb`
  em `GraphView.tsx`, `react-hooks/set-state-in-effect` nos 15
  call-sites — mesmo padrão repetido em toda tela de lista do projeto,
  nenhum na linha nova de `xLabel`); `npm run build` sucesso.
- **Pendente:** teste manual real no navegador, módulo `people`, com
  mais de 10 grupos/categorias reais pra ver o corte + "Outros" + 10
  cores + legenda ao mesmo tempo.

Pesquisa confirmou que o `GraphView` é bem mais capaz do que parecia
(suporta `count/sum/avg/min/max/distinct_count`, não só contagem; já
busca dataset completo via `all: true` em todos os 16 módulos que o
usam, correção de rodada anterior confirmada ainda válida) — os
problemas são bugs e limitações pontuais, não a base.

**Bugs reais (corrigir sempre, baixo risco):**

- **Tarefa F1 — corte de `maxGroups` na ordem errada.**
  `graph-builder.ts` (`buildCategorySeriesModel`) corta em `maxGroups`
  **depois** de ordenar por valor do campo (alfabético), não pelo
  tamanho da métrica — com `maxGroups: 8` (padrão da maioria dos
  contratos) e mais de 8 categorias, mostra as 8 primeiras em ordem
  alfabética, não as 8 maiores. Trocar pra ordenar por métrica desc
  antes de cortar (mesmo critério que `buildTimeSeriesModel` já usa
  certo).
- **Tarefa F2 — bucket "Outros".** Depois do F1, adicionar uma barra/
  fatia "Outros" somando o que foi cortado, em vez de só desaparecer
  sem indicação.
- **Tarefa F3 — cabeçalho "x" no CSV/relatório exportado.**
  `downloadCsv`/`openReportWindow` usam `xKey` literal (sempre a string
  `"x"`) como nome da 1ª coluna, em vez do label do campo de
  agrupamento (ex. "Status"). Trocar pelo label real.
- **Tarefa F4 — paleta de cores curta.** Só 5 tokens (`--chart-1..5`)
  cíclicos tanto pra pizza quanto pra série temporal — com `maxGroups`
  de 6-8 (padrão de vários contratos), a 6ª/7ª/8ª série repete cor da
  1ª/2ª/3ª, sem legenda pra desambiguar. Ampliar a paleta (reaproveitar
  mais tokens do design system ou gerar variação de luminosidade dos 5
  existentes) e **adicionar um `ChartLegend`** (não existe nenhum hoje,
  confirmado por grep) nos gráficos com mais de 1 série/categoria.

**Melhorias de usabilidade (médio esforço, decisão própria de
prioridade):**

- **Tarefa F5:** esclarecer o caminho duplo de "campo de data" — hoje
  um campo `date` pode virar `groupBy` direto (bucket fixo em "dia",
  sem UI pra mudar) OU virar `timeField` (com seletor de granularidade
  Dia/Semana/Mês/Trimestre/Ano). Decisão própria: quando o campo
  escolhido como `groupBy` for tipo `date`, mostrar o mesmo seletor de
  granularidade do `timeField` em vez de ficar fixo em "dia" — unifica
  os dois caminhos em 1 só.
- **Tarefa F6:** altura do gráfico adaptar ao volume de dados pra
  todos os tipos (hoje só `bar_horizontal` cresce com a quantidade de
  categorias; bar/line/area vertical ficam numa altura fixa de 520px
  sempre).

**Fora do escopo desta rodada (maior, registrar como ideia, não
tarefa):**

- Tabela cruzada/pivot (2 dimensões categóricas, ex. Status × Tipo) —
  não existe hoje (só dimensão × tempo). É um tipo de visualização novo
  (matriz, não gráfico), esforço de desenho maior — **registrar em
  `docs/backlog.md`** com gatilho "se um usuário pedir comparar 2
  campos ao mesmo tempo", não entra nas tarefas finitas desta rodada.
- Gráfico de barras empilhadas (`stackId`) e scatter/bubble — mesma
  lógica, registrar como ideia, não tarefa agora.
- Levar `GraphView` pros 7 módulos que não têm hoje (`cases`, `eixos`,
  `occurrences`, `pendencias`, `percursos`, `salas`, `trilhas`) — isso
  **é** uma tarefa pequena e finita por módulo (só configurar
  `GraphBuilderConfig` reaproveitando os campos que já existem em
  `fields`/`groupBy` daquele módulo), entra na matriz da Parte 2, não
  fica de fora.

**Critério de teste:** num módulo com >8 categorias reais, confirmar
que o gráfico mostra as 8 maiores (não as 8 primeiras em ordem
alfabética) + uma barra "Outros"; exportar CSV e confirmar que o
cabeçalho da 1ª coluna é o nome do campo, não "x"; gráfico com 6+
séries mostra legenda e cores sem repetir.

### Bloco G — Telas de administração (Tenant, Perfil, Permissões/Papéis)

(Mesmo conteúdo do Bloco "Fase 5" do plano anterior — sem mudança,
repetido aqui só pra manter a lista de blocos completa num lugar.)

- **Tarefa G1:** `sideSlot` de Tenant/Role/User Detail — esconder
  Histórico/Contexto (`tabOrder={["activity"]}`, mesmo padrão já usado
  em Attendance), já que não há schema de Tag/Anexo pra essas
  entidades ainda. Registrar schema novo como gatilho futuro, não
  assumir que vale a pena sem pedido real.
- **Tarefa G2:** migrar as 3 seções de `features/profile/` pro
  vocabulário visual padrão (`ModuleSurface`, abas canônicas em vez de
  `DropdownMenu` customizado) — mais importante: `AccessLogsPanel` pro
  padrão `RecordListHost`/`PaginationBar`/`SearchPanel` (hoje busca
  solta + botões "Anterior"/"Próxima" feitos à mão).
- **Tarefa G3:** matriz de permissão (`AdminPermissionMatrix`) —
  `sticky top-0` no cabeçalho, campo de busca por nome de módulo
  (filtra linhas), botões "marcar/desmarcar tudo" por coluna de ação.
  Comparação papel×papel fica de fora (registrar em `docs/backlog.md`,
  gatilho "se um admin reportar dificuldade real de comparar papéis").

---

## Parte 2 — Matriz tela por tela

Cada célula é uma tarefa pequena e finita: "aplicar o Bloco X nesta
tela". `—` = não se aplica (ex. admin não tem picker de pessoa).
Ordem das colunas = ordem de dependência (A antes de B, E antes de D).

| Tela | A: hook paginação | B: paginação no painel | C: filtro (automático, 1 edição global) | D: filtro por campo | E: picker consolidado | F: GraphView | G: admin |
| --- | --- | --- | --- | --- | --- | --- | --- |
| people (lista) | ✅ | ✅ | ✅ | ✅ | — | já tem (bug-fix) | — |
| people-groups (lista) | ✅ | ✅ | ✅ | ✅ | ✅ (`people-group-people-picker-dialog`) | já tem (bug-fix) | — |
| programs (lista) | ✅ | ✅ | ✅ | ✅ | — | já tem (bug-fix) | — |
| projects (lista) | ✅ | ✅ | ✅ | ✅ | ✅ (`project-team-picker-dialog`, `project-people-group-picker-dialog`) | já tem (bug-fix) | — |
| actions/Oficinas (lista) | ✅ | ✅ | ✅ | ✅ | ✅ (`action-people-participation-picker-dialog`, `team-member-picker-dialog`) | já tem (bug-fix) | — |
| eixos (lista) | ✅ (**piloto A/B/D**) | ✅ (**piloto**) | ✅ | ✅ (**piloto**) | — | novo (rollout F) | — |
| percursos (lista) | ✅ | ✅ | ✅ | ✅ | — | novo (rollout F) | — |
| salas (lista) | ✅ | ✅ | ✅ | ✅ | — | novo (rollout F) | — |
| trilhas (lista) | ✅ | ✅ | ✅ | ✅ | — | novo (rollout F) | — |
| occurrences (lista) | ✅ | ✅ | ✅ | ✅ | ✅ (`occurrence-people-picker-dialog`) | novo (rollout F) | — |
| attendances (lista) | ✅ | ✅ | ✅ | ✅ | ✅ (`attendance-people-picker-dialog`, `attendance-professional-picker-dialog`) | — (já tem, confirmar config) | — |
| referrals (lista) | ✅ | ✅ | ✅ | ✅ | ✅ (`referral-destination-picker-dialog`) | já tem (bug-fix) | — |
| cases (lista) | ✅ | ✅ | ✅ | ✅ | ✅ (`case-people-picker-dialog` **piloto E**, `case-picker-dialog`) | novo (rollout F) | — |
| pendencias (lista) | ✅ | ✅ | ✅ | ✅ | — | novo (rollout F) | — |
| pantry: estoque/doadores/histórico (3 telas) | ✅ | ✅ | ✅ | ✅ | — | já tem (bug-fix) | — |
| deposit: estoque/doadores/histórico (3 telas) | ✅ | ✅ | ✅ | ✅ | — | já tem (bug-fix) | — |
| tasks (lista) | ✅ | ✅ | ✅ | ✅ | — | já tem (bug-fix) | — |
| admin: usuários/papéis/permissões/auditoria (4 telas) | ✅ | ✅ | ✅ | ✅ | — | já tem (bug-fix) | ✅ |
| admin: Tenant/Role/User Detail | — | — | — | — | — | — | ✅ (G1) |
| Perfil de usuário | — | — | — | — | — | — | ✅ (G2) |
| Matriz de permissão (dialog) | — | — | — | — | — | — | ✅ (G3) |

**Como ler esta matriz:** ✅ = tarefa a fazer nesta tela quando o bloco
correspondente estiver pronto; "já tem (bug-fix)" = a tela já usa
`GraphView`, só precisa herdar as correções do Bloco F (automático, sem
trabalho por tela, já que são bugs no componente compartilhado);
"novo (rollout F)" = tela ainda não tem `GraphView`, precisa de
configuração nova (`GraphBuilderConfig` + campos) — tarefa pequena,
mas específica por módulo, não automática.

---

## Parte 3 — Ordem de execução sugerida

1. **Bloco C** primeiro (menor risco, maior alcance — 1 arquivo
   conserta a aparência em todas as telas de uma vez, sem rollout
   nenhum).
2. **Bloco A** (pré-requisito barato de B e parte de E).
3. **Bloco E** até o piloto (Tarefa E3) — precisa estar de pé antes do
   Bloco D cobrir campos de referência (Tarefa D4).
4. **Bloco D** (D1-D3, sem D4) com piloto em `eixos`/`percursos` — a
   peça mais visível/nova pro usuário, vale mostrar resultado rápido.
5. **Bloco B** com piloto em `eixos` (pode acontecer em paralelo ao
   Bloco D, telas diferentes do mesmo módulo piloto).
6. **Bloco F**, itens F1-F4 (bugs, baixo risco, qualquer ordem em
   relação aos anteriores — são isolados em `graph-builder.ts`).
7. Rollout em lote: Bloco A/B/D pro resto da matriz da Parte 2, Bloco E
   pro resto dos 11 pickers, Tarefa D4 liberada módulo por módulo
   conforme o picker daquela entidade for migrado.
8. **Bloco G** (admin) — independente, pode entrar em qualquer ponto,
   inclusive em paralelo às fases acima, por ser outro conjunto de
   arquivos.
9. F5/F6 e o rollout de `GraphView` pros módulos que não têm (Parte 2,
   coluna F "novo") — por último, são os itens de maior esforço
   relativo por módulo.

Cada passo acima é testável sozinho (`tsc`/`eslint`/`build` +
confirmação visual) antes de avançar pro próximo — nenhum passo exige
os posteriores para ser considerado "feito".

---

## Itens que nasceram desta pesquisa e vão pro `docs/backlog.md` (fora deste plano)

- Endpoint de valores distintos por campo (`GET /<modulo>/distinct-values?field=`)
  pra Select de tag/valor cobrir o tenant inteiro, não só a página
  carregada — gatilho: reclamação real de valor "sumido" na sugestão.
- Tabela cruzada (pivot) e gráfico de barras empilhadas no `GraphView`
  — gatilho: pedido de comparar 2 campos ao mesmo tempo.
- Comparação papel×papel na matriz de permissão — gatilho: dificuldade
  real reportada por um admin.
- 3 catálogos de campo por módulo hoje coexistem sem se espelhar
  (`SearchViewDefinition.fields`, `SearchViewDefinition.groupBy`,
  `GraphBuilderConfig.fields`) — ex.: `projects.ts` tem `program.name`
  em `groupBy` mas não em `fields`. Unificar os 3 num catálogo só por
  módulo é uma refatoração maior, fora do escopo de "pequenas tarefas"
  desta rodada — registrar como ideia de consolidação futura, não
  tarefa agora (cada bloco acima já funciona reaproveitando o catálogo
  que já existe pra cada propósito, sem precisar da unificação).
