# Backlog

Tudo que foi adiado, sempre com o gatilho que o traz de volta. Nada é
adiado sem gatilho. Formato do Alicerce.

## Infraestrutura / repositório

- **Node local é v26.1.0**, fora da faixa `>=22 <23` dos dois
  `package.json` (`engines`). O frontend já avisa com `EBADENGINE` no
  `npm ci`. Tudo funciona nesta máquina mesmo assim, mas não é a versão
  que vai rodar no Railway.
  **Resolvido em 2026-11-13 (lado do build):** `backend/Dockerfile` e
  `frontend/Dockerfile` já usam `node:22-alpine` em todos os estágios,
  `.github/workflows/ci.yml` já roda com `node-version: "22"` nos dois
  jobs, e existe `.nvmrc` (`22`) em `backend/` e `frontend/` — nada
  precisou mudar, já estava certo. **Decisão do usuário:** não alinhar
  a máquina de desenvolvimento local agora (fica v26.1.0); revisitar
  por conta própria quando quiser, sem gatilho — não bloqueia nada.

- **`TRUST_PROXY_HOPS` está em 0 (nenhum proxy confiável) em todo
  lugar, inclusive nos `.env.example`.** Isso é seguro — ninguém
  consegue falsificar o IP visto por `rate-limit`/audit log via
  `X-Forwarded-For` —, mas também significa que todo IP registrado vai
  ser o do proxy do Railway, não o do cliente real, até esse valor ser
  ajustado. Confirmado manualmente (login real com `X-Forwarded-For`
  forjado): com `hops=0` o header é ignorado; com `hops=1` é respeitado
  — o mecanismo funciona, só falta saber o valor certo pra topologia
  real.
  **Gatilho:** quando o projeto Railway existir (Parte 4.1) e a
  topologia atrás do Cloudflare estiver decidida (DNS puro ou
  proxied/orange-cloud) — testar em staging com um cliente real e
  ajustar `TRUST_PROXY_HOPS` (provavelmente `1`) nas variáveis do
  Railway. Ver item 11 de `docs/auditoria-riscos.md`.

- **`npm audit` triado em 2026-11-11 (item 15 de `docs/auditoria-riscos.md`)
  — `npm audit fix` sem `--force` resolveu tudo que não exigia major**:
  backend 41 → 29 (as 2 críticas, `handlebars` e `proxy-addr`, foram
  embora); frontend 27 → 7, incluindo um RCE não-autenticado crítico no
  Next.js (16.1.6 → 16.4.6 — mesma major, só precisou de `--force` por o
  `package.json` fixar a versão exata; perguntei antes de aplicar).
  O que sobrou, tudo exigindo major (proibido antes da Parte 5) ou sem
  fix publicado ainda:
  - **Backend:** `nodemailer` (alta, direto, `7.x`→`10.5.0`) — era o único
    desses que roda em produção (envio de e-mail). **Resolvido em
    2026-11-13 por remoção, não upgrade:** `EmailService` trocou SMTP
    genérico (`nodemailer`) pelo SDK oficial do Resend (decisão do
    usuário), então `nodemailer` foi desinstalado — o problema deixou de
    existir em vez de precisar de upgrade. Os que sobram são só
    devDependencies (`jest`→`29.7.0`, na direção errada — bug do
    resolvedor do npm, não uma versão real mais nova —, `@nestjs/cli`→
    `12.0.12`, `ts-jest`→`25.5.1`).
  - **Backend e frontend:** o cluster `typescript-eslint`/
    `@typescript-eslint/*` aparece como "corrigível", mas a versão
    corrigida (`>8.72.2`) só existe como alpha (`8.72.3-alpha.*`) — não
    tem release estável ainda pra instalar.
  **Gatilho:** `jest`/`@nestjs/cli`/`ts-jest` — Parte 5 (majors).
  `typescript-eslint` — rodar `npm audit` de novo depois que uma versão
  estável `>8.72.2` for publicada.

- **O upgrade do `eslint-config-next` pra `16.4.6` (item acima) trouxe
  uma versão mais nova do `eslint-plugin-react-hooks`, com regras novas
  de segurança do React Compiler — e o frontend já tem
  `reactCompiler: true` no `next.config.ts`. `npx eslint src` foi de 0
  pra 213 problemas em 107 arquivos**, todos nessas 4 regras novas
  (nenhuma é erro de digitação nem quebra o build — `tsc`, `next build`
  e um teste manual real com os dois servidores de pé continuam
  passando):
  `react-hooks/set-state-in-effect` (181), `react-hooks/preserve-manual-memoization`
  (27), `react-hooks/refs` (3), `react-hooks/immutability` (2).
  **Gatilho:** Parte 2 (mesmo padrão da dívida de lint do backend: medir,
  não deixar crescer, zerar com calma) — ou antes de qualquer trabalho
  real de adoção do React Compiler, já que são exatamente os padrões que
  o compiler não otimiza/pode quebrar.

## Dívida de lint (backend)

- **469 problemas de lint reais** depois do commit de formatação (medição
  de 2026-11-05): 170 `no-unsafe-assignment`, 133 `no-unsafe-member-access`,
  80 `no-unsafe-return`, 20 `no-unsafe-call`, 17 `no-empty-object-type`, 15
  `no-unnecessary-type-assertion`, 14 `no-unsafe-argument`, 11
  `no-unused-vars`, 7 `no-base-to-string`, 1 `require-await`, 1
  `no-floating-promises`.
  **Gatilho:** Parte 2, item "Lint do backend: medir de novo com o client
  gerado. Corrigir os erros que são bug real." Meta: não aumentar o total
  enquanto não for zerado.

- **`npm run lint` do backend tenta lintar `test/**/*.ts`, mas
  `tsconfig.json` exclui `test` do projeto** (`exclude: [..., "test",
  ...]`). Como o ESLint usa `projectService: true`
  (`eslint.config.mjs:26`), qualquer arquivo em `test/` que não esteja
  em nenhum tsconfig (hoje, os dois specs e2e criados pelo item 6 da
  auditoria: `test/tenant-isolation.e2e-spec.ts`,
  `test/support/tenant-isolation.setup.ts`) falha com "Parsing error:
  ... was not found by the project service" em vez de ser lintado —
  489 → 509 problemas reportados quando o `--fix` foi removido do
  script (2026-11-11) e isso ficou visível por não travar mais
  silenciosamente no fix automático. Achado durante a correção do item
  "separar `lint`/`lint:fix`" da Parte 2; não é regressão dessa
  correção, só ficou visível por ela.
  **Gatilho:** Parte 2, junto da próxima medição de lint do backend —
  decidir entre dar ao `test/` seu próprio tsconfig (como o
  `tsconfig-eslint` de outros projetos Nest) ou tirar `test` do glob do
  script `lint`, já que a cobertura real de `test/` hoje é só via
  `test:e2e`/`tsc` do Jest, não do ESLint.

## Arquivos

- **Excluir um registro de anexo (`deletePersonAttachment`,
  `deleteProgramAttachment`, etc., em pelo menos 7 módulos) só remove a
  linha do banco — o arquivo físico em `uploads/<categoria>/<tenantId>/`
  fica órfão pra sempre.** `StorageService.delete(categoria, tenantId,
  filename)` já existe (item 12 de `docs/auditoria-riscos.md`), só não
  está plugado nesses fluxos ainda; conectar os 7+ módulos é uma
  mudança maior que o escopo desse item.
  **Gatilho:** quando o espaço em disco dos uploads virar problema
  perceptível, ou ao implementar o driver R2 (Parte 4.2) — nesse ponto
  já vale revisar todos os pontos de exclusão de uma vez.

- **`npm run migrate:upload-keys` precisa rodar uma vez em qualquer
  ambiente que já tenha arquivos no formato antigo** (`categoria/arquivo`,
  sem `tenantId`) antes/junto do deploy desta mudança — hoje só existe
  localmente, nenhum ambiente real foi afetado. Depois de rodar uma vez
  num ambiente, rodar de novo não faz nada (idempotente).
  **Gatilho:** antes do primeiro deploy em staging/produção que inclua
  o commit da reorganização da chave física (item 3.2 do `PLAN.md`).

- **`migrate-upload-keys-to-tenant-scoped.js#migrateProjectActionPhotoPaths`
  está quebrado desde 2026-11-14** — a Fase R3 do redesenho de Grupos moveu
  `photoPaths` de `ProjectAction`/`Activity` para `ActionOccurrence`/
  `Meeting`, mas a função continua filtrando `activity.findMany({ where: {
  photoPaths: ... } })`, campo que não existe mais nesse model (vai falhar
  com erro do Prisma se rodar hoje). Achado incidentalmente durante o
  rename da Fase 1.0 (ver
  `docs/terceiro-gestor-plano-de-desenvolvimento-modulos-atendimento-e-projetos.md`),
  não corrigido ali porque exige decidir se a função deve migrar para
  `meeting.photoPaths` ou se já é redundante (o próprio objetivo dela —
  mover chave física pra `categoria/tenantId/arquivo` — já rodou com
  sucesso uma vez, por `ProjectAction.photoPaths`, antes da Fase R3 existir).
  **Gatilho:** o mesmo item acima — antes do próximo ambiente que precisar
  rodar `npm run migrate:upload-keys` com arquivos no formato antigo.

## Segurança / chaves

- **Rotação de `PII_MASTER_KEY` e `TOTP_ENCRYPTION_KEY`.**
  **Gatilho:** primeiro incidente de segurança, ou 12 meses em produção
  (o que vier primeiro).

## Escala

- **Rate limit e controle de refresh em memória do processo `api`.**
  **Gatilho:** precisar de uma 2ª réplica do `api` no Railway (ver Parte
  5.8 do plano — mover para Redis).

## Módulo people — família

- **Patrimônio da família (`HouseholdAsset`/`PersonAsset`) não tem
  nenhuma tela hoje.** O backend já expõe os 10 endpoints
  (`people.controller.ts`: `listHouseholdAssets`/`createHouseholdAsset`/
  `updateHouseholdAsset`/`removeHouseholdAsset`,
  `listPersonAssets`/`listHouseholdPersonAssets`/`createPersonAsset`/
  `updatePersonAsset`/`removePersonAsset`), mas a aba "Financeiro" do
  frontend (`people-financial`) só cobre renda/despesas/transferências —
  nenhum arquivo do módulo referencia `HouseholdAsset`/`PersonAsset`.
  Achado ao revisar por que endereço não tinha onde ser cadastrado
  (2026-11-12): existe uma implementação pronta e funcional
  (`family-assets-report.tsx`, em
  `frontend/src/modules/people/features/family-members/ui/`), só que
  nunca foi ligada a nenhuma rota — mesmo problema do item abaixo.
  **Gatilho:** quando o patrimônio da família for revisado como feature
  (fora do escopo desta sessão, que tratou só endereço).

- **`features/family-members/ui/` tem um cluster de componentes sem
  nenhum importador vivo**, sobras da versão anterior à migração da aba
  "Família" para o padrão canônico (tabela + formulário simples):
  `family-income-report.tsx`, `family-assets-report.tsx` (ver item
  acima), `family-relations-list.tsx` + `family-relations-section.tsx`
  (substituídos por `family-relations-panel.tsx` +
  `family-relation-detail-page.tsx`), `family-summary-sheet.tsx`,
  `family-preview.tsx`, `family-header-preview.tsx`. Mais dois arquivos
  de re-export que também não têm importador:
  `shared/ui/people-family-list.tsx` e
  `shared/ui/people-detail-family-preview.tsx`. `family-household-report.tsx`
  foi a exceção — sua lógica de busca de CEP foi reaproveitada ao tornar
  `person-address-section.tsx` editável (2026-11-12), mas o arquivo
  original continua intocado e sem importador.
  Confirmado por grep: zero ocorrências de cada nome de componente fora
  do próprio arquivo e dos outros arquivos do mesmo cluster morto.
  `tsc`/`npm run build` não pegam isso porque são módulos válidos, só
  não referenciados por nenhuma rota.
  **Gatilho:** ao decidir o destino do patrimônio (item acima) — nesse
  momento, decidir junto se algum desses componentes é reaproveitado
  (ex.: `family-income-report`/`family-summary-sheet` podem servir de
  base) ou se o cluster inteiro é removido.

## Arquitetura (Parte 5)

