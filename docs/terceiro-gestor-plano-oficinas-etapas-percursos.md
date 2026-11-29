# Terceiro Gestor — Plano: Oficina, Percurso e Gestão de Pessoas no Módulo de Projetos

*Documento de avaliação para decisão — não é um plano aprovado.*
*Nada aqui deve ser implementado sem confirmação explícita dos pontos
da seção 4. Relacionado:
`docs/terceiro-gestor-plano-de-desenvolvimento-modulos-atendimento-e-projetos.md`
(plano mestre de Atendimento/Projetos, Fases 1-9) e `docs/backlog.md`
§"Módulos Atendimento / Gestão de Projetos" (registro cru, datado, dos
achados que originaram este documento).*

## Histórico desta avaliação

- **2026-11-25 (manhã):** proposta original trazida pelo usuário —
  evoluir Programa→Projeto→Oficina→Encontro e acrescentar uma camada
  de gamificação ("Percurso"/Nível/Requisito/Conquistas/Pendências).
  Primeira avaliação escrita: a maior parte da estrutura já existia sob
  outros nomes; a parte nova de verdade era só a gamificação.
- **2026-11-25 (tarde):** o usuário testou o fluxo completo
  (Programa→Projeto→Oficina→Encontro, incluindo gestão de pessoas em
  cada etapa) e trouxe dois tipos de achado: (a) uma lista concreta de
  problemas de UX/gestão de pessoas nas telas já existentes; (b) duas
  correções de nomenclatura — "Oficina" deve ser o rótulo final (não
  "Atividade"), e "Percurso" é a temática que o Encontro trabalha (não
  o deslocamento entre Grupos do sentido SISC/RMA).
- **2026-11-25 (fechamento, este documento):** consolida as duas
  rodadas numa visão só, com as fases de implementação já reordenadas
  pela nomenclatura corrigida e pelos achados de gestão de pessoas —
  substitui as duas versões anteriores deste arquivo.

## 0. Como ler este documento

1. **Seção 1** fixa a nomenclatura final e mapeia cada conceito da
   proposta pro que já existe no código — ler isto primeiro evita
   reconstruir o que já está pronto.
2. **Seção 2** é o achado mais urgente, por vir de teste de fluxo real
   (não de proposta teórica): como a gestão de pessoas vinculadas a
   Projeto/Oficina/Encontro tem hoje dois padrões concorrentes e pelo
   menos um bug real.
3. **Seção 3** cobre as divergências técnicas mais finas da proposta
   original (versionamento, faixa etária, sobreposição de horário,
   Etapa vs. Meta).
4. **Seção 4** lista toda decisão que só o usuário pode tomar, cada uma
   com recomendação.
5. **Seção 5** é o plano de implementação propriamente dito — processo
   por processo, separado em fases testáveis, na ordem recomendada.

## 1. Nomenclatura final e mapeamento conceitual

