# Terceiro Gestor — Plano: Oficina, Percurso e Gestão de Pessoas no Módulo de Projetos

*Documento de avaliação para decisão — não é um plano aprovado.*
*Nada aqui deve ser implementado sem confirmação explícita dos pontos
da seção 4. Relacionado:
`docs/terceiro-gestor-plano-de-desenvolvimento-modulos-atendimento-e-projetos.md`
(plano mestre de Atendimento/Projetos, Fases 1-9), `docs/backlog.md`
§"Módulos Atendimento / Gestão de Projetos" (registro cru, datado, dos
achados que originaram este documento) e `docs/jornadas-terceiro-gestor.md`
(jornadas de uso por perfil — fonte das seções 1.1, 3.5-3.9 e das Fases
5, 7, 10-13 e 17 abaixo).*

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
- **2026-11-25 (fechamento):** consolida as duas rodadas numa visão só,
  com as fases de implementação reordenadas pela nomenclatura corrigida
  e pelos achados de gestão de pessoas.
- **2026-11-25:** Fase 0 (rótulo + contadores) implementada e
  concluída — ver evidência em `PLAN.md`.
- **2026-11-29 (esta revisão):** `docs/jornadas-terceiro-gestor.md`
  chegou com as jornadas de uso completas do módulo (por perfil:
  Administrador, Coordenador Pedagógico, Facilitador, Assistente
  Social), cobrindo território que este plano ainda não tinha: **Eixo**
  (catálogo acima do Percurso), **Sala** (logística, conflito
  bloqueante), **séries de Encontro** (prévia com conflitos, alterar
  série, cancelar e recriar, Encontro extraordinário), **avaliação por
  Percurso** (e a implicação técnica de `Encontro↔Percurso` virar N:N),
  **cancelamento em vez de exclusão de Encontro**, **relatório do
  Encontro** e **acompanhamento/relatórios gerenciais** (Jornada 7).
  Esta revisão incorpora tudo isso, com 3 achados confirmados em código
  nesta mesma rodada (ver 3.6, 3.8, 3.9). **Todas as Fases a partir da
  5 foram renumeradas** em relação à versão anterior deste documento —
  nenhuma delas começou a ser implementada, então a renumeração não
  quebra nenhuma evidência já registrada em `PLAN.md` (só a Fase 0, que
  continua Fase 0).

## 0. Como ler este documento

1. **Seção 1** fixa a nomenclatura final e mapeia cada conceito da
   proposta (incluindo os novos trazidos pelas jornadas) pro que já
   existe no código — ler isto primeiro evita reconstruir o que já
   está pronto.
2. **Seção 2** é o achado mais urgente de gestão de pessoas, por vir de
   teste de fluxo real: dois padrões concorrentes de vínculo e pelo
   menos um bug real.
3. **Seção 3** cobre as divergências e achados técnicos mais finos —
   da proposta original (3.1-3.4) e das jornadas (3.5-3.9).
4. **Seção 4** lista toda decisão que só o usuário pode tomar, cada uma
   com recomendação (e, quando possível, já resolvida por verificação
   direta no código).
5. **Seção 5** é o plano de implementação propriamente dito — processo
   por processo, separado em fases testáveis, na ordem recomendada.

## 1. Nomenclatura final e mapeamento conceitual