- **Revisar `ProjectFundingSource` para permitir boa gestão dos recursos
  do projeto.** Decisão do usuário em 2026-11-15, ao aprovar a Fase 1 do
  plano mestre: a modelagem atual (N fontes por projeto, cada uma só com
  `source`/`name`/`notes` livres) resolve o caso de "projeto com
  financiamento misto" descrito na dor de negócio, mas é uma primeira
  passada — não cobre valor orçado/recebido por fonte, prazo de
  prestação de contas, nem template de relatório por financiador (esse
  último já é o escopo da Fase 9 do plano mestre, que pode alimentar
  essa revisão). **Gatilho:** antes de qualquer tela de "prestação de
  contas"/relatório financeiro por fonte, ou quando uma instituição real
  pedir para registrar valores por convênio/edital.

- **Plataforma SCFV completa (Programas/Projetos/Atividades/Encontros +
  Atendimento Técnico + Encaminhamentos + Ocorrências + relatórios
  RMA/SISC).** Plano módulo a módulo, testável, em
  `docs/terceiro-gestor-plano-de-desenvolvimento-modulos-atendimento-e-projetos.md`
  (revisão de 2026-11-15 — plano mestre atual; substitui
  `docs/historico/plano-implementacao-scfv.md`,
  `docs/historico/especificacao-completa-saas-para-ongs-de-scfv.md` e
  `docs/historico/plano-reestruturacao-programas-projetos-atividades.md`,
  todos movidos para `docs/historico/` nesta revisão). 10 fases com
  dependências mapeadas (Fase 1.0 de rename de nomenclatura → Encontro/
  presença/avaliação por participante → presença diária derivada →
  recorrência/agenda anual → Ocorrência → Atendimento → Encaminhamento →
  Caso (agrupador) → relatórios por financiador). Decisões pendentes
  listadas no fim de cada fase do plano, com recomendação própria cada
  uma.
  **Gatilho:** início da Parte 5 (evolução de arquitetura), depois do
  go-live (Parte 4). Decisão do usuário em 2026-11-12/13: registrar e não
  iniciar agora. **Atualização 2026-11-13:** Fases 1 (model
  `ActionOccurrence` + endpoints), 2 (UI de Encontros) e 3 (presença/
  qualidade por Encontro, com migration em 2 passos + backfill) já foram
  implementadas e testadas, a pedido explícito do usuário, à frente desta
  decisão de sequenciamento — ver evidência em
  `docs/historico/plano-implementacao-scfv.md` e o desvio registrado no
  topo do `PLAN.md`. Também já implementadas: Fases R1-R3 do redesenho de
  Grupos/matrícula/Encontro (ver `docs/historico/plano-redesenho-Grupos-matricula-atividades.md`).
  Tudo que continua sem implementar — presença diária derivada, rename de
  nomenclatura, Ocorrência/Atendimento/Encaminhamento/Caso, relatórios por
  financiador — está mapeado no plano mestre atual.

## Frontend — autenticação

- **`LoginForm` perde o que a pessoa já digitou se ela começar a digitar
  antes do nome da instituição carregar.** `login-form.tsx` busca o
  tenant por slug de forma assíncrona (`fetchTenantBySlug`) e, ao
  resolver, dispara um re-render que reseta os campos do formulário de
  credenciais para os valores iniciais — qualquer coisa já digitada
  nesse meio-tempo é perdida. Achado em 2026-11-13 testando a Fase 2 do
  plano SCFV via automação de navegador (preencher o campo de e-mail
  antes do nome do tenant aparecer reproduz 100% das vezes). Impacto
  baixo (a busca do tenant é rápida), mas é uma causa plausível de
  "preenchi e sumiu" relatado por usuário real.
  **Gatilho:** próxima vez que o `login-form.tsx` for tocado, ou se
  virar reclamação de usuário real — mover os valores padrão de
  `initialValues` para fora do fluxo de re-render do tenant (ex.: não
  depender de um state que muda após o fetch), ou usar `key` estável no
  `RecordForm` para não perder o que já foi digitado.

## Testes e-2-e / CI local

- ~~`frontend/e2e/smoke.spec.ts`...~~ **entrada órfã, corrigida em
  2026-12-04** - esse arquivo/pasta não existe hoje (confirmado: `find
  frontend -iname e2e`/`*.spec.ts` não acham nada). Já tinha sido
  apontado como desatualizado em `docs/roteiro-evolucao-tecnica.md`
  (seção 1.7, 11/11) sem nunca ter sido corrigido aqui. Fato real: **não
  existe teste automatizado nenhum no frontend hoje** (nem Vitest/Jest,
  nem Playwright, nem script `test` no `package.json`) - ver Parte 5.7/
  5.8 do plano principal quando isso for priorizado.

## Módulos Atendimento / Gestão de Projetos