| Conceito | Nome final | Já existe como | Situação |
| --- | --- | --- | --- |
| Tenant/Programa/Projeto | Tenant/Programa/Projeto | `Tenant`/`Program`/`Project` | Igual, sem mudança |
| Atividade (termo antigo) | **Oficina** | `Activity` (`@@map("ProjectAction")`) | **Já existe** — só o rótulo muda, ver seção 5 Fase 0. Evita a colisão real que facilitadores já sentem entre "Atividade" (a oferta) e "Encontro" (a sessão do dia, que no dia a dia já chamam de "atividade") |
| Oficina-modelo (catálogo reutilizável, tema/eixo/faixas/sensível) | **Oficina-modelo** | `ActivityType` (`@@map("ActionType")`) | **Existe só a casca** — hoje é `name`+`description`+`target`+`isActive`, sem tema/eixo/faixas aplicáveis/flag sensível/versionamento |
| Encontro | Encontro | `Meeting` (`@@map("ActionOccurrence")`) | Igual |
| Percurso (deslocamento entre Grupos, sentido SISC/RMA) | **não usar "Percurso" pra isso** | Não implementado; se vier a ser implementado, nomear diferente (ex. `motivoDesligamentoGrupo`/"Transferência de Grupo") pra não colidir com o Percurso abaixo | Ver nota de colisão de nome logo adiante |
| Percurso (temática/trilha de conteúdo que o Encontro trabalha) | **Percurso** | Não existe | Net-new, mas barato — ver seção 5 Fase 5 |
| Etapa (bloco de calendário do Projeto, só "quando") | **Etapa** | Não existe. `Goal` é parecido mas sem datas | Net-new, escopo menor que a proposta original (perdeu o "eixo" pro Percurso) |
| Encontro × Grupo N:N | — | `ActionOccurrencePeopleGroup` (+ `ActionOccurrenceTeamGroup` pra equipe) | **Já existe e já é N:N** — `actions.service.ts` já aceita `peopleGroupIds` (plural) na criação/edição de Encontro. Achado já corrigido em `docs/backlog.md` (um registro antigo dizia o contrário) |
| Fases do encontro (Perceber/Refletir/Agir) | — | `Meeting.planHtml`/`executedHtml`/`conclusionHtml` | 3 campos de texto livre, não uma tabela estruturada por fase nomeada |
| Presença | — | `MeetingAttendance` (`@@map("ProjectActionAttendance")`) | Vinculada a `ProjectEnrollment`, já tem `qualityScore`/`qualityNotes`/`isHighlight` por pessoa por Encontro — reaproveitado pelo Percurso, ver Fase 5 |
| Matrícula no projeto | — | `ProjectEnrollment` | Igual |
| People-group com faixa etária | — | `PeopleGroup.ageMin`/`ageMax` | Campo já existe, mas nunca é comparado com a idade real da pessoa — ver Fase 7 |
| Vínculo pessoa↔grupo com histórico | — | `PeopleGroupParticipation` (`isActive`/`startsAt`/`endsAt`) | Igual |
| Acesso ao Encontro (matrícula + grupo agendado) | — | `listEligibleProjectActionPeople` em `actions.service.ts:2440` | Parcial — hoje calcula pelos grupos da Oficina/Projeto, não pelos grupos do Encontro específico — ver Fase 8 |
| Restrição de sobreposição de horário | — | Não existe | Net-new — ver Fase 8 e nota técnica 3.3 |
| Nível/Requisito/Matrícula/Progresso/Evento (gamificação) | **Trilha** (camada opcional sobre Percurso) | Não existe nada | Net-new, mas agora uma extensão do Percurso, não um módulo do zero — ver Fase 9 |
| Conquistas (selos) | Conquistas | Não existe | Net-new, desacoplado — só depois da Fase 9 |
| Pendências (fila da equipe técnica) | Pendências | Não existe como módulo próprio | Net-new — ver Fase 11 |

**Nota de colisão de nome:** `docs/pesquisa-de-mercado-modulo-scfv.md`
(pesquisa regulatória SISC/RMA, ainda ativa) usa "percurso" num sentido
diferente do adotado aqui — lá é o usuário migrando entre People-groups
ao longo do tempo (ex.: troca de faixa etária). A decisão final, depois
de dois ciclos de revisão nesta mesma data, é: **"Percurso" fica com o
sentido de temática/trilha de conteúdo do Encontro** (o que esta
proposta sempre quis dizer na prática da instituição); se o conceito do
SISC precisar virar funcionalidade um dia, deve receber **outro nome**
pra não reabrir a ambiguidade.

## 2. Gestão de pessoas — achados do teste de fluxo

Esta seção documenta, de forma pronta pra virar implementação, os
achados do teste de fluxo completo (Programa→Projeto→Oficina→Encontro)
registrados em `docs/backlog.md` §"Revisão do Módulo de Projetos". O
fio condutor de quase todos os pontos: **o projeto tem dois padrões
concorrentes de vínculo de pessoa** — (a) fan-out de Grupo gerando um
registro direto e independente, e (b) picker de pessoa direto, sem
relação com Grupo nem com a Equipe já registrada em nível superior —
espalhados de forma inconsistente entre Projeto, Oficina e Encontro.
Unificar esse padrão (Fase 1 e 2, seção 5) resolve a maioria dos pontos
abaixo de uma vez, em vez de corrigir tela por tela.

### 2.1 Projeto

1. Abas "Equipe", "Metas", "Financiamento" sem contador de quantidade
   — as outras abas do padrão canônico têm.
2. Aba Equipe: o diálogo de adicionar pessoa precisa de filtro por
   Grupo (ex.: só mostrar quem está no Grupo "Funcionário") — hoje é
   busca livre em todas as pessoas do tenant.
3. Aba Equipe: não permite atualizar o vínculo (papel/role) de uma
   pessoa já adicionada — só adicionar/remover.