| Conceito | Nome final | Já existe como | Situação |
| --- | --- | --- | --- |
| Tenant/Programa/Projeto | Tenant/Programa/Projeto | `Tenant`/`Program`/`Project` | Igual, sem mudança |
| Atividade (termo antigo) | **Oficina** | `Activity` (`@@map("ProjectAction")`) | **Já existe** — só o rótulo muda. Feito na Fase 0 |
| Oficina-modelo (catálogo reutilizável, tema/eixo/faixas/sensível) | **Oficina-modelo** | `ActivityType` (`@@map("ActionType")`) | **Existe só a casca** — sem tema/eixo/faixas aplicáveis/flag sensível/versionamento |
| Encontro | Encontro | `Meeting` (`@@map("ActionOccurrence")`) | Igual |
| **Eixo** (catálogo do tenant, agrupa Percursos por tema pedagógico) | **Eixo** | Não existe | Net-new — trazido pelas jornadas (J1-03), ver 3.5 e Fase 5 |
| Percurso (temática/trilha de conteúdo que o Encontro trabalha) | **Percurso** | Não existe | Net-new, mas barato — pertence a 1 Eixo (J1-04), ver Fase 6 |
| Percurso (deslocamento entre Grupos, sentido SISC/RMA) | **não usar "Percurso" pra isso** | Não implementado | Ver nota de colisão de nome na seção 1.1 |
| Etapa (bloco de calendário do Projeto, só "quando") | **Etapa** | Não existe. `Goal` é parecido mas sem datas | Net-new, escopo menor que a proposta original (perdeu o "eixo" pro Percurso) |
| Encontro × Grupo N:N | — | `ActionOccurrencePeopleGroup` (+ `ActionOccurrenceTeamGroup` pra equipe) | **Já existe e já é N:N** |
| Oficina × Percurso N:N (J1-06) | — | Não existe | Net-new — join simples, mesmo padrão de `ActivityPeopleGroup` |
| Encontro × Percurso | — | Não existe | **N:N** (jornadas D-03, ver 1.1) — decisão que já estava em aberto neste plano (antiga decisão "1:1 ou N:N"), agora com suposição de produto adotada nas jornadas |
| Fases do encontro (Perceber/Refletir/Agir) | — | `Meeting.planHtml`/`executedHtml`/`conclusionHtml` | 3 campos de texto livre, não uma tabela estruturada por fase nomeada |
| Plano da Oficina (J4-01) | — | `Activity.pedagogicalPlanHtml` | **Já existe** — confirmado em código, já é um nível separado do planejamento do Encontro (`Meeting.planHtml`). Resolve D-09 das jornadas: sim, já são 2 níveis |
| Presença | — | `MeetingAttendance` (`@@map("ProjectActionAttendance")`) | Vinculada a `ProjectEnrollment`, já tem `qualityScore`/`qualityNotes`/`isHighlight` por pessoa por Encontro |
| Avaliação por Percurso (J5-03) | — | Não existe | Net-new — **não dá mais pra só reaproveitar `qualityScore`** como a versão anterior deste plano assumia, porque esse campo é 1 por `MeetingAttendance` (pessoa × Encontro), e com Encontro↔Percurso N:N a avaliação precisa ser por pessoa × Encontro × Percurso. Ver 3.7 e Fase 7 |
| Matrícula no projeto | — | `ProjectEnrollment` | Igual |
| People-group com faixa etária | — | `PeopleGroup.ageMin`/`ageMax` | Campo já existe, mas nunca é comparado com a idade real da pessoa — ver Fase 9 |
| Vínculo pessoa↔grupo com histórico | — | `PeopleGroupParticipation` (`isActive`/`startsAt`/`endsAt`) | Igual |
| Acesso ao Encontro (matrícula + grupo agendado) | — | `listEligibleProjectActionPeople` em `actions.service.ts:2440` | Parcial — hoje calcula pelos grupos da Oficina/Projeto, não pelos grupos do Encontro específico — ver Fase 10 |
| **Sala** (cadastro, capacidade, ocupação) | **Sala** | Não existe | Net-new — trazido pelas jornadas (J3-01/02), ver 3.6 e Fase 10 |
| Conflito de sala/facilitador no mesmo horário | — | Não existe | Net-new, **bloqueante** (diferente do aviso de conflito de pessoa) — ver 3.6 e Fase 10 |
| Conflito de pessoa entre projetos no mesmo horário | — | Não existe | Net-new, **só aviso** — ver Fase 10 |
| Agendamento em lote com prévia de datas | — | `previewActionOccurrences`/`bulkCreateActionOccurrences` em `actions.service.ts:1838-1930`+ | **Já existe a prévia de datas** — confirmado em código. **Não verifica conflito nenhum** (nem sala, nem facilitador, nem pessoa) — ver Fase 11 |
| Alterar status em lote de uma série (`recurrenceBatchId`) | — | `updateActionOccurrenceBatch` em `actions.service.ts:2226` | **Já existe**, mas só muda `status` em lote (ex.: cancelar o que falta de uma série) — **não** muda horário/sala/facilitador em lote, nem marca "extraordinário". Ver Fase 11 |
| Encontro excluído vs. cancelado | — | `deleteActionOccurrence` em `actions.service.ts:2261-2317` | **Confirmado em código: hoje é exclusão real** (`this.prisma.meeting.delete(...)`), apagando inclusive `MeetingAttendance` já registrada — contradiz RT-04/D-06 das jornadas ("Encontro com registros não é apagado; é cancelado"). Ver 3.8 e Fase 12 |
| Relatório do Encontro (J5-04) | — | Não existe como tela própria. A Oficina já tem uma aba "Relatório" (`ACTION_MANAGE_TEXT.report`) | Net-new no nível do Encontro — ver Fase 13 |
| Notificação à Assistente Social (J6-01) | — | Não existe nenhuma infraestrutura de notificação no backend (`grep` por `Notification`/`notif` não encontra nada) | **Net-new confirmado** — resolve D-10 das jornadas: não é extensão de algo existente, é módulo novo. Ver Fase 16 |
| Nível/Requisito/Matrícula/Progresso/Evento (gamificação) | **Trilha** (camada opcional sobre Percurso) | Não existe nada | Net-new, extensão do Percurso — ver Fase 14 |
| Conquistas (selos) | Conquistas | Não existe | Net-new, desacoplado — só depois da Fase 14 |
| Pendências (fila da equipe técnica) | Pendências | Não existe como módulo próprio | Net-new — ver Fase 16 |
| Acompanhamento/relatórios gerenciais (Jornada 7) | — | Parcial — `Activity`/`Project` já têm contadores simples na UI (ver Fase 0); nada agregado por Percurso/facilitador/extraordinário | Net-new — ver Fase 17 |

### 1.1 Nota de colisão de nome (mantida da revisão anterior)

`docs/pesquisa-de-mercado-modulo-scfv.md` (pesquisa regulatória
SISC/RMA, ainda ativa) usa "percurso" num sentido diferente do adotado
aqui — lá é o usuário migrando entre People-groups ao longo do tempo
(ex.: troca de faixa etária). A decisão final é: **"Percurso" fica com
o sentido de temática/trilha de conteúdo do Encontro**; se o conceito
do SISC precisar virar funcionalidade um dia, deve receber **outro
nome** pra não reabrir a ambiguidade. `docs/jornadas-terceiro-gestor.md`
(J1-04) já escreve essa mesma ressalva, então está confirmado dos dois
lados.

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
abaixo de uma vez, em vez de corrigir tela por tela. As jornadas (J8-01,
J8-02) confirmam que este é o lugar certo pra esse trabalho — elas só
apontam de volta pra estas duas fases, sem adicionar achado novo.

### 2.1 Projeto

1. Abas "Equipe", "Metas", "Financiamento" sem contador de quantidade
   — as outras abas do padrão canônico têm. **`[x]` resolvido na Fase 0.**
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

### 2.2 Oficina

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

1. Criar Encontro: mesmo problema do ponto 3 (Oficina) — o select de
   "responsável" aceita qualquer pessoa do tenant, sem vínculo com a
   Equipe do Projeto. O select deveria **listar primeiro quem já é
   Equipe do Projeto**, com uma opção dentro do próprio select pra
   adicionar alguém novo (deixando explícito que é uma pessoa nova
   sendo vinculada, não uma escolha entre equivalentes). Esse padrão
   de "select de Equipe do Projeto + adicionar novo inline" deveria ser
   o mesmo nos dois lugares — **um único componente**, não dois fluxos
   parecidos por acaso.
2. Detail do Encontro: abas "Participantes" e "Responsáveis" sem
   contador. **`[x]` resolvido na Fase 0.**
3. Aba Participantes: registro de presença precisa ficar mais rápido
   — usar checkbox por pessoa (marcado = presente, desmarcado =
   ausente) em vez do fluxo atual, mais um "selecionar todos" pra
   marcar presença em massa (caso comum: turma toda presente, exceção
   é quem faltou). Confirmado pela jornada J5-02, com o detalhe extra
   de que só devem aparecer pessoas elegíveis ao escopo de Grupos do
   Encontro (liga com a Fase 10).