- **Revisão do Módulo de Projetos** (2026-11-25) — **correção
  (2026-12-04): resolvido pelas Fases 0-3 do plano de Oficinas/Percursos
  (2026-11-25 a 2026-11-29), nunca atualizado aqui até agora** - mesma
  classe de erro documental do achado de `people-groups`. Mapa ponto a
  ponto (ver `docs/terceiro-gestor-plano-oficinas-etapas-percursos.md`
  pela evidência completa de cada Fase):
  - Pontos 1 e 9 (contador nas abas) → Fase 0.
  - Pontos 2 e 3 (filtro por Grupo + atualizar papel na Equipe do
    Projeto) → Fase 1.
  - Ponto 4 (automação de Participantes + decisão de arquitetura do
    fan-out) → Fase 2 (decisão 7: matrícula materializada + cascata
    automática, não duplicada por Projeto/Oficina).
  - **Ponto 5 (Grupos mostrados só os já vinculados ao Projeto) —
    único que pode continuar aberto:** não achei confirmação explícita
    em nenhuma Fase. Revisitar se a tela de Grupos da Oficina for
    tocada de novo.
  - Ponto 6: nunca foi um problema, só contraste.
  - Ponto 7 (bug de duplicação Equipe/Participante + Equipe vinculada à
    Equipe do Projeto) → Fase 1 (`TeamMemberPickerDialog`).
  - Ponto 8 (select de Responsável do Encontro ligado à Equipe do
    Projeto) → Fase 1 (mesmo componente).
  - Ponto 10 (checkbox de presença rápida) → Fase 3.
  - Ponto 11 (botão "Adicionar responsável" + fluxo de escolha) →
    Fase 0 (botão) + Fase 1 (fluxo).

  Análise original mantida abaixo como registro histórico - o item
  anterior deste backlog pedia exatamente isto ("quando o usuário retomar o
  módulo de Projetos e puder descrever as inconsistências encontradas
  em detalhe"); este é esse detalhamento, de um teste de fluxo completo
  (Programa → Projeto → Atividade → Encontro, incluindo gestão de
  pessoas em cada etapa). Agrupado por tela, com o fio condutor nos
  pontos 4, 7 e 8: o projeto tem **dois padrões concorrentes de
  vínculo de pessoa** (fan-out de Grupo → registro direto e
  independente; picker direto de pessoa) espalhados de forma
  inconsistente entre Projeto/Atividade/Encontro, e isso é a causa
  raiz mais provável da maioria dos pontos abaixo.

  **Programa:** sem observações — etapa macro, poucos detalhes.

  **Projeto:**
  1. Abas "Equipe", "Metas", "Financiamento" sem contador (badge de
     quantidade) — as outras abas do padrão canônico têm.
  2. Aba Equipe: o diálogo de adicionar pessoa precisa de filtro por
     Grupo (ex.: filtrar só quem está no Grupo "Funcionário") — hoje é
     busca livre em todas as pessoas do tenant.
  3. Aba Equipe: não permite atualizar o vínculo (papel/role) de uma
     pessoa já adicionada — só adicionar/remover.
  4. Aba Participantes: **falta a automação que a Atividade já tem**
     (ver achado 4.14/2026-11-16 e `syncParticipantPeopleGroupScope` em
     `actions.service.ts:792-855`) — selecionar um Grupo-alvo no
     Projeto não inscreve automaticamente (`ProjectEnrollment`) os
     membros do Grupo. Mas o usuário levanta uma dúvida de arquitetura
     mais funda, que vale resolver **antes** de só copiar o padrão da
     Atividade pro Projeto: o fan-out atual da Atividade cria um
     vínculo direto e **independente** do Grupo de origem — sair do
     Grupo depois não desfaz a participação. Pode não ser o que se
     quer aqui: o ideal seria a saída do Grupo encerrar a participação
     automaticamente (ou não, se a pessoa foi "remanejada" pra outro
     Grupo que também participa do mesmo Projeto) — e a gestão
     centralizada no People-group, não duplicada em cada Projeto/
     Atividade. A complicação real: uma pessoa pode estar em N
     projetos ao mesmo tempo via grupos diferentes, então "desligar
     peessoa do grupo encerra tudo" é fácil de errar quando ela tem
     outros vínculos ativos por outros grupos. **Precisa de desenho
     específico antes de implementar** — não é só "copiar o fan-out da
     Atividade".

  **Atividade (ver também a proposta de renomear pra "Oficina" em
  `docs/terceiro-gestor-plano-oficinas-etapas-percursos.md`):**
  5. Grupos: aparentemente OK — confirmar que só aparecem os Grupos já
     vinculados ao Projeto (não todos os Grupos do tenant) antes de
     fechar este ponto.
  6. Aba Participantes: mesmo mecanismo de fan-out de Grupo do ponto 4
     — aqui já funciona, citado só pra contraste com o Projeto.
  7. **Aba Equipe — maior bug relatado:** adicionar alguém à Equipe da
     Atividade está, segundo o relato, também registrando a pessoa
     como Participante (duplicação). Não confirmado em código nesta
     rodada de análise (precisa reproduzir); suspeitos mais prováveis
     pra investigar primeiro: (a) `createProjectActionPeopleParticipation`
     em `actions.service.ts:2572-2656` monta `activeKey` só com
     `actionId:personId:role` (**sem** `participationKind` na chave) —
     se algum fluxo gerar o mesmo `role` pra TEAM e PARTICIPANT, o
     check de duplicidade (linha 2623-2634, que também filtra só por
     `role`) não pega; (b) a tela/consulta que lista "Participantes"
     pode não estar filtrando estritamente por
     `participationKind: 'PARTICIPANT'`, mostrando membros de Equipe
     também. Além do bug, a correção de produto pedida: Equipe da
     Atividade deveria ter vínculo **direto com a Equipe já registrada
     no Projeto** (`ProjectTeamParticipation`) em vez de abrir busca
     livre de qualquer pessoa do tenant — mas sempre permitindo
     adicionar 1 pessoa nova avulsa (ex.: um facilitador externo que só
     atua nessa Atividade específica, sem ser Equipe do Projeto todo).

  **Encontro:**
  8. Criar Encontro: mesmo problema do ponto 7 — o select de
     "responsável" aceita qualquer pessoa do tenant, sem vínculo com a
     Equipe do Projeto. O usuário observa que isso foi pedido por ele
     mesmo na revisão de 2026-11-24 ("Responsáveis" na criação do
     Encontro) e agora quer corrigir: o select deveria **listar
     primeiro quem já é Equipe do Projeto**, com uma opção dentro do
     próprio select pra adicionar alguém novo (deixando explícito que
     é uma pessoa nova sendo vinculada, não uma escolha entre
     equivalentes). Esse padrão de "select de Equipe do Projeto +
     adicionar novo inline" deveria ser o mesmo nos pontos 7 e 8 —
     um único componente, não dois fluxos parecidos por acaso.
  9. Detail do Encontro: abas "Participantes" e "Responsáveis" sem
     contador (mesmo ponto 1, mas no Encontro).
  10. Aba Participantes: registro de presença precisa ficar mais
      rápido — usar checkbox por pessoa (marcado = presente, desmarcado
      = ausente) em vez do fluxo atual, mais um "selecionar todos" pra
      marcar presença em massa (caso comum: turma toda presente,
      exceção é quem faltou).
  11. Aba Responsáveis: o botão de adicionar (`variant="secondary"`,
      texto "Adicionar responsável" — `meeting-responsibles-section.tsx:189-196`)
      saiu do padrão canônico (`Novo`, mesmo estilo usado nas outras
      relations) — e o fluxo de escolha deveria seguir o mesmo padrão
      proposto no ponto 8 (Equipe do Projeto primeiro, novo inline
      depois).

  ~~**Gatilho:** próxima vez que o módulo de Projetos for priorizado
  para implementação de verdade...**~~ **Obsoleto — já implementado,
  ver mapa de resolução no topo desta entrada.** Único gatilho que
  sobra: o ponto 5 (Grupos da Oficina), se alguém for conferir/tocar
  nessa tela de novo.

- ~~**Renomear "Atividade" para "Oficina" (rótulo) e redefinir
  "Percurso" como temática do Encontro**~~ (2026-11-25) — **resolvido,
  correção de 2026-12-04:** rename "Atividade"→"Oficina" feito na
  Fase 0 (2026-11-25); `Percurso` como cadastro independente de
  temática/trilha, com `Meeting.percursoId` opcional e avaliação via
  `MeetingAttendance.qualityScore`, feito nas Fases 6 e 7 (ambas
  concluídas em 2026-12-01) - ver
  `docs/terceiro-gestor-plano-oficinas-etapas-percursos.md` pela
  evidência completa. As "2 decisões novas da seção 7.4" citadas no
  gatilho original também foram respondidas ao longo dessas Fases. Não
  há gatilho pendente aqui.

- ~~**Encontro (`Meeting`) com múltiplos Grupos de uma vez (N:N), para
  eventos especiais.**~~ **Feito** — implementado depois do achado
  4.14 (2026-11-16) e antes da revisão de 2026-11-25, sem este item ter
  sido atualizado na hora. `ActionOccurrencePeopleGroup` (junção N:N
  Encontro↔Grupo, mesmo padrão de `ActivityPeopleGroup`) já existe no
  schema, e `actions.service.ts` já aceita `peopleGroupIds` (plural) na
  criação/edição de Encontro, não um `peopleGroupId` singular. Achado
  ao avaliar a proposta de Oficinas/Etapas/Trilhas em 2026-11-25 (ver
  `docs/terceiro-gestor-plano-oficinas-etapas-percursos.md` §2.3).

- **Coluna "Ocorrências" sempre `0` na aba agregada de Participantes da
  Atividade** — achado da Fase 5 (2026-11-18, `Occurrence`/
  `OccurrencePeople` implementados). O valor está hardcoded em
  `actions.service.ts:2813,2903` desde a Fase 4 Ciclo 2, quando a Fase 5
  ainda não existia. Fechar de verdade exige uma agregação nova: contar,
  por pessoa, quantas `Occurrence` ligadas aos `Meeting`s desta atividade a
  envolvem (join `Occurrence` → `OccurrencePeople` → `personId`, filtrado
  por `meeting.actionId`).
  **Gatilho:** quando a aba de Participantes da Atividade precisar mostrar
  esse número de verdade (ex.: relatório que cruza frequência com
  ocorrências por pessoa) — não fazia parte do critério de teste da Fase 5.

- **Permissões novas (`occurrences.*`) não chegam em papéis já existentes
  de um tenant** — achado da Fase 5 (2026-11-18). O
  `PermissionsSyncService` só faz upsert do catálogo (`Permission`) no
  boot; a associação `RolePermission` dos papéis Admin/Gestor/Atendimento
  só é recriada rodando o seed de novo (`npm run build:seed && npm run
  db:seed`, que recompila o helper que lê `core-permissions.ts` em tempo
  real). Num tenant real de produção isso significa que adicionar uma
  permissão nova ao catálogo não dá acesso automático a ninguém — alguém
  precisa editar o papel manualmente pela UI de Administração.
  **Gatilho:** antes da Parte 4 (produção) — decidir se isso é aceitável
  (admin ajusta papéis manualmente quando uma feature nova sai) ou se vale
  a pena um mecanismo de sync de `RolePermission` pros papéis padrão
  (`Admin`/`Gestor`/`Atendimento`/`Leitor`) rodar no boot também, não só o
  catálogo de permissões.

## Infraestrutura de UI (web-client)

- **Análise (Gráfico/Kanban/Timeline/Calendário/agrupamento) busca o
  conjunto completo linha por linha pro navegador (`all: true`), não uma
  agregação real no backend** — corrigido em 2026-11-24 (ver "Dados
  completos para análise" em `docs/canonical-web-client-standard.md`):
  `People`/Doadores de Pantry/Deposit paginavam de verdade e alimentavam
  análise só com a página atual; `Actions` já buscava tudo mas via um
  loop de N páginas porque o backend nunca aceitava `all: true`. Ambos
  corrigidos pro padrão de `projects-list-module-client-page.tsx`
  (buscar tudo uma vez, paginar só a Tabela no cliente). Isso funciona
  bem na escala atual (baixos milhares de registros por tenant, pelos
  `MAX_LIMIT` do backend e pela seed), mas não escala indefinidamente -
  cada troca de filtro/visão refaz o fetch completo.
  **Gatilho:** quando uma lista de um tenant real passar de alguns
  milhares de registros e o carregamento da visão de análise ficar
  perceptível — trocar por um endpoint de agregação real (contagens via
  SQL, sem trazer linha nenhuma pro navegador) pros módulos que
  precisarem.

- **`ListView.tsx` (`enableRowSelection`/`onSelectionChange`): o efeito
  que notifica a seleção recalcula `selectedRows` com `.map()` a cada
  render, sem memoização — qualquer consumidor que passe o `setState`
  bruto (`onSelectionChange={setSelectedRows}`) entra em loop infinito
  ("Maximum update depth exceeded"), porque a nova referência do array
  (mesmo com conteúdo igual) sempre dispara um re-render do pai, que
  força o `ListView` a recalcular de novo. Achado e contornado em
  `action-occurrences-section.tsx` (Fase 4, ajuste 2.9) com um updater
  funcional que compara o conteúdo antes de trocar a referência — não
  mexi no `ListView.tsx` em si, por ser infraestrutura compartilhada com
  outros 5 consumidores (`project-enrollments-card.tsx`,
  `pantry-donors-module-client-page.tsx`, etc.) e eu não ter orçamento
  nesta sessão pra testar o impacto nos seis.
  **Gatilho:** da próxima vez que outro consumidor de
  `onSelectionChange` relatar o mesmo loop (ou ao tocar em
  `ListView.tsx` por outro motivo) — mover a comparação de conteúdo
  para dentro do próprio componente (memoizar `selectedRows` com
  `useMemo` chaveado em algo estável, tipo os ids selecionados) em vez
  de depender de cada consumidor se proteger por conta própria.

- **Projects preso em "Salvando..." — relatado pelo usuário, não
  reproduzido ao vivo (2026-11-18).** Durante o item avulso "fechar
  Atividades/Encontros" (ver `PLAN.md`), editei um campo real de um
  Projeto existente com o backend/frontend de pé e observei o PATCH:
  disparou, voltou 200, e o cabeçalho mostrou "Pronto" em menos de 1
  segundo — a cadeia de código (`useDetailAutoSaveController`,
  `ProjectsDetailMain`, `projects-detail-engine-client-page.tsx`) está
  estruturalmente igual à de People-Groups, que funciona. A Atividade
  tinha um bug parecido mas com causa raiz diferente e já identificada
  (`refreshReport()` deixando `qualitySaving` preso em `true` — fixado
  nesta mesma sessão), que pode ou não ser o que o usuário viu em
  Projects.
  **Gatilho:** se o travamento em Projects persistir, pedir ao usuário
  passos de reprodução específicos (qual campo, qual projeto, em que
  sequência de cliques) antes de investigar de novo — não adivinhar o
  fix sem um repro real.

- **Comentários/Histórico/Contexto no `sideSlot` de Projects, Programs,
  Tasks, Pantry, Deposit** — **resolvido em 2026-11-21** (plano de
  padronização de módulos, Fase 1): os 5 já tinham `tags`/`notes`/
  `attachments` funcionando de verdade, só não escondiam
  `comments`/`history`/`contextItems` (que ficavam pendurados ao lado,
  redundantes). Adicionado `tabOrder={["tags", "notes", "attachments",
  "activity"]}` em cada `StandardDetailMetadataSide` (1 contract em
  Projects/Programs/Tasks, **4** contracts em Pantry/Deposit - Item/
  Doador/Entrada/Saída) - mesmo mecanismo que Attendance já usava. O
  código de `comments`/`history`/`contextItems` por trás **não foi
  removido**, só parou de aparecer - limpeza de código morto fica pra
  uma rodada futura, depois de confirmar visualmente que nada quebrou.
  Ver `PLAN.md` pra evidência completa.

  **People-Groups resolvido em 2026-11-22** (schema novo no backend -
  `PeopleGroup.tags` + model `PeopleGroupAttachment`, espelhando
  `ProgramAttachment` - mais os endpoints/upload correspondentes).
  `tabOrder` voltou pros 4 canônicos (`["tags", "notes", "attachments",
  "activity"]`), com Tags e Anexos funcionando de verdade agora, não só
  escondendo as abas erradas. Ver `PLAN.md` pra evidência completa -
  esse é o modelo a seguir pros 2 módulos abaixo.

  **Occurrences e Attendances continuam no caso pior - nem chegaram a
  ganhar `tags`/`attachments` de verdade (achado em 2026-11-21, ainda
  não tocado):** nem sequer passam `tags`/`notes`/`attachments`/
  `tabOrder` nenhum (caem no fallback de compatibilidade do componente,
  mostrando "Histórico"/"Contexto", que não deveriam existir em nenhum
  módulo canônico, e nenhum Tags/Notas/Anexos). Fechar isso não é só
  mudar o frontend: exige schema novo no backend pros 2 (tabelas de
  metadata — tag, anexo — espelhando `ProjectActionAttachment`/
  `PersonRecordTag`, mesmo padrão já aplicado em People-Groups), já que
  essas entidades nunca ganharam esse suporte.
  **Gatilho:** sessão de backend dedicada aos 2 módulos (pode fechar os
  2 juntos, mesmo padrão de schema de People-Groups) — desenhar e
  migrar o schema antes de qualquer mudança de frontend; depois disso,
  trocar o `tabOrder` de cada um pra incluir `tags`/`attachments` de
  verdade.

- **Achados de densidade visual/estrutural fora de escopo, por módulo
  (investigação de 2026-11-18, não tocados por decisão do usuário):**
  - Tasks: telas de Detail sem `DetailSectionHeading`/cabeçalho de
    seção visual (campos soltos, sem agrupamento).
  - Pantry e Deposit: `canAudit` hardcoded `true` no formulário de item
    (toda ação aparenta ser auditável mesmo quando não é).
  - Typos de gênero ("Novo fonte" em vez de "Nova fonte", "doador" sem
    flexão de gênero em telas que deveriam concordar com o cadastro).
  - Texto corrompido "Doa??o" (mojibake de "Doação") em pelo menos uma
    tela do módulo de doações.
  - Tasks: feed de histórico próprio (`history` customizado) em vez de
    reaproveitar a Auditoria canônica.
  **Gatilho:** da próxima vez que qualquer um desses módulos específicos
  for mexido por outro motivo — ou quando o usuário pedir uma rodada de
  padronização dedicada aos módulos restantes (nos moldes desta sessão e
  da sessão de padronização visual de 2026-11-17).

- **`text-foreground` fixo dentro da célula de várias colunas (não só a
  principal) anula `--table-row-foreground`/
  `--table-column-primary-foreground` em 6 módulos de lista (achado em
  2026-11-21, revisão de cor da tabela de Atendimento e Atividades).** O
  `cell` do `ColumnDef` envolve o valor num `<div>`/`<span>` com
  `text-foreground` fixo — isso prende a cor do texto naquele elemento,
  que é mais interno que o `<tr>`/`<td>` que carregam as variáveis
  (`text-table-row-foreground` no `TableRow`,
  `!text-table-column-primary-foreground` no `TableCell` da coluna
  principal, ambos em `ListView.tsx`/`table.tsx`) — herança de `color` não
  tem como vencer uma declaração mais interna, não é uma questão de
  especificidade CSS. **Corrigido em Attendances** (só a coluna principal,
  única com o problema ali) **e em Actions/Atividades — módulo inteiro,
  2026-11-21:** lista principal (`actions-list-module-client-page.tsx` —
  "Atividade", "Tipo", "Inicio", "Cadastro") **e todas as relations do
  rodapé e sub-relations:** `action-participants-section.tsx`
  ("Participante" + valor principal de "Frequência"),
  `action-team-section.tsx` ("Pessoa"), `meeting-participants-section.tsx`
  (dentro do Detail de um Encontro, "Participante"),
  `meeting-responsibles-section.tsx` (idem, "Pessoa"),
  `action-people-participation-picker-dialog.tsx` e
  `meeting-team-picker-dialog.tsx` (diálogos de adicionar pessoa/
  responsável). `action-occurrences-section.tsx` (Encontros) e
  `action-quality-section.tsx`/`renderParticipantIdentity` (Qualidade) já
  estavam limpos, sem o bug - referência de como um `cell` deve ser
  escrito (sem cor fixa). Isso mostra que o bug **não é só na coluna
  principal** - qualquer `cell` com `text-foreground` (ou outra cor fixa)
  no meio do caminho tem o mesmo problema; confirmado na prática quando o
  usuário reportou "Tipo" (2ª coluna da lista principal) não acompanhando
  `--table-row-foreground`. O mesmo padrão, ainda não revisado módulo por
  módulo, continua em: `occurrences-list-module-client-page.tsx`,
  `programs-list-module-client-page.tsx` (confirmado: coluna principal
  **e** mais uma secundária, linha ~212),
  `tasks-list-module-client-page.tsx` (confirmado: coluna principal e
  várias secundárias, incluindo numa visão tipo Kanban/card própria),
  `projects-list-module-client-page.tsx`,
  `people-groups-list-module-client-page.tsx`,
  `people-list-module-client-page.tsx`. **Correção em 2026-11-21 (plano
  de padronização de módulos): a lista estava incompleta** - confirmado
  por grep direto que `pantry-stock-module-client-page.tsx` e
  `deposit-stock-module-client-page.tsx` também têm (linha 486 - coluna
  principal; linhas 1038/1046/1107 - outras ocorrências, a confirmar se
  são colunas de tabela ou outro layout ao revisar esses 2 módulos).
  **Mais 2 achados incidentais (2026-11-21, durante a Fase 2 do plano de
  padronização, lendo os `*-detail-layout-contract.tsx` por outro
  motivo):** `projects-detail-layout-contract.tsx` tem o bug na coluna
  "Pessoa" da relation de matrículas (`enrollmentRelationColumns`);
  `occurrences-detail-layout-contract.tsx` tem na coluna "Pessoa" da
  relation "Envolvidos" (`peopleColumns`) - essas são relations dentro
  do Detail, não a lista principal, então não entravam na varredura
  anterior (que só olhou `*-list-module-client-page.tsx`). Confirma que
  o bug pode estar em **qualquer** `ColumnDef` do sistema, não só nas
  listas principais - vale varrer relations também quando chegar a vez
  desses módulos.
  **Gatilho:** da próxima vez que qualquer um desses módulos for mexido
  por outro motivo, ou numa rodada dedicada de padronização de tabela —
  revisar **todo** `cell` do `ColumnDef` da lista (não só o primeiro),
  tirando qualquer `text-foreground`/cor fixa que não seja
  `text-muted-foreground` num valor secundário intencional (manter
  `font-medium`/`truncate`/`text-sm`, que são peso/tamanho, não cor). Não
  tocar nos cards mobile (`renderCard`/função `renderXCard`) por padrão —
  esses não usam as variáveis de tabela, são um layout próprio, fora do
  escopo dessa correção.

- **`--table-cell-padding-y` difere entre `:root` (15px) e `.dark` (8px)
  em `globals.css` — viola a regra documentada "as variáveis de tabela
  valem igual nos dois temas" (achado em 2026-11-21, revisão de cor da
  tabela, não corrigido por não ter sido pedido nesta rodada).** Se for
  intencional (linha mais alta no claro, mais compacta no escuro), vale a
  pena documentar o porquê em `docs/canonical-web-client-standard.md`; se
  não for, é só sincronizar os dois valores.
  **Gatilho:** da próxima vez que a altura da linha da tabela for
  discutida com o usuário, perguntar se a diferença entre os temas é
  proposital antes de igualar.

- **`docs/canonical-web-client-standard.md` com mojibake em boa parte
  dos acentos** (ex.: "ObrigatÃ³rio", "nÃ£o", "Ã©") — o arquivo parece ter
  sido salvo/editado em algum momento com encoding errado (UTF-8 lido
  como Latin-1 ou vice-versa). As seções mais novas do arquivo ("Visual
  do Detail", a edição de 2026-11-18 na seção `sideSlot`) já evitam o
  problema escrevendo sem acentos de propósito. Não corrigido nesta
  sessão por ser cosmético e fora do escopo (teria que revisar o
  arquivo inteiro, não só a seção tocada).
  **Gatilho:** da próxima vez que alguém for editar esse arquivo por
  outro motivo, ou numa sessão dedicada a limpar encoding de docs —
  reescrever o arquivo inteiro em UTF-8 correto de uma vez.

## Atividades — login lento após autenticar (não reproduzido, 2026-11-18)

Usuário relatou: logo após logar, a tela de Dashboard fica presa em
"Carregando dashboard..." e nenhuma outra tela carrega (nem clicando em
outros itens do menu) até dar F5 — só acontece no primeiro acesso.
Tentei reproduzir de 3 formas diferentes, todas sem sucesso:

1. `next dev` logo após subir o servidor do zero: reproduzi uma demora real
   (~24s), mas era compilação sob demanda de rota (Next dev recompila cada
   rota na primeira visita da sessão) — o usuário confirmou que o problema
   acontece em modo `start` (produção), não em `dev`.
2. `next build && next start` do zero, primeiro login: completou em <2s.
3. Mesmo build já aquecido, 3 tentativas seguidas (login → dashboard →
   clique em Atividades): todas completaram em 1-3s, sem nenhum "Carregando"
   preso.

Candidato mais provável que não pude testar: o navegador real do usuário
pode ter um service worker antigo (`public/sw.js`, registrado em sessão
anterior rodando `next dev`) ainda ativo quando ele troca pra `next start`
no mesmo endereço — o SW é um passthrough sem cache, mas intercepta toda
`fetch`, incluindo as chamadas de navegação RSC do Next; não encontrei
evidência direta de que ele cause o travamento, só não consegui descartar
sem acesso ao navegador real.
**Gatilho:** se acontecer de novo, abrir o DevTools (F12) antes de dar F5 —
aba Application → Service Workers (tem algo registrado? deu erro?) e aba
Network (alguma requisição amarela/vermelha, presa em "pending"?) — e
registrar o que aparece. Isso decide se o próximo passo é mexer no
registro do service worker ou procurar em outro lugar.

## Barra de Status/Tipo/Período/Cadastro no header do Detail (2026-11-18)

Removida da Atividade a pedido do usuário ("suja a tela, quebra a lógica
visual") — ver `PLAN.md`. Usuário confirmou gostar do resultado e pediu
pra documentar como padrão (feito em
`docs/canonical-web-client-standard.md`, seção "Header colado nas
abas").

**Correção em 2026-11-21 (plano de padronização de módulos, antes de
corrigir):** a lista original ("Projects, Programs, People-Groups,
People, Occurrences e Attendances") estava incompleta e um item estava
errado — confirmado por leitura direta do código que **Tasks** também
tinha (Status/Prioridade/Prazo/Entrega/Marco/Atualizado) e
**Pantry/Deposit também, em quadruplicado** (não só no módulo principal
`Item`, mas nas outras 3 sub-telas `Doador`/`Entrada`/`Saída` — 4
`header.slot` por módulo, 8 no total, não 3/6 como uma nota anterior
chegou a estimar). **People não tinha** (checado o `header` do contract
— só `leadingSlot` com o avatar, nenhum `slot` de barra de campos) — a
entrada antiga citava People por erro; People usa um sistema de abas
próprio (ver entrada abaixo), então a barra, se existir, vive em outro
lugar — não confirmado, fora do escopo desta rodada.

**Resolvido em 2026-11-21 (Fase 2 do plano de padronização) para
Projects, Programs, Tasks, Occurrences, Pantry (4 contracts) e Deposit (4
contracts)** — `header.slot` removido por completo (não só escondido,
a função que montava a barra foi apagada) e `mainTab: true` adicionado
em cada um dos 10 contracts tocados. Ver `PLAN.md` pra evidência
completa. Nas telas de Item/Entrada de Pantry e Deposit, a barra também
tinha métricas **calculadas** (Saldo, Próx. validade, Último movimento,
Restante) que não duplicavam nenhum campo do formulário — usuário optou
por descartar essa informação por ora (ver entrada própria abaixo sobre
isso, com gatilho de revisão futura).

**Resolvido em 2026-11-21 (achado durante a revisão):** o Encontro
(`meeting-detail-layout-contract.tsx`, relação da própria Atividade)
também tinha essa barra — regressão isolada que escapou da migração
original — removida numa sessão anterior à desta Fase 2, durante a
revisão de convenção pedida pelo usuário.

**People-Groups resolvido em 2026-11-21** (achado: tinha ficado pra
trás na Fase 1 por causa do gap de schema, e isso levou a pular a Fase
2 também "por ligação" - decisão errada, corrigida quando o usuário
testou a tela e reportou as 3 partes incoerentes entre si - ver
`PLAN.md`). `header.slot` removido, `mainTab: true` adicionado.

## Métricas calculadas de Pantry/Deposit (Saldo/validade/movimento) descartadas junto com a barra de header (2026-11-21)

Ao remover o `header.slot` de Item e Entrada (Pantry/Deposit, Fase 2 do
plano de padronização — ver entrada acima), a barra continha métricas
**calculadas** que não existiam em nenhum outro lugar da tela: em Item,
Saldo (estoque atual + badge "abaixo do mínimo"), Próxima validade
(data + dias restantes) e Último movimento; em Entrada, Restante
(quantidade ainda disponível daquele lote). Diferente dos outros campos
removidos nesta fase (Status/Tipo/Setor etc.), que já apareciam no
formulário principal, estes não tinham — eram informação só visível
naquela barra.

Perguntei ao usuário o que fazer (mover pro topo do formulário como
linha somente-leitura, ou descartar) — decisão: **descartar por agora**,
com interesse em revisar depois onde mostrar essas métricas (não
necessariamente de volta pro header — a ideia é repensar o lugar, não
só devolver pro mesmo ponto banido pela convenção).
**Gatilho:** sessão dedicada a decidir onde essas métricas deveriam
aparecer (candidatos a considerar: coluna própria na lista principal de
Item/Entrada, se ainda não existir; um card de resumo dentro do
`detailSlot`; ou uma aba/relation dedicada a histórico de estoque) -
não reintroduzir como `header.slot`, viola a convenção igual antes.

## Relations ainda no `DetailRelationsRenderer`, não em `RelationListHost` (2026-11-18)

A aba Encontros da Atividade virou a referência do padrão canônico de
relation (ver `docs/canonical-web-client-standard.md`, seção "Relation
no rodapé do Detail") — barra única sem cabeçalho, botões Colunas/Filtros
estilo ghost, agrupamento por qualquer coluna repetível, atalho de
intervalo de data automático no painel de Filtros, tabela sem borda, sem
coluna de Ações (editar é clicar na linha, excluir é selecionar +
"Excluir selecionados").

**Resolvido em 2026-11-19** (entrada original ficou desatualizada):
Participantes, Qualidade e Equipe da própria Atividade migraram pra
`RelationListHost` nessa data — confirmado por leitura direta do código
em 2026-11-21, as 4 abas (Encontros/Participantes/Qualidade/Equipe)
estão hoje todas no mecanismo novo, nenhuma usa mais
`DetailRelationsRenderer`/`DetailRelationConfig`.

**Gap real em 2026-11-21 (resolvido):** Occurrences ("Envolvidos") e
Attendances ("Pessoas"/"Evoluções"/"Benefícios") estavam no mecanismo
antigo. Confirmado por leitura direta do código em 2026-12-11 (nova
auditoria completa) que **ambos já migraram pra `RelationListHost`/
`DetailRelationTablePanel`** em sessões posteriores - nenhum resquício
do mecanismo antigo nesses 2 módulos hoje.

**Escopo maior confirmado em 2026-11-21 (plano de padronização de
módulos, Fase 3):** o mesmo mecanismo antigo também está em Projects,
Programs, Tasks, Pantry, Deposit e People-Groups — nenhum desses usa
`RelationListHost` em nenhuma relation (confirmado por grep, nenhum
resultado de `RelationListHost`/`DetailRelationTablePanel` nesses 6
módulos antes desta rodada). É a fase mais cara do plano de 5 fases
(ver `PLAN.md`). **People-Groups resolvido em 2026-11-21** (sua única
relation, "Participantes", já migrada). **Programs resolvido em
2026-11-22** (sua única relation, "Projetos vinculados", migrada - de
quebra, o botão "Novo projeto" trocou de navegação pra um diálogo de
criação rápida, fechando também o gap da convenção "criar em
relation = diálogo" nesse módulo). **Projects resolvido em
2026-11-22** (3 das 4 relations do mecanismo antigo migradas - Grupos,
Participantes, Atividades; a 4ª, "Grupos de Equipe", foi removida em
vez de migrada porque a investigação achou um bug real de backend -
sync sempre falhava pra grupos `TEAM` - não só nomenclatura duplicada
com a aba "Equipe"; "Nova atividade" também trocou de navegação
`/actions/new` pra diálogo de criação rápida, mesmo padrão de
Programs). Ver `PLAN.md` pra evidência de todos. **Pantry/Deposit
resolvido em 2026-11-22** (6 relations por módulo migradas - Item
Entradas/Saídas/Histórico, Doador Doações, Entrada Saídas vinculadas,
Saída Lotes/Entradas vinculados; de quebra, "Nova entrada"/"Nova saída"
trocaram de navegação pro formulário completo pra diálogo de criação
rápida, mesmo padrão de Programs/Projects - correção pedida pelo usuário
depois de testar, que também achou um bug real de SQL cru pra Postgres
escrito com sintaxe de MySQL no endpoint de Histórico dos 2 módulos,
corrigido na mesma rodada).
**Tasks e Admin (Perfis do Usuário/Permissões do Perfil) continuam no
mecanismo antigo** - não migraram ainda.

**Gap remanescente em Projects (achado em 2026-11-22):** as abas
"Equipe" (`ProjectTeamSection`), "Metas" (`ProjectGoalsSection`) e
"Financiamento" (`ProjectFundingSourcesSection`) já usam `content:`
(não o mecanismo antigo), mas renderizam uma lista simples própria
(`<ul>`/cards, diálogo próprio de criação) em vez de `RelationListHost`,
sem busca, Colunas ou Filtros. Usuário confirmou ("Recomendado")
deixar como está em 2026-11-22; **pedido retomado em 2026-12-11** (ver
abaixo).

**Gatilho puxado em 2026-12-11:** usuário pediu pra fechar essa
migração em todo o app, de uma vez, mas tarefa por tarefa (uma aba por
vez, testando antes de seguir). Nova auditoria completa feita nesta
data achou mais 3 casos não documentados (Projects "Etapas",
Trilhas/Nível "Requisitos", Oficinas/Encontro "Responsáveis") e 2 casos
parciais (Projects "Grupos", Cases "Pessoas" - já usam
`RelationListHost` mas sem `filterFields`). **Plano detalhado, tarefa
por tarefa, está em `PLAN.md`** ("Padronizar as abas de relação
restantes..." 2026-12-11) - esta entrada do backlog fica só como
histórico; o trabalho em andamento vive no `PLAN.md` a partir de agora.

**Fora do escopo desta migração, mas candidato futuro:** o List Principal
(`RecordListHost`) ainda renderiza `ListView` com borda (`bordered` não
informado, fica no padrão `true`) — se o usuário quiser a mesma ausência
de borda nas telas de lista principal, não só nas relations, é só passar
`bordered={false}` lá também; não assumido agora porque não foi pedido
para essa parte do sistema.

## Abas de relação já "padronizadas" também têm célula aglomerada e/ou ação por linha em vez de checkbox+lote (achado em 2026-12-11)

Durante a revisão do P1 (ver `PLAN.md`), o usuário pediu 2 refinamentos
ao padrão de relation que não eram cobrados antes: (1) ações como
excluir/encerrar devem ser checkbox de seleção + botão em lote acima
da tabela, não um botão por linha numa coluna de Ações (isso já era a
regra documentada em `docs/canonical-web-client-standard.md`, "Sem
coluna de Ações por linha...", mas nunca foi auditada contra as abas
já migradas); (2) cada informação da linha (nome, status, grupo, etc.)
numa coluna própria, pesquisável/filtrável, em vez de aglomerada numa
célula só (ex. "Fulano - Ativo - Grupo X" tudo junto embaixo do nome).

Comparando contra o padrão corrigido, estas abas **já consideradas
"padronizadas"** (usam `RelationListHost`) ainda tinham o mesmo
problema - **as 3 corrigidas em 2026-12-11** (pedido retomado pelo
usuário na mesma data, depois do plano P1-P6/A1-A2/C1/T1/O1):

- ✅ `project-participants-section.tsx` (Projetos → Participantes) -
  como P6 do plano em `PLAN.md`. Coluna "Pessoa" virou Pessoa+Status;
  coluna "Status" virou Situação+Início+Término; "Encerrar matrícula"
  por linha virou checkbox+lote.
- ✅ `people-group-participants-section.tsx` (Grupos → Participantes) -
  coluna "Pessoa" (nome+Tipo+Status aglomerados) virou Pessoa/Tipo/
  Status da pessoa/Situação/Período, 5 colunas separadas, cada uma em
  `filterFields`; "Encerrar vínculo" por linha virou checkbox+lote.
  Mesma mudança de assinatura de P6/A1/A2/C1 em
  `people-groups-detail-engine-client-page.tsx`
  (`handleEndParticipation` → `handleBulkEndParticipations`).
- ✅ `occurrence-people-section.tsx` (Ocorrências → Envolvidos) - já
  tinha colunas separadas (Pessoa/Papel) e `filterFields`; só faltava
  o botão "Remover" por linha, que virou checkbox+lote. Mesma mudança
  de assinatura em `occurrences-detail-engine-client-page.tsx`
  (`handleRemovePerson` → `handleBulkRemovePeople`).

**Gatilho:** sessão dedicada de revisão das abas "já padronizadas"
contra o padrão de 3 partes atualizado (ver `PLAN.md`,
"Padronizar as abas de relação restantes...") - ou, mais simples,
aproveitar a próxima vez que qualquer uma dessas telas específicas for
tocada por outro motivo.

## People usa um sistema de abas próprio, não `mainTab`/`tabTemplates` (achado em 2026-11-21)

Durante a revisão de convenção pedida pelo usuário (comparando
Atividades, hoje a referência, contra Atendimento), ficou confirmado que
People **não** usa a prop `mainTab` do `DetailLayoutConfig` — o
`main` (`PeopleDetailMain`) renderiza seu próprio `<Tabs>` interno
(`PeopleDetailTabs`/`PeopleDetailContent`, com 11 abas: Dados básicos,
Contatos, Endereço, Documentos sensíveis, Família, Financeiro, Saúde,
Medicação, Escolaridade, Reclusão, Atendimentos), completamente por
fora do mecanismo `tabTemplates`/`DetailTabsRenderer` que Activity usa.
Ou seja: hoje existem 2 sistemas de abas em paralelo no projeto — o
genérico (`mainTab` + `tabTemplates`, usado por Activity/Meeting) e o
interno de People — e o documento canônico só descreve o primeiro como
padrão (ver `docs/canonical-web-client-standard.md`, seção "Abas").
Isso não é um bug isolado de People — é uma decisão de arquitetura
grande (11 abas internas pra migrar, cada uma com seu próprio form) que
não deve ser feita de passagem.
**Gatilho:** sessão dedicada à revisão de People (fora do escopo desta
sessão, que tocou só Atividades/Encontro) — avaliar se vale a pena
migrar as 11 abas internas pra `tabTemplates` (ganha consistência visual
e o botão "Novo"/relations ganham o painel de busca completo de
graça) ou se o volume de abas justifica manter um mecanismo próprio
documentado como exceção aceita.

## Plano de revisão do Atendimento (Fase 6) — Fase A concluída em 2026-11-21, Fase B pendente

O usuário revisou as telas de Atendimento (implementadas na sessão
anterior, Fase 6 do plano de módulos) e apontou que saíram fora do
padrão visual vigente — o módulo foi copiado de Occurrences (Fase 5),
que nunca foi atualizado para as mudanças de convenção de
2026-11-18/19/20 (a maioria delas veio DEPOIS da Fase 5). Dividido em 2
fases: **Fase A** (só frontend, feita nesta sessão) e **Fase B**
(schema novo no backend, ainda pendente).

**Fase A — concluída (2026-11-21):**

1. ✅ **Barra de info no header** — removida de
   `attendances-detail-layout-contract.tsx` (mesmo padrão de Activity/
   Meeting).
2. ✅ **Abas como controle de navegação logo abaixo do header** —
   `mainTab: true` aplicado, "Detalhes" virou a primeira aba.
3. ✅ **Toda aba de relation com painel de busca completo** — Pessoas,
   Evoluções e Benefícios migraram pra `DetailRelationTablePanel`
   (`RelationListHost` + `TableView`), com busca/Colunas/Filtros reais.
4. ✅ **Tabela da relation = componente compartilhado** — consequência
   direta do item 3.
5. ❌ **Metadata com só Tags/Notas/Anexos/Auditoria** — **não fechado,
   é a Fase B.** O side dessas telas (Attendance em si, e as novas telas
   de Evolução/Benefício) hoje mostra só "Auditoria" (via
   `tabOrder={["activity"]}`, que já esconde as abas erradas Histórico/
   Contexto) — Tags/Notas/Anexos de verdade continuam de fora porque
   dependem de schema novo no backend (tabelas de comentário/tag/anexo
   pra `Attendance`, espelhando `ProjectActionComment`/
   `ProjectActionAttachment` de Activity, mais categoria nova em
   `upload-paths.ts`/`files.controller.ts` pro upload — ver a pesquisa
   completa feita antes desta sessão, nos agentes de exploração:
   migration, DTOs, rotas novas e `POST /files/attendance-attachments`).
   **Gatilho:** sessão de backend dedicada a isso (pode fechar junto com
   o mesmo gap em Occurrences, que tem exatamente o mesmo problema).
6. ✅ **Todo relacionamento criado tem sua própria tela de Detail** —
   Pessoas já estava correto (abre `/people/[id]`); Evoluções e
   Benefícios ganharam telas novas
   (`/attendances/[id]/evolutions/[evolutionId]`,
   `/attendances/[id]/benefits/[benefitId]`), só em modo edição (criar
   continua pelo diálogo rápido já existente,
   `AttendanceEvolutionDialog`/`AttendanceBenefitDialog`, agora
   simplificados pra só criar). Side dessas telas novas: só Auditoria
   (mesma limitação do item 5 acima).

**Achado durante a implementação:** o helper compartilhado
`defineRelationDetailModule` (`web-client/starter/relation-module-starter.tsx`)
não passava `detailLayout`, e uma validação em `registry/types.ts`
(`usesDetailView && !definition.detailLayout`) rejeita isso com
`throw` — bug pré-existente, não introduzido nesta sessão, que também
quebrava o `/people/[id]/education/new` de People (e qualquer outra
sub-tela de People que use o mesmo helper). Corrigido no helper
compartilhado (`detailLayout: {}`, já que o render sempre usa
`fallbackMainSlot`/`fallbackSideSlot`) — conserta Atendimento e People
ao mesmo tempo. Confirmado via teste real: `/people/.../education/new`
voltou a funcionar.

**Evidência da Fase A:** frontend `tsc --noEmit` → 0 erros; `eslint` →
só a categoria já tolerada (`react-hooks/set-state-in-effect`), nenhuma
nova; `npm run build` → ok, as 2 rotas novas aparecem. Testado de ponta
a ponta no navegador real (servidor do usuário, não reiniciado): aba
Pessoas/Evoluções/Benefícios com busca+Colunas+Filtros+Novo; criado 1
benefício pelo diálogo (fecha sem navegar, lista atualiza, toast
confirma); clicado na linha → abriu a tela de Detail nova, com
breadcrumb (Atendimentos > tipo > registro), autosave testado editando
a Quantidade (confirmado persistido via API) e aba Auditoria mostrando
o evento real de criação. Dado de teste removido via API ao final.

**Gatilho da Fase B:** sessão de backend dedicada, ou quando a próxima
sessão de revisão de módulos (People, Projects, Programs, Tasks,
Pantry, Deposit, Occurrences — mesma lista de sempre) chegar na vez do
Atendimento/Occurrences de novo.

## Botão "Árvore genealógica" de People ainda laranja (`variant: "action"`) (2026-11-19)

Ao padronizar o botão de ação extra do header do Detail da Atividade
("Registrar ocorrência", `actions-detail-layout-contract.tsx`) para
`variant: "default"` (azul, igual ao botão "Novo"), ficou confirmado que
o botão `family-tree` de People (`people-detail-layout-contract.tsx`)
continua em `variant: "action"` (laranja, `--action` do design system) —
usuário concordou que está fora do padrão, mas decidiu não mexer agora
porque o escopo da sessão era só Atividades.
**Gatilho:** quando o usuário pedir pra revisar People especificamente
(mesmo fluxo usado pra Atividades) — trocar `variant: "action"` por
`variant: "default"` em `PEOPLE_DETAIL_HEADER_ACTIONS` (chave
`family-tree`).

## `Activity.title` sem limite de tamanho no banco (2026-11-20)

Achado ao implementar a regra "coluna principal (nome) renderiza completa,
sem truncar" na tabela de Atividades (`docs/canonical-web-client-standard.md`,
seção "Tabela (`ListView`)"). Essa regra só é segura quando o campo por trás
já tem algum limite real - conferido pra `Activity.title`
(`backend/prisma/schema.prisma`): a coluna é `title String` **sem**
`@db.VarChar(n)`, e a migration confirma (`"title" TEXT NOT NULL` em
`0_init/migration.sql` e nas migrations mais recentes que tocam a tabela) -
ou seja, **não existe limite no banco** (Postgres `TEXT` é ilimitado). O
único limite hoje é `@MaxLength(160)` em `CreateProjectActionDto`/
`UpdateProjectActionDto` (`backend/src/modules/actions/dto/`) - validação de
aplicação, não constraint de schema; um registro inserido por outro caminho
(seed, script, migração de dados) não passa por esse DTO e não tem limite
nenhum.
**Gatilho:** se algum dia um título realmente longo (ou um bug/entrada
maliciosa que evita o DTO) aparecer e quebrar a tabela/relatório, ou numa
revisão deliberada de limites de campo - adicionar `@db.VarChar(160)` no
`schema.prisma` (migration aditiva, sem dado existente passa de 160 hoje
porque o DTO já bloqueia a criação/edição normal) pra o limite virar real,
não só de aplicação.

## Estender exclusão segura (soft delete + status terminal) pra Projects e People (2026-11-20)

Atividades ganhou o padrão oficial do projeto (ver
`docs/canonical-web-client-standard.md`, seção "Exclusão é sempre soft
delete, atrás de um status terminal do próprio módulo"): excluir só é
permitido com `status = INACTIVE`, e a exclusão em si é soft delete
(`deletedAt`), nunca remoção física. Decisão do usuário: regra vale pra
"todos os módulos", mas cada um foi implementado separadamente - só
Atividades foi feito nesta rodada.

- **Projects:** hoje `deleteProject` (`projects.service.ts`) é hard
  delete, só bloqueado se existir matrícula vinculada - sem conceito de
  status terminal. `ProjectStatus` hoje é `PLANNED | ACTIVE | CLOSED`,
  nenhum valor serve como "pronto pra excluir" (CLOSED significa
  "terminou com sucesso", não "foi criado por erro"). Precisa decidir:
  um 4º valor (`INACTIVE`, mesmo nome de Atividades) ou reaproveitar
  outra sinalização.
- **People:** já tem soft delete próprio (`status: 'Excluido'`, sem
  checagem de status anterior - qualquer pessoa pode ser "excluída"
  direto, por causa das dependências de sub-recursos sem cascade
  documentadas no próprio código). Decidir se vale a pena unificar com o
  novo padrão (exigir um status "Inativo" antes) ou deixar como está,
  já que resolve o mesmo problema de outro jeito e já está em produção
  de uso há mais tempo.

**Gatilho:** quando o usuário pedir pra revisar exclusão em
Projects/People especificamente (mesmo fluxo usado pra Atividades nesta
sessão) - decidir o status terminal de cada módulo antes de implementar,
não assumir que `INACTIVE` com esse nome exato se aplica igual.

## Modo escuro (dark mode) ainda sem mecanismo de troca (2026-11-20)

Levantamento feito a pedido do usuário, antes de crescer mais a base,
pra decidir se vale puxar pra agora ou adiar. **A fundação já está
pronta:** `globals.css` tem o par completo de tokens OKLCH
light+dark (`background`, `primary`, `secondary`, `muted`, `accent`,
`destructive`, `action`, `toolbar`, `sidebar`, `chart-1..5`, `border`,
`input`, `ring`) e o `@custom-variant dark (&:is(.dark *))` já existe;
todo componente shadcn e tudo que segue o padrão canônico
(`docs/canonical-web-client-standard.md`) já renderiza certo em dark
mode sem nenhuma mudança. **O que falta:**

1. Mecanismo de troca: não existe `next-themes`, `ThemeProvider`, botão
   de toggle nem persistência — só a classe `.dark` existe no CSS, sem
   nada que a ative hoje.
2. Cores "cruas" fora do token (grep em `frontend/src`, 659 arquivos
   `.ts`/`.tsx` no total): 40 arquivos / 99 ocorrências de cor Tailwind
   literal (`text-blue-600`, `bg-emerald-500` etc.) fora do sistema de
   tokens; 76 dessas ocorrências sem par `dark:` na mesma linha; **28
   arquivos sem nenhum `dark:` em lugar nenhum** — candidatos a ficar
   ilegíveis/com contraste ruim se o dark mode for ativado hoje. Mais 1
   arquivo (`web-client/views/GraphView/charts/HorizontalBarChartView.tsx`)
   com hex cru em `style={{}}` — paleta de gráfico precisa de estratégia
   própria dark-aware (escopo do skill de dataviz).
3. QA visual: com 11 módulos reais (`actions`, `core`, `deposit`,
   `occurrences`, `pantry`, `people`, `people-groups`, `programs`,
   `projects`, `tasks`, `nav`) × List+Detail+relations, são ~25-35 telas
   que só um olho humano valida (contraste/legibilidade não é algo que
   `tsc`/build pegam).

**Estimativa:** ~3-5 dias de trabalho real; ~80-85% do código é
automatizável (toggle é quase 100%, trocar cor crua por par `dark:`
seguindo o padrão já documentado é majoritariamente mecânico), mas
15-20% exige QA visual humana tela por tela — esse é o gargalo real,
não o código. Custo de adiar é linear, não exponencial (a fundação de
tokens já absorve qualquer tela nova que siga o padrão canônico
corretamente); o que cresce é só a lista de telas com cor crua pra
revisar e o tempo de QA acumulado.
**Gatilho:** início da Parte 5 (evolução de arquitetura), depois do
go-live — ou antes, se o usuário decidir puxar pra frente por conta
própria. Ao retomar: (1) instalar `next-themes` + toggle, (2) resolver
os 28 arquivos sem `dark:` seguindo os pares já usados no padrão
canônico (ex.: `text-blue-600 dark:text-blue-400`), (3) rodar o
app em dark mode módulo por módulo conferindo List, Detail e cada
relation.

## `onClose`/X do `DetailShell` sem uso depois da remoção do botão fechar (2026-11-19)

O botão X do header do `DetailShell.tsx` (voltava pra lista do módulo)
foi removido a pedido do usuário — já dá pra voltar pelo breadcrumb. A
prop `onClose` continua declarada em `DetailShellProps` e continua sendo
passada por todo module engine client page (~25 arquivos, um `onClose={...}`
por módulo: People, Projects, Tasks, Programs, Admin, Deposit, Pantry,
Occurrences, People-Groups etc.) — decisão do usuário foi deixar assim
por agora em vez de remover a plumbing inteira numa tarefa só de ajuste
visual.
**Gatilho:** numa próxima rodada de limpeza (ou quando mexer de novo no
`DetailShell`/`DetailShellEngine`) — remover `onClose` de
`DetailShellProps` (`components/layout/DetailShell.tsx`) e de
`DetailShellEngineProps` (`web-client/detail/DetailShellEngine.tsx`), e
apagar o prop `onClose={...}` de cada um dos ~25 call sites (viram
`router.push`/`backToList`/`close` sem consumidor — conferir se essas
funções auxiliares também ficam sem uso em algum desses arquivos e, se
sim, apagar junto).

## Criar pessoa sem sair do fluxo do Encontro (2026-11-21)

Na revisão da equipe hierárquica (Projeto→Atividade→Encontro), o cenário
original do usuário incluía "criar uma pessoa nova sem sair do Encontro"
ao marcar um responsável. Decidido **fora de escopo** nesta rodada — o
picker de responsáveis (`MeetingTeamPickerDialog`) só busca entre pessoas
já cadastradas (`listPeople`), igual o picker de Envolvidos da Ocorrência
(`OccurrencePeoplePickerDialog`), nenhum dos dois cria pessoa inline.
**Gatilho:** quando o usuário pedir esse atalho especificamente — exige
decidir um formulário mínimo de criação de Person dentro do diálogo
(nome + o mínimo pra não duplicar cadastro) e cuidado com duplicata (gente
já cadastrada com nome parecido/errado na busca).

## Equipe individual do Projeto/Atividade sem limite de papéis coerente com o nível (2026-11-21)

Os 3 níveis de equipe (Projeto, Atividade, Encontro) reusam o mesmo enum
`ActionPeopleParticipationRole` (`PARTICIPANTE/FACILITADOR/APOIO/
VOLUNTARIO/RESPONSAVEL_TECNICO/CONVIDADO`) — decisão explícita do usuário
("mesmo enum nos 3 níveis"). Isso significa que o papel "Participante" (que
semanticamente é mais de Atividade/Encontro) também aparece como opção ao
cadastrar alguém direto na equipe do Projeto, sem nenhuma filtragem por
nível. **Gatilho:** se, na prática, usuários começarem a cadastrar papéis
sem sentido no nível errado (ex. "Convidado" direto no Projeto todo), vale
revisitar — seja com um subconjunto de opções por nível, seja com um enum
próprio por nível (viraria migração aditiva simples).

## Rotas standalone de criação de Entrada/Saída do Pantry/Deposit ficaram sem link depois do diálogo (2026-11-22)

Ao trocar "Nova entrada"/"Nova saída" (relations de Item/Entrada) de
navegação pra diálogo de criação rápida, descobri que `/pantry/entries`
e `/pantry/exits` (e os equivalentes de Deposit) **não existem como grid
própria** — só redirecionam pra `/pantry/stock`. Ou seja,
`PantryEntryNewEngineClientPage`/`PantryExitNewEngineClientPage` (rotas
`/new`) ficaram sem nenhum botão apontando pra elas no fluxo normal da
aplicação (ainda funcionam se alguém acessar a URL direto, e
`createModuleWindowAction` continua as registrando no sistema de
janelas). Não apaguei por não ser o pedido desta rodada e por não ter
certeza se o sistema de janelas/command-palette depende dessas rotas em
outro lugar.
**Gatilho:** auditoria de código morto do frontend (ou a limpeza geral
já prevista no plano) — confirmar se há outro consumidor das rotas `/new`
de Entrada/Saída antes de decidir remover; se não houver, apagar as
páginas, os `createModuleWindowAction` correspondentes e as entradas
`entriesNew`/`exitsNew` de `PANTRY_ROUTES`/`DEPOSIT_ROUTES`.

## SQL cru escrito com sintaxe de MySQL rodando em Postgres (2026-11-22)

`pantry.service.ts`/`deposit.service.ts` (`listHistory`) tinham
identificador entre crase (`` `group` ``, `` `PantryEntry` ``) e `LIKE`
sem diferenciação de caixa - sintaxe/comportamento de MySQL, não do
Postgres real do projeto. Sempre quebrava (nunca foi exercitado antes por
falta de dado nesses 2 módulos) - corrigido nesta rodada (ver `PLAN.md`,
entrada "Correção: Pantry/Deposit"). **Gatilho:** se aparecer mais algum
`$queryRaw`/`Prisma.sql` em outro módulo (grep por `Prisma.sql` no
backend) escrito antes dessa descoberta, vale revisar com a mesma lente -
identificador mixed-case sem aspas duplas e `LIKE` sem `ILIKE` são os 2
sinais de que o código foi pensado pro banco errado.

## Colunas `notes` de Pantry/Deposit (Item/Entrada/Saída) só pararam de ser lidas/escritas, não foram dropadas (2026-11-22)

O campo `notes` (livre, duplicava o Metadata/`internalNotes`) foi removido
do app inteiro (DTOs, services, tipos de API, contracts, engine pages,
colunas de relation - ver `PLAN.md`, entrada "Correção: Pantry/Deposit -
scroll/pin da tabela, padding do Metadata, campo notes duplicado") mas as
colunas `notes` em si continuam no banco (`PantryItem`/`PantryEntry`/
`PantryExit`/`DepositItem`/`DepositEntry`/`DepositExit`) - por regra do
projeto (`AGENTS.md`: "remover ou renomear coluna leva dois deploys,
expandir depois contrair"), esta rodada só fez a fase "expandir" (parar de
ler/escrever). **Gatilho:** depois que o deploy que remove o código (fase
atual) estiver em produção por tempo suficiente pra confirmar que nada
mais lê essas colunas (nenhum relatório externo, nenhuma integração via
banco direto) - criar a migration `prisma migrate dev` que faz
`DROP COLUMN "notes"` nas 6 tabelas.

## People - feature "Benefícios" órfã, sem aba e sem link no app (achado na Fase 5, 2026-11-22)

`frontend/src/modules/people/features/benefits/` existe completo
(painel, formulário, Detail própria), mas `BenefitsPanel` só é um alias
que devolve `<PeopleFinancialRelationsPanel>` - nenhuma aba de People
renderiza esse feature (a relation "Financeiro" já cobre Renda/Gasto/
Transferência/Benefício, incluindo o `entryType: "BENEFIT"`). As rotas
`/people/[id]/benefits/new` e `/people/[id]/benefits/[benefitId]` e os
endpoints de backend `:id/benefits` (`backend/src/modules/people/
people.controller.ts`) continuam existindo e funcionando, só inacessíveis
pela UI. Não apaguei na Fase 5 (não era o pedido da rodada e apagar sem
confirmar arrisca perder trabalho em andamento). **Gatilho:** auditoria de
código morto do frontend (mesma already-backlogada pra Tasks `/new`) -
confirmar que nada mais referencia esse feature e, se não houver, apagar
`features/benefits/`, as rotas Next.js e os endpoints/DTOs específicos de
`:id/benefits` do backend (mantendo o endpoint genérico de
`financial-entries` com `entryType: "BENEFIT"`, que é o caminho real hoje).

## Nome duplicado em catálogo (`ActivityType`/`Eixo`) retorna 500 genérico em vez de 400 amigável (achado na Fase 5 do plano de Oficinas/Percursos, 2026-11-29)

Nenhum dos módulos de catálogo simples (`ActivityType` em
`actions.service.ts`, `Eixo` em `eixos.service.ts`) captura a violação
de constraint única do Postgres (`P2002`) no `create`/`update` - o
Nest deixa vazar como `500 Internal server error` em vez de um `400`
com mensagem tipo "Já existe um eixo com esse nome". Testado manualmente
na Fase 5: criar dois Eixos com o mesmo nome reproduz o 500. Não é
regressão desta fase - é o comportamento já existente de `ActivityType`,
só ficou mais visível porque `Eixo` é a primeira tela nova que expõe
esse CRUD de catálogo direto pro usuário final (`ActivityType` nunca
teve tela própria). O único módulo que já trata isso hoje é
`registration.service.ts` (cadastro público de instituição). **Gatilho:**
quando outro catálogo simples ganhar tela própria (ex.: `Percurso` na
Fase 6) ou se um usuário real reportar o 500 - criar um helper
compartilhado (`core/utils/`) que envolve `create`/`update` desses
serviços e traduz `P2002` em `BadRequestException` amigável, aplicado
de uma vez em `ActivityType`, `Eixo` e qualquer catálogo seguinte, em
vez de corrigir um por um.

## Dropar `ActionOccurrenceTeamGroup` do schema (achado na Fase 11, sub-entrega 1, 2026-12-02)

`teamPeopleGroupIds`/"Educadores/Equipe" foi removido por completo dos
3 DTOs/métodos de Encontro (criar 1, editar 1, criar em lote) na Fase
11 (sub-entrega 1) - confirmado sem nenhum uso em nenhuma tela do
frontend. A tabela `ActionOccurrenceTeamGroup` (schema) e seu cascade
de exclusão em `deleteActionOccurrence` continuam de propósito, só pra
limpar linhas históricas de Encontros criados antes desta mudança.
**Gatilho:** quando se confirmar que não há uso real/histórico que
dependa dessa tabela (ex.: nenhum relatório/export a referencia) -
dropar via migration "contrair" (2 deploys: parar de escrever primeiro
- já feito -, depois remover a tabela).

## Troca de facilitador em lote e mover série pra outro dia da semana (escopo recusado na Fase 11, sub-entrega 2, 2026-12-02)

Decisão ao planejar "editar série" (J2-03): a edição em lote cobre só
horário (início/término) e Sala de cada Encontro, dentro do próprio dia
já definido - não cobre (1) trocar facilitador em N Encontros de uma vez
(é uma operação M:N diferente - várias `MeetingTeamParticipation` por
Encontro, decisão de "substituir" vs. "adicionar mais um" - e não é o
verbo principal da jornada J2-03) nem (2) mover a série inteira pra
outro(s) dia(s) da semana (regenerar datas, não só a hora - pra isso já
existe "cancelar + recriar", J2-05). **Gatilho:** se o usuário pedir
qualquer um dos dois depois de usar "Editar série" e sentir falta.

## `ACTION_MANAGE_TEXT.report`/`action-report.constants.ts` são código órfão, sem nenhuma tela ligada (achado na Fase 13, 2026-12-02)

Ao planejar o relatório do Encontro (J5-04), a referência do próprio
plano ("mesmo princípio já usado no relatório da Oficina") se mostrou
desatualizada: confirmado em código que não existe hoje nenhuma
aba/rota/endpoint de "Relatório" funcionando no nível da Oficina -
`ACTION_MANAGE_TEXT.report` (`action-manage.constants.ts`) e todo o
arquivo `action-report.constants.ts` (`ACTION_REPORT_TEXT`) não são
importados por nenhum componente. Sobraram de uma versão anterior da
tela de Oficina (commit `3376cac`, "FASE 3 — OPERAÇÃO DIÁRIA", 2026-02-17),
antes da reescrita pro padrão atual de `tabTemplates`/engine. Não
apagado nesta rodada (fora do escopo da Fase 13, que é sobre o
Encontro, não a Oficina). **Gatilho:** se a Oficina também ganhar uma
aba "Relatório" (mesmo padrão agora criado pro Encontro na Fase 13) -
nesse caso os textos podem servir de referência antes de apagar; ou,
se ninguém pedir isso, apagar os dois na próxima limpeza de código
morto do frontend.

## Enviar relatório do Encontro ao Coordenador Pedagógico (escopo recusado na Fase 13, 2026-12-02)

J5-04 menciona "pode ser enviado ao Coordenador Pedagógico na
conclusão" - sem decisão nem gatilho definido pra isso (diferente da
Fase 16/Pendências, que é genérica mas não tem nenhum gatilho hoje
amarrado a relatório de Encontro). Fase 13 entregou só a
visualização/preenchimento do relatório (aba "Relatório" no Detail do
Encontro, com Imprimir). **Gatilho:** se o usuário pedir - a
implementação natural é um botão "Enviar ao Coordenador" que cria uma
`Pendencia` (Fase 16) vinculada ao Encontro.

## Navegação — agrupar módulos por fluxo de negócio: implementado em 2026-12-04

Pedido do usuário em 2026-12-04, decidido e implementado na mesma
sessão - ver `PLAN.md` ("Navegação — agrupar módulos por fluxo de
negócio") pela evidência completa. Não é mais pendência.

**Correção (mesmo dia, 2026-12-04):** o item original aqui dizia que
`people-groups` tinha ficado de fora por ser módulo "fantasma" (decisão
de arquitetura pendente). Isso estava errado - baseado numa informação
desatualizada de `docs/roteiro-evolucao-tecnica.md` (11/11), nunca
reconferida contra o código. `people-groups` já é módulo real desde
11/11/2026 (commit `91fd0f1` - `PeopleSegment` removido por completo,
`PeopleGroup` ganhou `groupType`/`purpose` pra absorver o conceito de
segmento). Ele **entrou sim** no fluxo "Pessoas" via `parentHref` -
ver `PLAN.md`. Não há gatilho nenhum pendente aqui.

Fora do escopo desta rodada, registrado agora com gatilho próprio:

- O bloco comentado em `pantry/manifest.ts:19-49` (Itens/Entradas/Saídas/
  Doadores sob "Despensa") não foi reativado - continua sem rota própria
  pra Entradas/Saídas (mesmo gap já registrado na entrada "Rotas
  standalone de criação de Entrada/Saída do Pantry/Deposit" acima).
  **Gatilho:** o mesmo da entrada original.
- `ModuleFlowSwitcher` (novo, `components/layout/ModuleFlowSwitcher.tsx`)
  não foi aplicado a Pantry/Deposit nem substituiu
  `PantryHeaderNav`/`DepositHeaderNav` - os dois mecanismos convivem
  (um resolvido por fluxo/pathname no header, outro hardcoded por action
  na toolbar). **Gatilho:** se algum dia fizer sentido unificar os dois
  padrões, ou se Pantry/Deposit entrarem num fluxo maior (ex.: com
  `deposit`/`pantry` ganhando módulos vizinhos).

## Pantry/Deposit (history/stock) ainda sem o layout de paginação compacta do Bloco B (2026-12-04)

Pedido do usuário em 2026-12-04, registrado como adiado (não é bug, é
rollout futuro). Ver `docs/terceiro-gestor-plano-revisao-ui-tela-por-tela.md`
("Bloco B") pela evidência completa do rollout já feito.

O Bloco B (paginação compacta no painel de busca, `PaginationCompact`
no `leftSlot`, rodapé `PaginationBar` removido) foi aplicado em 21
telas de lista (as 20 originais + `attendances`, achada depois). Ficaram
de fora de propósito as 4 telas que usam paginação **server-side** (não
fazem slice client-side, então o hook `usePaginatedRows` do Bloco A não
se aplica):

- `deposit/features/history/ui/deposit-history-module-client-page.tsx`
- `deposit/features/stock/ui/deposit-stock-module-client-page.tsx`
- `pantry/features/history/ui/pantry-history-module-client-page.tsx`
- `pantry/features/stock/ui/pantry-stock-module-client-page.tsx`

**Gatilho:** quando alguém for revisar Pantry/Deposit de novo (ou pedir
visual consistente entre todas as telas de lista), desenhar uma versão
do `PaginationCompact` que aceite `pageCount`/`pageIndex` vindos do
servidor (hoje o componente só recebe esses dois valores já prontos,
então a adaptação é só no call site, não no componente) e trocar o
`PaginationBar` do rodapé dessas 4 telas pelo mesmo `leftSlot`.

## Padrão novo de picker de pessoa (Bloco E): rollout concluído em 2026-12-09

Pedido do usuário em 2026-12-06 (piloto) e 2026-12-09 ("continua
organizando as telas"). Os 11 `*-picker-dialog.tsx` de pessoa/vínculo
já estão no padrão (busca+filtro completo via `SearchPanelMenu`,
paginação compacta com contagem, checkbox com "selecionar todos" onde
o destino aceita lote, foto abre perfil). Ver
`docs/terceiro-gestor-plano-revisao-ui-tela-por-tela.md` ("Bloco E")
pela evidência completa de cada arquivo. **Não é mais pendência** -
falta só o teste manual real do usuário em cada tela (mesma disciplina
de todas as rodadas anteriores).

## Filtro por campo não existe no picker de Grupos do Projeto (achado no rollout do Bloco E, 2026-12-09)

`project-people-group-picker-dialog.tsx` (entidade `PeopleGroup`) ficou
sem `SearchPanelMenu`/filtro por campo de propósito - `listPeopleGroups`
só aceita parâmetros escalares fixos (`groupType`/`category`/
`isActive`/`ageMin`/`ageMax`), não um filtro genérico por `Domain` como
`listPeople` tem; o data-provider REST de people-groups
(`web-client/data-provider/rest/people-groups.ts#searchPeopleGroups`)
nem repassa `args.domain` pra API hoje, então a tela de lista de Grupos
(se usar esse provider) também não filtra por `Domain`, só por busca
textual - mesmo gap, não é exclusivo do picker.

**Gatilho:** se o usuário pedir filtro por campo nessa tela/picker -
precisa de: 1) `listPeopleGroups` aceitar um `filters` genérico (como
`/people` já aceita, serializado do mesmo jeito); 2) o backend
(`buildPeopleGroupsWhere` ou equivalente) suportar esse formato; 3)
`searchPeopleGroups` passar a repassar `args.domain`.

## Filtro por "Grupo" não existe (achado durante o teste do novo padrão de picker, 2026-12-06)

Pedido do usuário em 2026-12-06 ("seleciona o campo grupo e aparece um
select pra selecionar o grupo") - investigado, não implementado:
decisão explícita do usuário foi testar o resto primeiro e decidir
depois se vale abrir esta frente agora.

"Grupo" (`ApiPerson.peopleGroups`, adicionado em 2026-12-06 só como
coluna de exibição) **não é filtrável** hoje:

- Não existe em `peopleSearchView.fields` (`web-client/registry/searchViews/people.ts`).
- O backend (`buildPeopleWhere` em `backend/src/modules/people/people.filters.ts`)
  não tem nenhuma cláusula pra filtrar por grupo - seria um `where`
  relacional (`peopleGroupParticipations.some({ peopleGroupId, isActive: true, deletedAt: null })`),
  não um campo escalar como os outros filtros de `/people`.
- As opções do Select não podem ser um enum estático (como
  `SEX_LABELS`/`STATUS_LABELS` hoje) - precisam da lista real de
  `PeopleGroup` do tenant, carregada dinamicamente (endpoint já existe:
  `listPeopleGroups`).

**Gatilho:** se o usuário pedir pra implementar o filtro por Grupo -
precisa de: 1) uma cláusula nova em `buildPeopleWhere` pro campo
"grupo" (relacional, não escalar); 2) um campo novo em
`peopleSearchView.fields` com um jeito de alimentar `options`
dinamicamente (hoje `SearchFieldDefinition.options` é estático,
definido no catálogo - pode precisar de um pequeno ajuste de tipo, ou
resolver via `valueSuggestions` se aceitável buscar só os grupos já
vistos na página atual, com a mesma limitação aceita hoje pra tags).

## `SearchViewDefinition.presets` virou dado morto depois da revisão do `SearchPanelMenu` (2026-12-09)

A revisão de layout do menu de busca (ver
`docs/terceiro-gestor-plano-revisao-ui-tela-por-tela.md`, Bloco D) parou
de renderizar `searchView.presets` - decisão do usuário: "filtro
pronto" agora é papel dos Favoritos, não de uma lista fixa por módulo.
`SearchPanelMenu.tsx` não lê mais esse campo (`allowPresets` foi
removido do componente), mas os **18 arquivos** em
`web-client/registry/searchViews/*.ts` continuam declarando `presets:
[...]` - dado que não tem mais nenhum leitor em lugar nenhum do
frontend (confirmado por grep, 2026-12-09).

**Gatilho:** limpeza de código morto - apagar o campo `presets` de
`SearchViewDefinition`/`SearchViewFeatureConfig`
(`web-client/search/types.ts`) e dos 18 arquivos de `searchViews/` que
o declaram, quando alguém for tocar nesses arquivos de novo por outro
motivo (não vale abrir os 18 só por isso agora).

## Anexos (attachments) em Usuário/Perfil - decisão: não implementar (2026-12-10, fechado em 2026-12-11)

Ao corrigir o Bloco G (admin) pra seguir o mesmo padrão de metadata dos
outros módulos (`StandardDetailMetadataSide` com tags/notas/anexos/
auditoria), implementei **tags + notas** pras 3 entidades (`Tenant`,
`User`, `Role` - migration aditiva `tags String? @db.Text` +
`internalNotes String? @db.Text`, mesmo formato que `Program`/
`Project`/etc. já usam) em 2026-12-09, e **anexos pro Tenant** em
2026-12-10 (pedido real do usuário - ONGs precisam manter documentos
como Estatuto, Balancete e Prestações de Contas atualizados): modelo
`TenantAttachment` (migration aditiva, mesmo formato de
`ProgramAttachment`/etc.), categoria de upload própria
`tenant-attachments` (`core/files`, **não** pública - diferente da
categoria `tenants` já existente, usada só pro logo, que é pública de
propósito), endpoints `POST`/`DELETE /tenants/me/attachments[...]` e a
aba Anexos no painel lateral, na mesma ordem dos outros módulos
(tags, notas, anexos, auditoria).

**Anexos em Usuário e Perfil continuam de fora** - não há pedido real
pra eles ainda, e diferente de Tenant (uma entrega única, óbvia:
documentos institucionais), não está claro qual seria o conteúdo real
de um anexo por Usuário ou por Perfil.

**Decisão do usuário em 2026-12-11:** não precisa ter anexo pra
Usuário/Perfil - fechado, não é mais um "adiado com gatilho", é uma
decisão de produto. Só revisitar se o próprio usuário trouxer o
assunto de novo no futuro (sem gatilho automático).

## Tradução de ação/entidade de auditoria duplicada em 3 lugares, cada um do seu jeito (achado em 2026-12-11, resolvido em 2026-12-11)

Ao repaginar as telas de Administração > Auditoria pra pt-BR (Bloco G,
8ª correção), criei `web-client/detail/audit-entity-labels.ts`
(`resolveAuditEntityLabel`/`resolveAuditFieldLabel`) e reaproveitei
`resolveAuditActionLabel`/`resolveAuditTone` de
`web-client/detail/audit-feed-utils.ts` (que já existiam, usados só
pela aba "Auditoria" do metadata de cada registro). Durante a pesquisa
achei que **esse já é o 3º lugar** que traduz ação/entidade de
auditoria, cada um com um padrão diferente:

1. `audit-feed-utils.ts` (aba Auditoria do metadata por registro) -
   verbos no passivo ("Criado"/"Atualizado"/"Removido").
2. `admin-detail-layouts.tsx`/`admin-audit-list-module-client-page.tsx`
   (telas de Administração > Auditoria, novo nesta correção) - reusa
   o padrão acima.
3. `core-dashboard-client-page.tsx` (`ENTITY_LABELS` +
   `describeAuditAction`) - **mapa de entidade próprio, menor** (~10
   entradas) **e verbos no ativo** ("Criou"/"Atualizou"/"Excluiu"),
   diferente do padrão 1/2. Tem uma entrada errada:
   `ProjectAction: "Ação"` - não existe model `ProjectAction` no
   Prisma, o model real que gera essas linhas de auditoria é
   `Activity`. Também diverge em `ProjectEnrollment` → "Matrícula",
   enquanto o padrão novo usa "Participante" (bate com o nome real da
   aba na tela de Projetos).

Não toquei no dashboard na correção original porque o pedido do
usuário tinha sido só nas telas de Auditoria da Administração.

**Resolvido em 2026-12-11** (usuário pediu explicitamente, no mesmo
dia): `core-dashboard-client-page.tsx` - removidos `ENTITY_LABELS`
(junto com a entrada morta `ProjectAction: "Ação"`, model que não
existe) e `describeAuditAction` locais; "Atividades recentes" agora
usa `resolveAuditEntityLabel`/`resolveAuditActionLabel`, igual os
outros 2 lugares. **Mudança de frase, não só de palavra:** o texto
era "Criou Pessoa" (verbo ativo + entidade); `resolveAuditActionLabel`
é no passivo invariável ("Criado"/"Atualizado"/"Removido", sem
concordância de gênero/número com a entidade - "Criado Pessoa" seria
gramaticalmente errado), então a frase virou "Pessoa • Atualizado"
(entidade + separador + ação), o mesmo formato já usado no cabeçalho
da tela de Auditoria da Administração - evita o problema de
concordância e fica visualmente consistente com o resto do app.
`ProjectEnrollment` agora mostra "Participante" (era "Matrícula").
**Evidência:** `cd frontend && npx tsc --noEmit` → 0 erros; `npx
eslint src/modules/core/features/dashboard/ui/core-dashboard-client-page.tsx`
→ 2 problemas, `react-hooks/set-state-in-effect` pré-existentes, sem
relação com esta mudança; `npm run build` → sucesso.

## Bloco D, Tarefa D4 — filtro por campo de referência/`uuid` via picker do Bloco E (adiado em 2026-12-11)

`FilterFieldList.tsx`/`FilterFieldValueEditor.tsx` (Bloco D) cobrem
hoje `text`/`number`/`date`/`boolean`/`select`/`enum`/`multi-select`
e campo sem `options` estáticas (via `valueSuggestions`). O único tipo
que falta é "referência a outra entidade" (ex.: filtrar Ocorrência por
"Pessoa envolvida", hoje texto livre com `contains`) - a ideia (ver
Bloco D no plano) é abrir o mesmo picker consolidado do Bloco E em
modo "selecionar 1 valor de filtro".

Não foi implementado porque **nenhum campo de nenhum `SearchViewDefinition`
hoje é declarado como tipo referência/`uuid`** - não tem onde testar
isso de verdade ainda. Revisado com o usuário em 2026-12-11
(`FilterFieldList.tsx`) - decisão: deixar como está, não implementar
D4 adiantado sem um caso real.

**Gatilho:** quando um módulo precisar filtrar por um campo que é de
fato uma referência a outra entidade (ex. Ocorrência por Pessoa,
Encaminhamento por Rede de destino) - nesse momento, declarar o campo
como tipo referência no `SearchViewDefinition` correspondente e
implementar D4 usando o picker do Bloco E já pronto pra aquele tipo de
entidade.

**Confirmado em 2026-12-11:** pausado, revisar só na próxima versão
(release) do produto - sem prioridade até lá.

## Bloco F, itens F5/F6 + rollout de `GraphView` pros 7 módulos sem gráfico (adiado em 2026-12-11)

Bloco F encerrado com F1-F4 (bugs reais, confirmados pelo usuário em
2026-12-06). Dois itens de melhoria de usabilidade (não bugs) e o
rollout de `GraphView` pros módulos que ainda não têm (`eixos`,
`percursos`, `salas`, `trilhas`, `occurrences`, `cases`, `pendencias` -
ver matriz da Parte 2 do plano) ficaram de fora dessa rodada por não
terem sido pedidos.

- **F5:** unificar o caminho duplo de campo de data no agrupamento
  (`groupBy` direto em bucket fixo "dia" vs. `timeField` com seletor
  de granularidade Dia/Semana/Mês/Trimestre/Ano) - mostrar o seletor
  de granularidade também quando o campo de `groupBy` for tipo `date`.
- **F6:** altura do gráfico adaptar ao volume de dados pra todos os
  tipos (hoje só `bar_horizontal` cresce com a quantidade de
  categorias; bar/line/area vertical ficam fixos em 520px).
- **Rollout:** configurar `GraphBuilderConfig` + campos pros 7 módulos
  que não têm `GraphView` hoje.

**Decisão do usuário em 2026-12-11:** adiar os 3 pra outro momento.
Quando entrar, o rollout de `GraphView` **não é em lote nos 7 módulos
de uma vez** - só módulo por módulo, nas telas em que efetivamente
fizer sentido ter gráfico (não é automático só porque a tela existe).

**Gatilho:** pedido real do usuário por gráfico numa tela específica
dessas 7, ou por qualquer um dos 2 ajustes de usabilidade (F5/F6).

## Tarefas (Checklist/Subtarefas/Dependências) continuam no mecanismo antigo de relation (adiado em 2026-12-11)

No plano de padronização das abas de relação pro padrão
`RelationListHost`/`DetailRelationTablePanel` (ver `PLAN.md`), as 3
abas de relação do módulo Tasks (`tasks-detail-layout-contract.tsx`,
entrada `relations:`) ainda usam o mecanismo antigo
(`DetailRelationConfig`/`DetailRelationsRenderer` - busca simples, sem
Colunas/Agrupar).

**Decisão do usuário em 2026-12-11:** não migrar agora - Tasks é
módulo desativado (ver entrada "Tasks desativado (não é módulo de
negócio)" neste mesmo backlog), não vale o esforço de padronizar uma
tela que não está em uso.

**Gatilho:** se o Tasks for reativado como módulo de negócio de
verdade (gatilho já descrito na entrada "Tasks desativado") - migrar
junto com qualquer outra revisão de convenção que essa reativação
exigir.

**Confirmado em 2026-12-11:** pausado, revisar só na próxima versão
(release) do produto - sem prioridade até lá.