4. Aba Participantes: falta a automação que a Oficina já tem (ver
   `syncParticipantPeopleGroupScope` em `actions.service.ts:792-855`)
   — selecionar um Grupo-alvo no Projeto não inscreve automaticamente
   (`ProjectEnrollment`) os membros do Grupo. **Mas antes de só copiar
   o padrão da Oficina pro Projeto, vale resolver uma dúvida de
   arquitetura mais funda:** o fan-out atual da Oficina cria um vínculo
   direto e **independente** do Grupo de origem — sair do Grupo depois
   não desfaz a participação. Pode não ser o que se quer: o ideal seria
   a saída do Grupo encerrar a participação automaticamente (ou não, se
   a pessoa foi remanejada pra outro Grupo que também participa do
   mesmo Projeto), com a gestão centralizada no People-group, não
   duplicada em cada Projeto/Oficina. A complicação real: uma pessoa
   pode estar em N projetos ao mesmo tempo via Grupos diferentes, então
   "sair do grupo encerra tudo" é fácil de errar quando ela tem outros
   vínculos ativos por outros Grupos. **Esta é a decisão de desenho
   mais importante de toda a seção 2** — ver Fase 2 (seção 5).

### 2.2 Oficina (ver também o rename da seção 1)

1. Grupos: aparentemente OK — confirmar que só aparecem os Grupos já
   vinculados ao Projeto (não todos os Grupos do tenant) antes de
   fechar este ponto.
2. Aba Participantes: mesmo mecanismo de fan-out de Grupo do ponto 4 —
   aqui já funciona, citado só pra contraste com o Projeto.
3. **Aba Equipe — maior bug relatado:** adicionar alguém à Equipe da
   Oficina está, segundo o relato, também registrando a pessoa como
   Participante (duplicação). Não confirmado em código nesta rodada de
   análise (precisa reproduzir); suspeitos mais prováveis pra investigar
   primeiro: (a) `createProjectActionPeopleParticipation` em
   `actions.service.ts:2572-2656` monta `activeKey` só com
   `actionId:personId:role` (**sem** `participationKind` na chave) — se
   algum fluxo gerar o mesmo `role` pra TEAM e PARTICIPANT, o check de
   duplicidade (linha 2623-2634, que também filtra só por `role`) não
   pega; (b) a tela/consulta que lista "Participantes" pode não estar
   filtrando estritamente por `participationKind: 'PARTICIPANT'`,
   mostrando membros de Equipe também. Além do bug, a correção de
   produto pedida: Equipe da Oficina deveria ter vínculo **direto com a
   Equipe já registrada no Projeto** (`ProjectTeamParticipation`) em
   vez de abrir busca livre de qualquer pessoa do tenant — mas sempre
   permitindo adicionar 1 pessoa nova avulsa (ex.: um facilitador
   externo que só atua nessa Oficina específica, sem ser Equipe do
   Projeto todo).

### 2.3 Encontro

1. Criar Encontro: mesmo problema do ponto 7 — o select de
   "responsável" aceita qualquer pessoa do tenant, sem vínculo com a
   Equipe do Projeto. O select deveria **listar primeiro quem já é
   Equipe do Projeto**, com uma opção dentro do próprio select pra
   adicionar alguém novo (deixando explícito que é uma pessoa nova
   sendo vinculada, não uma escolha entre equivalentes). Esse padrão
   de "select de Equipe do Projeto + adicionar novo inline" deveria ser
   o mesmo nos pontos 7 e 8 — **um único componente**, não dois fluxos
   parecidos por acaso.
2. Detail do Encontro: abas "Participantes" e "Responsáveis" sem
   contador (mesmo ponto 1, no Encontro).
3. Aba Participantes: registro de presença precisa ficar mais rápido
    — usar checkbox por pessoa (marcado = presente, desmarcado =
    ausente) em vez do fluxo atual, mais um "selecionar todos" pra
    marcar presença em massa (caso comum: turma toda presente, exceção
    é quem faltou).
4. Aba Responsáveis: o botão de adicionar (`variant="secondary"`,
    texto "Adicionar responsável" —
    `meeting-responsibles-section.tsx:189-196`) saiu do padrão canônico
    (`Novo`, mesmo estilo usado nas outras relations) — e o fluxo de
    escolha deveria seguir o mesmo padrão proposto no ponto 8 (Equipe do
    Projeto primeiro, novo inline depois).

## 3. Outras divergências técnicas da proposta original

### 3.1 Oficina-modelo não é um model novo — é `ActivityType` crescendo