4. Aba Responsáveis: o botão de adicionar saiu do padrão canônico.
   **`[x]` resolvido na Fase 0.** O fluxo de escolha (listar Equipe do
   Projeto primeiro, novo inline depois) continua pendente — mesmo
   componente do ponto 1 acima, ver Fase 1.

## 3. Divergências e achados técnicos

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
formal (mais barato — e é exatamente a suposição que as jornadas J1-05/
D-07 já adotaram). Ver decisão 1 (seção 4).

### 3.2 Bloqueio de faixa etária: o campo existe, a validação não

`PeopleGroup.ageMin`/`ageMax` já existe e já é usado em busca/filtro,
mas **nunca é comparado com `Person.birthDate`** ao criar um
`PeopleGroupParticipation`. Hoje é possível colocar uma pessoa de
qualquer idade em qualquer Grupo. Implementar o bloqueio é trabalho
novo de validação de serviço, não uma lacuna de schema.

### 3.3 Conflito de horário na camada de serviço, não no banco

A ideia de restrição por exclusão no Postgres (`EXCLUDE USING gist` com
`tstzrange`) exige a extensão `btree_gist` habilitada no banco —
gerenciado via Railway, habilitar extensão pode exigir suporte/
privilégio não necessariamente disponível, e o projeto hoje não usa
nenhuma extensão Postgres. **Recomendação:** validar toda sobreposição
de horário (sala, facilitador **e** pessoa — ver 3.6) **na camada de
serviço** (consulta por intervalo de horário antes de criar/editar,
rejeitando ou avisando conforme o caso) em vez de constraint de banco —
mais barato, sem risco de infraestrutura, e consistente com o resto do
projeto. Constraint de banco fica como reforço futuro, se um bug real
de corrida aparecer.

### 3.4 Etapa não compete com Goal nem com Percurso

Com "Percurso" assumindo o "sobre o quê" (temática), `Etapa` fica só
com o "quando" (bloco de calendário do Projeto), sem eixo — resolvendo
sozinha a tensão que existia antes entre `Etapa` e `Goal` (meta que uma
Oficina pode perseguir): os três conceitos agora têm responsabilidades
que não se sobrepõem. Vale só confirmar se, na prática da instituição,
"Etapa" e "Meta" continuam fazendo sentido como coisas distintas
(decisão 6, seção 4).

### 3.5 Eixo é um catálogo acima do Percurso — mesma forma de `ActivityType`

As jornadas (J1-03/J1-04) pedem uma camada que este plano ainda não
tinha: **Eixo**, catálogo do tenant (nome único, reutilizável entre
Programas/Projetos), e cada **Percurso pertence a exatamente 1 Eixo**.
É a mesma forma já usada por `ActivityType`/`PeopleGroup` — não precisa
de modelagem nova, só mais um catálogo do mesmo tipo. Hierarquia final:
`Eixo (1) → Percurso (N) ← Oficina (N:N) ← Encontro (N:N)`.

### 3.6 Sala: conflito é bloqueio, não aviso — diferente do conflito de pessoa

As jornadas trazem um cadastro de **Sala** (nome, capacidade,
`isActive`) que este plano não tinha, e uma regra nova e mais rígida:
dois Encontros na mesma sala ou com o mesmo facilitador no mesmo
horário devem ser **recusados na gravação** (J3-04), não só avisados —
diferente do conflito de pessoa entre projetos, que continua sendo só
**aviso** pra equipe técnica (J3-05, igual à decisão 3 já existente
neste plano). A validação dos dois casos fica no mesmo lugar (camada de
serviço, ver 3.3), só a severidade muda: sala/facilitador rejeita com
400; pessoa só retorna um aviso informativo junto da resposta de
sucesso.

### 3.7 Avaliação por Percurso precisa de granularidade própria

A versão anterior deste plano (Fase 5 antiga) assumia reaproveitar
`MeetingAttendance.qualityScore` como a avaliação de desenvolvimento no
Percurso, contando com `Meeting.percursoId` (1:1). As jornadas (J4-03/
D-03) assumem **Encontro↔Percurso N:N** — um Encontro pode trabalhar
mais de um Percurso ao mesmo tempo. Isso invalida o atalho: um único
`qualityScore` por `MeetingAttendance` (pessoa × Encontro) não dá conta
de "como foi o avanço da pessoa em **cada** Percurso daquele Encontro"
quando há mais de um. **Correção:** uma tabela própria de avaliação,
granularidade pessoa × Encontro × Percurso (ex.: `AttendancePercursoEvaluation`,
FK pra `MeetingAttendance` + `Percurso`, com algo equivalente a
`qualityScore`/`qualityNotes`). A escala exata da nota fica em aberto
(decisão nova, ver seção 4, D-08 das jornadas). Ver Fase 7.

### 3.8 Encontro é excluído de verdade hoje — contradiz a regra de não apagar histórico

**Achado confirmado em código nesta revisão:**
`deleteActionOccurrence` (`actions.service.ts:2261-2317`) hoje apaga o
`Meeting` de verdade (`this.prisma.meeting.delete(...)`), depois de
apagar em cascata manual `MeetingAttendance`, `ActionOccurrenceTeamGroup`,
`ActionOccurrencePeopleGroup` e `MeetingTeamParticipation` — **mesmo
que o Encontro já tenha presença, planejamento ou relatório
registrado**. Isso contradiz RT-04/D-06 das jornadas ("Encontro com
registros não é apagado; é cancelado") e é, por si só, um risco de
perda de dado de auditoria hoje, independente deste plano. Ver Fase 12.

### 3.9 Notificação à Assistente Social: não existe nenhuma infraestrutura hoje

**Achado confirmado em código nesta revisão** (resolve D-10 das
jornadas, que pedia só "verificar no código antes de implementar"):
nenhum módulo de notificação existe no backend hoje (nenhuma ocorrência
de `Notification`/`notif*` em `backend/src`). A Fase 16 (Pendências)
não é uma extensão de algo existente — é o primeiro mecanismo de
notificação interna do sistema, ponto a considerar no desenho (volume,
quem vê o quê, se precisa de e-mail ou só de tela).

## 4. Decisões pendentes de confirmação

1. **Oficina-modelo precisa de versionamento?** — ver 3.1. Se não,
   "congelar cópia no momento da criação" é mais barato. *As jornadas
   (D-07) já assumem que não, até confirmação.*
2. **Acesso após aniversário saindo da faixa etária:** bloquear
   automaticamente ou manter acesso até a equipe decidir? **Recomendo
   manter o acesso ativo até a equipe decidir** — o projeto já tem o
   padrão de "pendência pra equipe decidir" noutros lugares (ex.:
   `Occurrence`/`Referral` não se auto-resolvem).
3. **Conflito de pessoa entre projetos:** só aviso pra equipe técnica,
   nunca bloqueio — **já confirmado** pelas jornadas (D-05) e por este
   plano desde a versão anterior. Não é mais uma decisão em aberto, só
   registrado aqui pra lembrar que é diferente do caso de sala/
   facilitador (decisão 10 abaixo).
4. **Encontro↔Percurso é 1:1 ou N:N?** As jornadas (D-03) já assumem
   **N:N** "até confirmação". Isso muda o modelo de avaliação (3.7) —
   vale confirmar antes de desenhar schema, porque reverter depois de
   implementado é caro (mexeria em dado já registrado).
5. ~~Rename de rótulo "Atividade"→"Oficina"~~ **Feito — Fase 0
   concluída em 2026-11-25.**
6. **Etapa e Meta (`Goal`) são conceitos realmente distintos** no uso
   real da instituição, ou um poderia absorver o outro? — ver 3.4.
7. **O modelo de vínculo Pessoa↔Grupo↔Projeto/Oficina (ponto 4, seção
   2.1; D-11 das jornadas) é a decisão mais importante em aberto** —
   join "ao vivo" (a lista de participantes reflete o Grupo em tempo
   real) vs. matrícula materializada e independente (modelo atual da
   Oficina, que também tem a mesma fragilidade apontada pelo usuário).
   Precisa de desenho específico antes de qualquer código.
8. **O perfil Facilitador é um papel RBAC próprio** (D-01 das
   jornadas), com permissões por módulo configuradas pelo Administrador
   (mesmo mecanismo de papéis já existente), ou reaproveita um papel já
   cadastrado? Suposição das jornadas: papel próprio.
9. **Quem administra Programas** (D-02): Coordenador Pedagógico, ou
   existe um "Gestor de Programa" à parte? Suposição das jornadas:
   Coordenador Pedagógico (sem papel novo).
10. **Dupla reserva de sala/facilitador é sempre bloqueio** (D-05,
    metade "sala/facilitador" — a metade "pessoa" já está resolvida na
    decisão 3) — confirmar que não há exceção de negócio (ex.: duas
    turmas pequenas dividindo a mesma sala de propósito).
11. **Escala de avaliação por Percurso** (D-08): qual nota/escala usar,
    e se é por Encontro ou por período agregado? As jornadas marcam
    como "a definir com a equipe pedagógica" — não há suposição
    adotada ainda, é a única decisão sem recomendação neste plano.
12. ~~Plano da Oficina e planejamento do Encontro são dois níveis
    separados?~~ **Já são — confirmado em código** (`Activity.pedagogicalPlanHtml`
    vs. `Meeting.planHtml`). Resolve D-09 das jornadas sem precisar de
    decisão.
13. ~~Ocorrências/Casos já notificam a Assistente Social?~~ **Não —
    confirmado em código** (ver 3.9). Resolve D-10 das jornadas.

## 5. Fases de implementação

Cada fase segue o mesmo contrato das Fases 5-8 do plano mestre de
Atendimento/Projetos: migration aditiva (quando houver), módulo backend
no padrão existente, UI no padrão canônico, checkpoint com evidência em
`PLAN.md`. A ordem abaixo é a recomendação final (ver seção 7) — prioriza
consertar o que já está em uso (gestão de pessoas) antes de construir a
camada nova, e dentro da camada nova segue a ordem de dependência real
(Eixo antes de Percurso, Percurso antes de Avaliação/Trilha, Sala antes
de Séries). **Todo número de fase a partir da 5 mudou em relação à
versão anterior deste documento** — nada abaixo da Fase 5 havia
começado a ser implementado, então não há evidência presa ao número
antigo.

### Fase 0 — Acertos de rótulo e UI, sem schema novo — `[x]` concluída (2026-11-25)

Rename de rótulo "Atividade"→"Oficina" em toda a UI; contadores nas
abas Equipe/Metas/Financiamento (Projeto) e Participantes/Responsáveis
(Encontro); botão "Adicionar responsável" alinhado ao padrão `Novo`.
Evidência completa em `PLAN.md`.

### Fase 1 — Padrão único de vínculo de Equipe (Projeto/Oficina/Encontro) — `[x]` concluída (2026-11-29)

- Investigar e corrigir o bug de duplicação na aba Equipe da Oficina
  (seção 2.2, ponto 3) — confirmar a causa raiz antes de propor o fix.
  **Teste de aceite:** adicionar pessoa à Equipe da Oficina não deve
  fazê-la aparecer na aba Participantes.
- Criar um único componente de "seleção de Equipe" reutilizável: lista
  primeiro quem já é Equipe do Projeto (`ProjectTeamParticipation`),
  com opção inline de adicionar pessoa nova — usado em 3 lugares:
  Equipe da Oficina, Responsável do Encontro na criação e Responsáveis
  no Detail do Encontro.
- Aba Equipe do Projeto ganha filtro por Grupo e permite atualizar o
  papel/vínculo de uma pessoa já adicionada.
- **Esforço:** médio. **Risco:** médio (teste de aceite objetivo).
  **Depende de:** nada.
- **Implementação:** a causa raiz confirmada em código foi o inverso da
  hipótese original — `listProjectActionPeopleParticipations` (aba
  Equipe) não filtrava por `participationKind`, então Participantes
  vazavam pra Equipe (Participantes→Equipe já era estrito, sem bug).
  Corrigido com um filtro `participationKind` novo na DTO/`where`
  (default explícito `"TEAM"` no loader da aba). Junto, as 3 checagens
  de deduplicação de `ProjectActionPeopleParticipation`
  (`createProjectActionPeopleParticipation`, `ensurePersonOnActivityTeam`,
  fan-out de Grupo em `syncParticipantPeopleGroupScope`) passaram a
  incluir `participationKind` no `where`/`activeKey` — sem essa
  correção, um TEAM com papel "Participante" colidia (bloqueava) com
  um Participante de verdade. Componente novo
  `TeamMemberPickerDialog` (`frontend/.../team-member-picker-dialog.tsx`,
  substitui `meeting-team-picker-dialog.tsx`, removido): 2 abas
  (Equipe do Projeto primeiro, busca livre em segundo), mesmo
  `onConfirm(personIds, role)` de sempre — usado nos 3 pontos exatos
  do plano. Adicionar alguém à Equipe da Oficina agora também garante
  (`ensurePersonOnProjectTeam`) que a pessoa é Equipe do Projeto,
  mesma cadeia que o Encontro já fazia. `ProjectTeamParticipation`
  ganhou filtro por Grupo (`peopleGroupId` na listagem, via
  `person.peopleGroupParticipations`) e um endpoint novo de trocar
  papel (`PATCH .../team-participations/:id`, com a mesma checagem de
  colisão do `create`) — antes só dava pra encerrar e readicionar.
  Evidência completa em `PLAN.md`.

### Fase 2 — Participantes: decidir e implementar o modelo de vínculo por Grupo

- Resolver a decisão 7 antes de qualquer código: join "ao vivo" com o
  Grupo vs. matrícula materializada e independente.
- Levar a decisão tomada tanto pro Projeto (sem automação hoje) quanto
  pra Oficina (já tem a versão "materializada e independente", via
  `syncParticipantPeopleGroupScope`).
- Se "join ao vivo": desenhar a cascata de desligamento — sair do Grupo
  encerra a participação, **exceto** se a pessoa tiver outro Grupo
  ativo que também participa do mesmo Projeto/Oficina.
- **Esforço:** alto. **Risco:** médio-alto — toca dado já em uso real.
  **Depende de:** decisão 7.

### Fase 3 — Presença mais rápida no Encontro — `[x]` concluída (2026-11-29)

- Aba Participantes do Encontro: checkbox por pessoa + "selecionar
  todos" (J5-02).
- **Esforço:** baixo. **Risco:** baixo. **Depende de:** nada (a
  restrição de elegibilidade por Grupo do Encontro, se ainda não
  estiver pronta, é a da Fase 10 — não bloqueia esta fase).
- **Implementação:** checkbox marcado = presente, desmarcado = ausente;
  checkbox no cabeçalho pra marcar/desmarcar todos (estado
  `indeterminate` quando misto); justificativa só aparece editável
  quando desmarcado, opcional — se preenchida, grava `EXCUSED` em vez
  de `ABSENT`, reaproveitando o enum `AttendanceStatus` já existente
  (decisão confirmada com o usuário antes de implementar, sem schema
  novo). Avaliação (nota/observação) saiu desta tela por decisão do
  usuário — fica pra uma aba própria no futuro, junto da avaliação por
  Percurso (Fase 7); os campos continuam no banco/API. Confirmado que a
  foto com link de perfil já existia e que o `DailyAttendance` derivado
  (base da frequência mensal, Fase 17) já é resincronizado a cada
  presença salva — nenhum dos dois precisou de trabalho novo. Evidência
  completa em `PLAN.md`.

### Fase 4 — Oficina-modelo (`ActivityType` cresce)

- Schema: adicionar `theme`/`axis`/`ageMin`/`ageMax`/`sensitive` em
  `ActivityType`. Aditivo, sem quebra.
- Backend/Frontend: DTOs e formulário de tipo de Oficina ganham os
  campos novos; a Oficina pode herdar/exibir os valores do tipo
  escolhido como sugestão (cópia congelada, decisão 1).
- **Esforço:** baixo. **Risco:** baixo. **Depende de:** decisão 1.

### Fase 5 — Eixo (catálogo) — `[x]` concluída (2026-11-29)

- Schema: novo model `Eixo` (tenant, nome único, descrição), mesmo
  padrão de `ActivityType`.
- Backend: CRUD simples.
- Frontend: tela de catálogo (lista + form), no padrão canônico; usado
  como seletor na criação de Percurso (Fase 6).
- **Esforço:** baixo. **Risco:** baixo. **Depende de:** nada.
- **Implementação:** módulo novo e isolado (`backend/src/modules/eixos/`,
  `frontend/src/modules/eixos/`), espelhando exatamente o módulo
  Ocorrências (List + Detail simples, sem sub-abas) e o CRUD de
  `ActivityType` (hard delete, sem soft delete — catálogo de
  referência, não registro "vivo" editado pelo usuário final, mesma
  categoria que `Goal` na regra de soft-delete do padrão canônico).
  `isActive` é o campo de desativação (não aparece mais como opção em
  novos cadastros, mas o histórico de quem já usa continua). Permissões
  `eixos.read/create/update/delete` novas; Admin automático, Gestor
  com os 4, Leitor só `read` (Atendimento não ganhou, mesmo critério de
  `programs`/`projects`/`project-structure`, que também não estão no
  papel Atendimento). Nota pra Fase 6: quando `Percurso.eixoId` existir,
  `EixosService.delete` precisa ganhar a mesma checagem de uso que
  `deleteActionType` já tem (hoje não há nada que referencie Eixo, não
  faz sentido checar um relacionamento que não existe ainda).
  Encontrado no teste manual: criar um Eixo com nome duplicado retorna
  `500` genérico (constraint do banco sem captura amigável) — mesmo
  comportamento de `ActivityType` hoje, não é regressão desta fase;
  registrado em `docs/backlog.md` como melhoria sistêmica (não é só
  deste módulo). Evidência completa em `PLAN.md`.

### Fase 6 — Percurso (núcleo)

- Schema: novo model `Percurso` — tenant-wide, `eixoId` obrigatório
  (3.5), `nome`, `descricao`. Join `OficinaPercurso` (N:N, Oficina
  indica quais Percursos trabalha — J1-06). Join `MeetingPercurso`
  (N:N, Encontro escolhe quais Percursos daquela Oficina está
  trabalhando — J4-03/decisão 4), restrito aos Percursos já vinculados
  à Oficina do Encontro.
- Frontend: módulo `percursos` (catálogo, lista + form, com seletor de
  Eixo); seção "Percursos" no form de Oficina; seletor multi de
  Percursos no form de Encontro (filtrado pelos da Oficina).
- **Esforço:** médio. **Risco:** baixo — módulo novo, não altera
  comportamento existente. **Depende de:** Fase 5, decisão 4.

### Fase 7 — Avaliação por Percurso

- Schema: nova tabela (ex.: `AttendancePercursoEvaluation`), FK pra
  `MeetingAttendance` + `Percurso`, com nota/observação — granularidade
  pessoa × Encontro × Percurso (3.7). Escala exata depende da decisão
  11 (D-08).
- Backend: ao registrar presença (Fase 3) ou depois, o facilitador
  avalia cada Percurso daquele Encontro pra cada pessoa presente.
- Frontend: tela de avaliação na aba Participantes do Encontro, 1
  campo por Percurso vinculado ao Encontro daquela pessoa.
- **Esforço:** médio. **Risco:** baixo (módulo novo, aditivo).
  **Depende de:** Fase 6, decisão 11.

### Fase 8 — Etapa — `[x]` concluída (2026-11-29)

- Schema: novo model `Etapa` (tenant, projectId, nome, startsAt,
  endsAt — sem eixo, que ficou com o Percurso). `Activity.etapaId`
  opcional, ao lado do já existente `goalId`.
- Backend: módulo novo no padrão de `Goal`/`ProjectFundingSource`.
- Frontend: aba "Etapas" no Detail do Projeto; campo "Etapa" opcional
  no form de Oficina.
- **Esforço:** baixo-médio. **Risco:** baixo. **Depende de:** decisão 6.
- **Implementação:** decisão 6 confirmada com o usuário antes de
  implementar (Etapa e Meta são conceitos distintos). CRUD de `Etapa`
  em `project-structure.service.ts`/`.controller.ts`, byte a byte no
  mesmo padrão de `Goal` (hard delete bloqueado por contagem de
  `Activity.etapaId` vinculada, mesmas permissões `project-structure.*`,
  `ensureValidPeriod` reaproveitado pra validar `startsAt`/`endsAt`).
  `Activity.etapaId` passa pela mesma checagem de pertencimento ao
  projeto que `goalId` já tem (`ensureEtapaBelongsToProject`), incluindo
  rejeitar uma Etapa de outro Projeto. Frontend: `ProjectEtapasSection`
  (aba nova "Etapas" no Detail do Projeto, mesmo padrão autocontido de
  `ProjectGoalsSection`) e um terceiro `Select` ("Etapa") no form da
  Oficina, ao lado de "Meta" (grid de 2 pra 3 colunas). Evidência
  completa em `PLAN.md`.

### Fase 9 — Bloqueio/alerta de faixa etária na entrada do Grupo — `[x]` concluída (2026-11-29)

- Backend: validação em `people-groups.service.ts` comparando
  `Person.birthDate` com `PeopleGroup.ageMin`/`ageMax`.
- Se a decisão 2 for "pendência, não bloqueio automático", esta fase
  se funde com a Fase 16 (Pendências).
- **Esforço:** baixo. **Risco:** médio — dado real de seed/produção
  pode já violar a regra; rodar relatório de violações antes de ativar
  o bloqueio. **Depende de:** decisão 2.
- **Implementação:** escopo é só a entrada (criação de
  `PeopleGroupParticipation`) — bloqueio de verdade (`400`), não aviso;
  o caso da decisão 2 (pessoa já dentro que faz aniversário e sai da
  faixa) continua de fora, sem bloqueio retroativo, igual a decisão já
  recomendava ("manter o acesso ativo até a equipe decidir") — só
  passa a valer quando a Fase 16 (Pendências) existir pra gerar o
  alerta, não nesta fase. Nova função pura `calculateAge`
  (`backend/src/core/utils/age.ts`, com spec próprio, mesma lógica do
  `getAgeFromBirthDate` que já existia só no frontend) e
  `assertPersonFitsAgeRange` em `people-groups.service.ts`, chamada em
  `createPeopleGroupParticipation` antes de criar o vínculo — só roda
  quando o Grupos tem `ageMin`/`ageMax` definido **e** a pessoa tem
  `birthDate` preenchido; qualquer um dos dois ausente deixa passar
  sem checar. Idade calculada na data de entrada (`startsAt`
  resolvido), não necessariamente "hoje", pra cobrir entrada
  retroativa. Relatório de risco (recomendado pelo próprio plano)
  rodado contra o banco de dev real antes de fechar a fase: **85 de
  379 participações ativas com `birthDate`** já violam a faixa do
  Grupos a que pertencem — confirma o risco descrito, mas não é um
  problema porque a validação só se aplica a entradas **novas**, nunca
  retroativamente às 85 já existentes (nenhuma migration/backfill
  tocou dado existente). Evidência completa em `PLAN.md`.

### Fase 10 — Sala + elegibilidade por Encontro + conflitos (bloqueio e aviso)

- Schema: novo model `Sala` (tenant, nome, capacidade, `isActive`).
  `Meeting.salaId` opcional.
- Backend: `listEligibleProjectActionPeople` passa a escopar por
  `ActionOccurrencePeopleGroup` do Encontro quando ele tiver Grupos
  próprios (hoje só escopa por Oficina/Projeto). Validação de
  sobreposição de horário na camada de serviço (3.3/3.6): **sala** e
  **facilitador** (`MeetingTeamParticipation`) rejeitam com 400 em caso
  de conflito; **pessoa** entre projetos diferentes só gera aviso
  informativo, visível só pra equipe técnica.
- Frontend: seletor de Sala no form de Encontro; visão de ocupação de
  salas por período (J3-02); aviso não bloqueante de conflito de
  pessoa.
- **Esforço:** médio-alto (mais de uma regra nova no mesmo serviço já
  usado em produção). **Risco:** médio. **Depende de:** decisão 10.

### Fase 11 — Séries de Encontro: prévia com conflitos, alterar em lote, cancelar e recriar, extraordinário

- Backend: `previewActionOccurrences` (já existe, só gera datas) passa
  a checar conflito de sala/facilitador/pessoa pra cada data antes de
  confirmar (usa a validação da Fase 10). `updateActionOccurrenceBatch`
  (hoje só muda `status` em lote) ganha a opção de mudar horário/sala/
  facilitador em lote pros Encontros futuros de uma série (J2-03) —
  Encontros já realizados ou com registro não são afetados. Fluxo de
  "cancelar o restante da série + gerar nova série" (J2-05) encadeia o
  cancelamento (Fase 12) com uma nova chamada de criação em lote. Novo
  campo `isExtraordinary` em `Meeting` pra Encontros avulsos fora de
  série (J2-06).
- Frontend: tela de prévia mostra datas + conflitos antes de confirmar
  o agendamento em lote (J2-01) e a alteração em lote (J2-03); flag
  visual de "extraordinário" na lista de Encontros.
- **Esforço:** alto — mexe em agendamento já usado em produção, com
  várias regras novas ao mesmo tempo. **Risco:** médio-alto, maior
  cuidado de regressão. **Depende de:** Fase 10.

### Fase 12 — Cancelamento em vez de exclusão de Encontro — `[x]` concluída (2026-11-29)

- Backend: `deleteActionOccurrence` deixa de apagar o `Meeting` de
  verdade (3.8) — passa a só mudar `status` pra um valor de cancelado
  (reaproveitando `OccurrenceStatus.CANCELED`, que já existe) quando o
  Encontro tiver registro (presença, planejamento, relatório);
  exclusão real só permitida pra Encontro sem nenhum registro ainda
  (ex.: criado por engano, nunca ocorreu nem foi planejado).
- Frontend: ação "Cancelar" substitui/complementa "Excluir" na UI
  conforme o caso; Encontros cancelados continuam visíveis no
  histórico (RT-04).
- **Esforço:** baixo — é trocar um `delete` por um `update` condicional,
  lógica já mapeada (3.8). **Risco:** baixo, mas vale tratar como
  correção isolada (pode ser feita a qualquer momento, inclusive antes
  da Fase 1, já que não depende de nada). **Depende de:** nada.
- **Implementação:** regra extraída pra função pura `meetingHasRecords`
  (`backend/src/modules/actions/meeting-delete-rules.ts`, com spec
  próprio) — presença, status `DONE`, ou qualquer campo de notas/
  planejamento/execução/conclusão/foto preenchido conta como registro.
  Resposta do `DELETE` ganhou `cancelled: boolean`; a exclusão em massa
  de Encontros no frontend mostra "Excluídos" e "Cancelados (tinham
  registro)" separadamente. Evidência completa em `PLAN.md`.