Criar uma tabela nova duplicaria o papel de `ActivityType`, que já é
catálogo por tenant, reutilizável entre projetos, referenciado por toda
Oficina. O caminho correto é **estender** `ActivityType` com os campos
que faltam (tema, eixo, faixa etária aplicável, flag `sensivel`), não
criar uma segunda tabela de catálogo concorrente. Versionamento (se a
Oficina-modelo mudar, o que acontece com Oficinas já ofertadas a partir
da versão antiga?) é a única parte realmente nova aqui — vale perguntar
se é necessário de fato ou se "a Oficina ofertada congela uma cópia dos
campos relevantes no momento da criação" já resolve, sem versionamento
formal (mais barato). Ver decisão 4 (seção 4).

### 3.2 Bloqueio de faixa etária: o campo existe, a validação não

`PeopleGroup.ageMin`/`ageMax` já existe e já é usado em busca/filtro,
mas **nunca é comparado com `Person.birthDate`** ao criar um
`PeopleGroupParticipation`. Hoje é possível colocar uma pessoa de
qualquer idade em qualquer Grupo. Implementar o bloqueio é trabalho
novo de validação de serviço, não uma lacuna de schema.

### 3.3 Restrição de sobreposição de horário: risco de infraestrutura

A ideia de restrição por exclusão no Postgres (`EXCLUDE USING gist` com
`tstzrange`) exige a extensão `btree_gist` habilitada no banco —
gerenciado via Railway, habilitar extensão pode exigir suporte/
privilégio não necessariamente disponível, e o projeto hoje não usa
nenhuma extensão Postgres (`schema.prisma` não declara `extensions` no
datasource, o que também exigiria a preview feature
`postgresqlExtensions` do Prisma). **Recomendação:** validar a
sobreposição na camada de serviço (consulta por `peopleGroupId` +
intervalo de horário antes de criar/editar
`ActionOccurrencePeopleGroup`, rejeitando com 400 em caso de conflito)
em vez de constraint de banco — mais barato, sem risco de
infraestrutura, e consistente com o resto do projeto (toda regra de
domínio hoje é checada em serviço, não em constraint). Constraint de
banco fica como reforço futuro, se um bug real de corrida aparecer.

### 3.4 Etapa não compete com Goal nem com Percurso

Com "Percurso" assumindo o "sobre o quê" (temática, ver seção 1),
`Etapa` fica só com o "quando" (bloco de calendário do Projeto), sem
eixo — resolvendo sozinha a tensão que existia antes entre `Etapa` e
`Goal` (meta que uma Oficina pode perseguir): os três conceitos agora
têm responsabilidades que não se sobrepõem. Vale só confirmar se, na
prática da instituição, "Etapa" e "Meta" continuam fazendo sentido como
coisas distintas (decisão 6, seção 4).

## 4. Decisões pendentes de confirmação

1. **Oficina-modelo precisa de versionamento?** — ver 3.1. Se não,
   "congelar cópia no momento da criação" é mais barato.
2. **Acesso após aniversário saindo da faixa etária:** bloquear
   automaticamente ou manter acesso até a equipe decidir?
   **Recomendo manter o acesso ativo até a equipe decidir** — bloquear
   automaticamente pode cortar o atendimento de uma criança no meio de
   um Encontro por um detalhe administrativo, e o projeto já tem o
   padrão de "pendência pra equipe decidir" noutros lugares (ex.:
   `Occurrence`/`Referral` não se auto-resolvem).
3. **Aviso de conflito de horário entre projetos:** só pra equipe, ou
   também pro participante/responsável? **Recomendo começar só com a
   equipe técnica** — ainda não há "portal do responsável" no sistema.
4. **Encontro↔Percurso é 1:1 ou N:N?** O exemplo dado só mostra 1
   Percurso por Encontro. **Recomendo começar 1:1** (mais simples) e
   revisar se aparecer caso real de Encontro multi-temático.
5. **Rename de rótulo "Atividade"→"Oficina":** entra em paralelo,
   antes de qualquer outra fase? **Recomendo que sim** — baixo risco/
   esforço, sem dependência de nenhuma fase.
6. **Etapa e Meta (`Goal`) são conceitos realmente distintos** no uso
   real da instituição, ou um poderia absorver o outro? — ver 3.4.