### Fase 13 — Relatório do Encontro

- Backend: endpoint de relatório por Encontro, pré-preenchido com
  presença, Percursos trabalhados e avaliações (Fase 7) — mesmo
  princípio já usado no relatório da Oficina (`ACTION_MANAGE_TEXT.report`).
- Frontend: aba/tela "Relatório" no Detail do Encontro; facilitador só
  complementa observação livre (J5-04).
- **Esforço:** médio. **Risco:** baixo — tela nova, reaproveita padrão
  já existente no nível da Oficina. **Depende de:** Fase 7.

### Fase 14 — Trilha: Nível, Requisito e Matrícula (gamificação sobre o Percurso)

- Só faz sentido depois da Fase 6/7 (Percurso + avaliação) estarem em
  uso real.
- Schema: `Nivel`, `Requisito` (aponta pra `Percurso`), `MatriculaTrilha`.
- Regra de liberação de Nível (faixa etária + pré-requisito) é lógica
  de serviço pura.
- Progresso calculado on-read a partir das avaliações da Fase 7, nunca
  armazenado em coluna própria — mesmo princípio do `getReport` de
  `Case`/`Attendance`. Um ledger append-only (`EventoProgresso`) só
  entra se a agregação simples não for granular o suficiente —
  avaliar depois de uso real, não desenhar antecipado.