7. **O modelo de vínculo Pessoa↔Grupo↔Projeto/Oficina (ponto 4, seção
   2.1) é a decisão mais importante em aberto** — join "ao vivo" (a
   lista de participantes reflete o Grupo em tempo real) vs. matrícula
   materializada e independente (modelo atual da Oficina, que também
   tem a mesma fragilidade apontada pelo usuário). Precisa de desenho
   específico antes de qualquer código — nenhuma recomendação fechada
   aqui ainda, só a constatação de que é a peça que mais afeta o resto.

## 5. Fases de implementação

Cada fase segue o mesmo contrato das Fases 5-8 do plano mestre de
Atendimento/Projetos: migration aditiva (quando houver), módulo backend
no padrão existente, UI no padrão canônico, checkpoint com evidência em
`PLAN.md`. A ordem abaixo já é a recomendação final (ver seção 6 pro
raciocínio de sequenciamento) — ela prioriza consertar o que já está em
uso (gestão de pessoas) antes de construir a camada nova (Percurso/
Trilha), na linha do que o próprio usuário sinalizou como prioridade
("corrigir alguns processos em atividade" antes de evoluir a estrutura.

### Fase 0 — Acertos de rótulo e UI, sem schema novo — `[x]` concluída (2026-11-25)

- Rename de rótulo "Atividade"→"Oficina" em toda a UI (strings de
  `frontend/src/modules/actions/manifest.ts`, labels de aba, títulos de
  tela, `docs/architecture/05-frontend-modules.md` §actions). **Sem
  rename de model/tabela/variável** — `Activity`/`ActionType`/
  `@@map("ProjectAction")` continuam iguais no banco e no código; só o
  texto visível ao usuário muda. Renomear código também é um refactor
  bem maior (equivalente à "Fase 1.0 de rename" já feita uma vez no
  plano mestre) e fica como item de limpeza separado, se algum dia
  incomodar manutenção.
- Contadores faltando nas abas: Equipe/Metas/Financiamento (Projeto),
  Participantes/Responsáveis (Encontro) — acompanhar o padrão já usado
  nas outras abas do projeto.
- Botão "Adicionar responsável" do Encontro volta ao padrão canônico
  (`Novo`, mesmo estilo das outras relations).
- **Esforço:** baixo. **Risco:** baixo. Pode começar imediatamente,
  sem depender de nenhuma decisão da seção 4.
- **Implementação:** rename de rótulo aplicado em todo o módulo
  `actions` e nos pontos de `projects`/`core`/`people-groups`/registry
  que mencionavam "Atividade" (exceto os usos genéricos de "atividade
  recente"/auditoria, que são sobre outra coisa, não sobre este model —
  ver evidência completa no `PLAN.md`). Contadores adicionados via um
  novo prop `onCountChange` nas 5 seções autocontidas que ainda não o
  tinham (`ProjectTeamSection`/`ProjectGoalsSection`/
  `ProjectFundingSourcesSection`/`MeetingParticipantsSection`/
  `MeetingResponsiblesSection`), sem mudar o padrão "autocontido" já
  decidido em 2026-11-21. Botão "Adicionar responsável" alinhado ao
  padrão `Novo` do `RelationListHost`. Evidência completa (comando +
  resultado) em `PLAN.md`.

### Fase 1 — Padrão único de vínculo de Equipe (Projeto/Oficina/Encontro)

- Investigar e corrigir o bug de duplicação na aba Equipe da Oficina
  (ver achado 7, seção 2.2) — confirmar a causa raiz (`activeKey`/
  filtro de duplicidade sem `participationKind`, ou filtro de listagem
  incompleto) antes de propor o fix.
  **Teste de aceite:** adicionar pessoa à Equipe da Oficina não deve
  fazê-la aparecer na aba Participantes.
- Criar um único componente de "seleção de Equipe" reutilizável:
  lista primeiro quem já é Equipe do Projeto (`ProjectTeamParticipation`),
  com opção inline de adicionar pessoa nova — usado em 3 lugares:
  Equipe da Oficina (achado 7), Responsável do Encontro na criação
  (achado 8) e Responsáveis no Detail do Encontro (achado 11).
- Aba Equipe do Projeto ganha filtro por Grupo (achado 2) e permite
  atualizar o papel/vínculo de uma pessoa já adicionada (achado 3).
- **Esforço:** médio. **Risco:** médio (mexe em fluxo já usado hoje,
  mas o teste de aceite acima é objetivo e simples de verificar).
  **Depende de:** nada — pode começar logo após a Fase 0.

### Fase 2 — Participantes: decidir e implementar o modelo de vínculo por Grupo

- Resolver a decisão 7 (seção 4) antes de qualquer código: join "ao
  vivo" com o Grupo vs. matrícula materializada e independente.
- Levar a decisão tomada tanto pro Projeto (que hoje não tem nenhuma
  automação — achado 4) quanto pra Oficina (que já tem a versão
  "materializada e independente" de hoje, via
  `syncParticipantPeopleGroupScope` — pode precisar de ajuste se a
  decisão for "join ao vivo").
- Se a decisão for "join ao vivo": desenhar a regra de cascata de
  desligamento — sair do Grupo encerra a participação, **exceto** se a
  pessoa tiver outro Grupo ativo que também participa do mesmo Projeto/
  Oficina (evita o problema citado pelo usuário: pessoa em N projetos
  ao mesmo tempo, desligar um por um é inviável).
- **Esforço:** alto (é redesenho de modelo, não só tela). **Risco:**
  médio-alto — toca dado já em uso real (participações existentes
  precisam de uma estratégia de migração, não só de código novo).
  **Depende de:** decisão 7 (seção 4).

### Fase 3 — Presença mais rápida no Encontro

- Aba Participantes do Encontro: checkbox por pessoa (marcado =
  presente) + "selecionar todos" (achado 10).
- **Esforço:** baixo. **Risco:** baixo. Independente das Fases 1-2,
  pode ser feita em paralelo.

### Fase 4 — Oficina-modelo (`ActivityType` cresce)

- Schema: adicionar `theme`/`axis`/`ageMin`/`ageMax`/`sensitive` em
  `ActivityType`. Aditivo, sem quebra.
- Backend/Frontend: DTOs e formulário de tipo de Oficina ganham os
  campos novos; a Oficina pode herdar/exibir os valores do tipo
  escolhido como sugestão (cópia obrigatória só se a decisão 1, seção
  4, pedir versionamento com congelamento).
- **Esforço:** baixo. **Risco:** baixo. **Depende de:** decisão 1.

### Fase 5 — Percurso (núcleo)

- Schema: novo model `Percurso` — tenant-wide, catálogo reutilizável
  entre Oficinas/Projetos (igual `ActivityType`): `nome`, `descricao`.
  Independente de Oficina — não tem `oficinaId`. `Meeting.percursoId`
  opcional (decisão 4, seção 4 — 1:1 recomendado).
- Avaliação do desenvolvimento da pessoa no Percurso: **reaproveitar o
  que já existe antes de desenhar algo novo.** `MeetingAttendance` já
  tem `qualityScore`/`qualityNotes`/`isHighlight` por pessoa, por
  Encontro. Com `Meeting.percursoId` preenchido, a avaliação de
  desenvolvimento por Percurso já pode ser calculada por agregação
  (média de `qualityScore` dos Encontros daquele Percurso em que a
  pessoa esteve presente) — sem nenhum model novo de progresso nesta
  fase.
- Frontend: módulo novo `percursos` (catálogo simples, lista + form);
  campo "Percurso" opcional no form de Encontro; aba/indicador de
  desenvolvimento por Percurso na tela de Pessoa.
- **Esforço:** médio. **Risco:** baixo — módulo novo, não altera
  comportamento existente. **Depende de:** decisão 4.

### Fase 6 — Etapa

- Schema: novo model `Etapa` (tenant, projectId, nome, startsAt,
  endsAt — sem eixo, que ficou com o Percurso). `Activity.etapaId`
  opcional, ao lado do já existente `goalId`.
- Backend: módulo novo no padrão de `Goal`/`ProjectFundingSource`
  (sub-recurso simples de `projects`).
- Frontend: aba "Etapas" no Detail do Projeto (lista + form); campo
  "Etapa" opcional no form de Oficina.
- **Esforço:** baixo-médio. **Risco:** baixo. **Depende de:** decisão 6
  (confirmar que ainda faz sentido ao lado de `Goal`).

### Fase 7 — Bloqueio/alerta de faixa etária na entrada do Grupo

- Backend: validação em `people-groups.service.ts` (criação de
  `PeopleGroupParticipation`) comparando `Person.birthDate` com
  `PeopleGroup.ageMin`/`ageMax`; mensagem de erro clara.
- Se a decisão 2 (seção 4) for "pendência, não bloqueio automático",
  esta fase se funde com a Fase 11 (Pendências) em vez de travar a
  entrada.
- **Esforço:** baixo. **Risco:** médio — dado real de seed/produção
  pode já violar a regra; rodar um relatório de "quem está fora da
  faixa hoje" antes de ativar qualquer bloqueio em `create`, nunca em
  dados existentes. **Depende de:** decisão 2.

### Fase 8 — Elegibilidade por Encontro + aviso de conflito de horário

- Backend: `listEligibleProjectActionPeople` passa a escopar por
  `ActionOccurrencePeopleGroup` do Encontro quando ele tiver Grupos
  próprios (fallback pro escopo atual de Oficina/Projeto quando o
  Encontro não especializar). Validação de sobreposição de horário por
  Grupo na criação/edição de `ActionOccurrencePeopleGroup` (ver nota
  técnica 3.3 — consulta de serviço, não constraint de banco).
- Frontend: aviso (não bloqueio) quando o sistema detectar participante
  com Encontros de projetos diferentes no mesmo horário — mensagem
  informativa na tela de agendamento, visível só pra equipe (decisão
  3).
- **Esforço:** médio. **Risco:** médio — mexe em lógica já usada em
  produção, maior cuidado de regressão. **Depende de:** decisão 3.

### Fase 9 — Trilha: Nível, Requisito e Matrícula (gamificação sobre o Percurso)

- Só faz sentido depois da Fase 5 (Percurso) estar em uso real.
- Schema: `Nivel`, `Requisito` (aponta pra `Percurso`, não mais pra
  `ActivityType` — "presença com boa avaliação em N Encontros de um
  Percurso conta pro requisito"), `MatriculaTrilha`.
- Regra de liberação de Nível (faixa etária + pré-requisito) é lógica
  de serviço pura, sem novidade de infraestrutura.
- `ProgressoNivel`/`EventoProgresso` (ledger append-only, no padrão já
  usado em `AuditLog`/`AccessLog`) só valem a pena se a agregação
  simples por `qualityScore` (Fase 5) não for granular o suficiente pra
  definir quando um Nível é concluído — avaliar isso só depois do
  Percurso básico estar em uso real, não desenhar antecipado.
- Progresso é calculado on-read, nunca armazenado em coluna própria
  (mesmo princípio já usado no `getReport` de `Case`/`Attendance`).
- Frontend: módulo `trilhas` (Detail com Níveis/Requisitos) no padrão
  canônico; aba "Trilhas" na tela de Pessoa.
- **Esforço:** alto. **Risco:** médio-alto — maior bloco novo, maior
  superfície de teste, mas sem tocar código existente (módulos novos
  por cima do Percurso, risco de regressão baixo apesar do esforço
  alto).

### Fase 10 — Conquistas (selos)

- Depende 100% da Fase 9 já estar testada e aceita.
- Listener simples (método de serviço chamado após gravar
  `EventoProgresso` do tipo `NivelConcluido`/`TrilhaConcluida`) — não
  precisa de infraestrutura de eventos nova (fila, pub/sub); uma
  chamada direta de método resolve, dado o volume esperado (ONG, não
  escala de milhares de eventos/segundo).
- **Esforço:** baixo (depois da Fase 9 pronta). **Risco:** baixo.

### Fase 11 — Pendências (fila da equipe técnica)

- Módulo novo e genérico: `Pendencia` (tenant, tipo, referência
  polimórfica leve — `entityType`/`entityId`, como já existe em
  `people.controller.ts` pro endpoint polimórfico de registros —,
  status, atribuída a um `User`, criada a partir de um evento).
- Primeiro gatilho real: `ParticipanteFaixaVencida` (decisão 2,
  possivelmente fundida com a Fase 7) e, se a Fase 8 criar conflitos de
  horário recorrentes, também `ConflitoHorarioDetectado`.
- **Esforço:** médio. **Risco:** baixo — módulo isolado, não altera
  nada existente.

## 6. Riscos transversais

- **Quase nenhuma fase precisa de rename de model existente** —
  `Activity`/`Meeting`/`ActivityType` continuam com os nomes atuais no
  schema (só a Fase 0 muda rótulo de UI); o resto ganha campos novos ou
  um model vizinho novo.
- **Dados de seed/dev existentes** podem violar regras novas (faixa
  etária, sobreposição de horário) assim que a validação for ativada —
  mesmo problema já resolvido nesta sessão pra `AttendanceBenefit`/
  `Referral` (seed foi limpo e regerado). Mesmo plano se aplica aqui:
  rodar um relatório de violações antes de ativar o bloqueio, não
  depois.
- **A Fase 2 (modelo de vínculo Pessoa↔Grupo↔Projeto) é a de maior
  risco de todo o plano** — é a única que mexe em dado já materializado
  e pode exigir migração de participações existentes, não só código
  novo. Vale fazer um protótipo/spike pequeno antes de comprometer a
  decisão 7 em definitivo.
- **A Fase 9 (Trilha) é o único bloco que justifica, por si, todo o
  esforço da parte "gamificação" desta proposta** — mas ficou bem mais
  barata depois da Fase 5 reaproveitar `qualityScore` em vez de
  depender de um ledger de eventos desde o primeiro dia.

## 7. Recomendação de sequenciamento

A ordem das Fases 0-11 na seção 5 já é a recomendação final, construída
em cima de dois princípios que o próprio usuário já confirmou ao pedir
a correção dos processos antes de evoluir a estrutura:

1. **Consertar o que já está em uso (Fases 0-3) vem antes de qualquer
   coisa nova** — são os itens de menor risco por não mexerem em schema
   relevante (Fase 0, 3) ou por corrigirem um padrão hoje inconsistente
   com teste de aceite objetivo (Fase 1), com a exceção da Fase 2
   (maior risco do plano inteiro, ver seção 6), que pode ficar pra
   depois das Fases 0/1/3 se o desenho ainda não estiver maduro.
2. **A estrutura nova (Fases 4-11) segue a ordem de dependência real**
   — Oficina-modelo (4) antes de Percurso (5) porque a Fase 9 vai
   precisar dela; Percurso (5) antes de Trilha/Conquistas (9-10) porque
   são extensões dele; Etapa (6), faixa etária (7) e elegibilidade por
   Encontro (8) não têm dependência forte entre si nem travam a
   gamificação, então podem ser intercaladas conforme a dor real do dia
   a dia pedir.

**Nenhuma fase deve começar sem aprovação explícita** — inclusive a
Fase 0 (a mais barata), porque mudar rótulo de "Atividade" pra "Oficina"
ainda não teve a decisão 5 formalmente confirmada, e a Fase 4 já
pressupõe resposta à decisão 1.

## 8. Ordem alternativa: por dificuldade, não por prioridade

A seção 7 ordena pela dor mais sentida no teste de fluxo (por isso a
Fase 2 vem logo depois da Fase 1, mesmo sendo a mais arriscada de todo
o plano). Pela dificuldade pura (esforço + risco, ignorando por um
momento qual dor é mais urgente), a ordem muda — "mais fácil primeiro":

1. **Fase 0** — rótulo + contadores. Zero schema, zero dependência
   real. `[x]` concluída (ver seção 5).
2. **Fase 3** — presença por checkbox. Isolada, não toca em mais nada.
3. **Fase 4** — Oficina-modelo ganha campos. Só depende da decisão 1
   (sim/não versionamento), que é simples de responder.
4. **Fase 6** — Etapa. Model novo pequeno, sem tocar em nada existente.
5. **Fase 5** — Percurso. Mais trabalho que as anteriores, mas risco
   baixo: é catálogo novo + agregação sobre dado que já existe
   (`qualityScore`), não mexe em fluxo em uso.
6. **Fase 11** — Pendências. Módulo isolado e genérico, não depende de
   nada ter sido feito antes.
7. **Fase 7** — faixa etária. Esforço baixo, mas sobe de risco por
   causa do dado de seed/produção que pode já violar a regra — precisa
   do relatório antes de ativar o bloqueio.
8. **Fase 1** — padrão único de Equipe. Esforço médio, mexe em fluxo já
   usado, mas tem teste de aceite objetivo (a duplicação some).
9. **Fase 8** — elegibilidade por Encontro + conflito de horário. Mesmo
   nível da Fase 1, mexe em lógica que já está em produção.
10. **Fase 2** — redesenho de Participantes. A mais difícil de todo o
    plano — é a única que mexe em dado já materializado e pode exigir
    migração, não só código novo.
11. **Fase 9** — Trilha. Esforço alto, só pode começar depois da Fase 5
    estar validada.
12. **Fase 10** — Conquistas. Esforço baixo isoladamente, mas só existe
    depois da Fase 9 — por isso fica no fim apesar de ser "fácil".

**Diferença prática em relação à seção 7:** lá a Fase 2 vem logo depois
da Fase 1 por ser a dor mais citada no teste de fluxo; aqui ela cai pro
final, porque "mais fácil" e "mais urgente" são coisas diferentes — ela
continua sendo a peça que mais merece um spike de design antes de
qualquer código, não importa em que posição da fila entrar.