- Frontend: módulo `trilhas` (Detail com Níveis/Requisitos); aba
  "Trilhas" na tela de Pessoa.
- **Esforço:** alto. **Risco:** médio-alto — maior bloco novo, mas sem
  tocar código existente (módulos novos por cima do Percurso).

### Fase 15 — Conquistas (selos)

- Depende 100% da Fase 14 já estar testada e aceita.
- Listener simples (método de serviço chamado após o evento de
  conclusão de Nível/Trilha) — sem infraestrutura de eventos nova.
- **Esforço:** baixo (depois da Fase 14 pronta). **Risco:** baixo.

### Fase 16 — Pendências (fila da equipe técnica) e notificação à Assistente Social

- Módulo novo e genérico: `Pendencia` (tenant, tipo, referência
  polimórfica leve, status, atribuída a um `User`, criada a partir de
  um evento). **Confirmado nesta revisão (3.9): não existe nenhuma
  infraestrutura de notificação hoje** — este é o primeiro mecanismo do
  tipo no sistema, não uma extensão.
- Gatilhos: `ParticipanteFaixaVencida` (decisão 2, possivelmente
  fundida com a Fase 9), `ConflitoHorarioDetectado` (se a Fase 11
  mostrar conflitos recorrentes) e `OcorrenciaRequerAtencaoSocial`
  (J6-01 — notifica a Assistente Social quando uma Ocorrência/Caso for
  marcado para atenção social).
- **Esforço:** médio. **Risco:** baixo — módulo isolado, não altera
  nada existente.

### Fase 17 — Acompanhamento e relatórios gerenciais (Jornada 7)

- Backend: agregações calculadas na consulta (nunca armazenadas) para:
  andamento do Projeto (Encontros realizados/cancelados/previstos,
  percentual concluído — J7-01); frequência por pessoa/Oficina/período
  (J7-02); relatórios por facilitador e período (J7-03, reaproveita a
  Fase 13); avanço por Percurso (J7-04, reaproveita a Fase 7 — "sem
  avaliações" deve aparecer como tal, nunca como zero); relatório
  separado de Encontros extraordinários (J7-05, reaproveita a flag da
  Fase 11).
- Frontend: telas de acompanhamento no Detail do Projeto e/ou
  dashboard, no padrão já usado pelos indicadores existentes.
- **Esforço:** médio-alto (agrega dado de quase todas as fases
  anteriores). **Risco:** baixo — só leitura, não altera nenhum dado.
  **Depende de:** Fases 6, 7, 11, 13 (ao menos parcialmente prontas
  pra cada relatório fazer sentido).

## 6. Riscos transversais

- **Quase nenhuma fase precisa de rename de model existente** —
  `Activity`/`Meeting`/`ActivityType` continuam com os nomes atuais no
  schema (só a Fase 0 mudou rótulo de UI); o resto ganha campos novos
  ou models vizinhos novos (`Eixo`, `Percurso`, `Sala`, `Etapa`,
  `Pendencia`).
- **Dados de seed/dev existentes** podem violar regras novas (faixa
  etária, sobreposição de horário) assim que a validação for ativada —
  mesmo problema já resolvido nesta sessão pra `AttendanceBenefit`/
  `Referral` (seed foi limpo e regerado). Mesmo plano se aplica aqui:
  rodar um relatório de violações antes de ativar o bloqueio, não
  depois.
- **A Fase 2 (modelo de vínculo Pessoa↔Grupo↔Projeto) continua sendo a
  de maior risco de todo o plano** — é a única que mexe em dado já
  materializado e pode exigir migração de participações existentes.
  Vale um protótipo/spike pequeno antes de comprometer a decisão 7.
- **A Fase 11 (séries) é a segunda de maior risco** — mexe em
  `previewActionOccurrences`/`updateActionOccurrenceBatch`, endpoints
  já usados em produção desde 2026-11-16, acrescentando várias regras
  novas (conflito, extraordinário, edição em lote) de uma vez. Vale
  considerar dividir em sub-entregas (conflito na prévia primeiro,
  edição em lote depois) em vez de uma fase só.
- **A Fase 14 (Trilha) é o único bloco que justifica, por si, todo o
  esforço da parte "gamificação" desta proposta** — mas ficou mais
  barata depois da Fase 7 criar a avaliação por Percurso como base
  própria, em vez de depender de um ledger de eventos desde o início.
- **A Fase 12 (cancelamento em vez de exclusão) é a correção mais
  barata e mais isolada de todo o plano** — considerar adiantá-la
  independente da ordem geral, já que hoje há um risco real de perda
  de dado de auditoria em produção.

## 7. Recomendação de sequenciamento

1. **Consertar o que já está em uso (Fases 0-3) vem antes de qualquer
   coisa nova** — menor risco por não mexerem em schema relevante
   (Fase 0 feita, 3) ou por corrigirem um padrão hoje inconsistente com
   teste de aceite objetivo (Fase 1). Fase 2 (maior risco do plano
   inteiro) pode ficar pra depois das Fases 0/1/3 se o desenho ainda
   não estiver maduro.
2. **Fase 12 (cancelar em vez de excluir) pode entrar em qualquer
   ponto da fila** — é isolada e corrige um risco de dado já presente
   hoje, não um risco introduzido por este plano.
3. **A estrutura nova segue a ordem de dependência real:**
   Oficina-modelo (4) → Eixo (5) → Percurso (6) → Avaliação por
   Percurso (7) → Etapa (8) e faixa etária (9) em paralelo (sem
   dependência forte) → Sala/conflitos (10) → Séries (11) → Relatório
   do Encontro (13, depende da 7) → Trilha (14) → Conquistas (15) →
   Pendências (16) → Acompanhamento/relatórios (17, por último, porque
   agrega dado de quase tudo que veio antes).

**Nenhuma fase deve começar sem aprovação explícita.**

## 8. Ordem alternativa: por dificuldade, não por prioridade

Pela dificuldade pura (esforço + risco, ignorando por um momento qual
dor é mais urgente), a ordem muda em relação à seção 7 — "mais fácil
primeiro":

1. **Fase 0** — rótulo + contadores. `[x]` concluída.
2. **Fase 12** — cancelar em vez de excluir Encontro. Troca um
   `delete` por um `update` condicional; lógica já mapeada (3.8).
3. **Fase 3** — presença por checkbox. Isolada.
4. **Fase 5** — Eixo. Catálogo simples, sem tocar em nada existente.
5. **Fase 4** — Oficina-modelo ganha campos. Só depende da decisão 1.
6. **Fase 8** — Etapa. Model novo pequeno.
7. **Fase 16** — Pendências. Módulo isolado e genérico (a notificação
   à Assistente Social soma escopo, mas continua sem tocar código
   existente).
8. **Fase 6** — Percurso. Mais trabalho que as anteriores, mas risco
   baixo: catálogo novo + 2 joins N:N.
9. **Fase 9** — faixa etária. Esforço baixo, mas sobe de risco por
   causa do dado de seed/produção que pode já violar a regra.
10. **Fase 1** — padrão único de Equipe. Esforço médio, mas tem teste
    de aceite objetivo (a duplicação some).
11. **Fase 7** — Avaliação por Percurso. Médio, depende da Fase 6.
12. **Fase 13** — Relatório do Encontro. Médio, reaproveita padrão já
    existente no nível da Oficina.
13. **Fase 10** — Sala + conflitos bloqueantes. Mexe em lógica que já
    está em produção (elegibilidade), soma uma entidade nova.
14. **Fase 2** — redesenho de Participantes. Continua entre as mais
    difíceis — é a única que mexe em dado já materializado e pode
    exigir migração.
15. **Fase 11** — Séries: prévia com conflitos, edição em lote,
    cancelar+recriar, extraordinário. A mais arriscada depois da Fase
    2 — mexe em endpoints de agendamento já usados em produção desde
    2026-11-16, com várias regras novas ao mesmo tempo.
16. **Fase 14** — Trilha. Esforço alto, só depois da Fase 6/7 validadas.
17. **Fase 15** — Conquistas. Fácil isoladamente, mas só existe depois
    da Fase 14.
18. **Fase 17** — Acompanhamento/relatórios. Esforço médio-alto só por
    agregar dado de quase tudo, mas risco baixo (só leitura) — natural
    que fique por último, já que depende de várias fases anteriores
    pra cada relatório individual fazer sentido.

**Diferença prática em relação à seção 7:** a Fase 2 continua sendo a
peça que mais merece um spike de design antes de qualquer código, não
importa em que posição da fila entrar — aqui ela só aparece mais tarde
porque "mais fácil" e "mais urgente" são coisas diferentes.
