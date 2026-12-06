# Jornadas de Uso — Terceiro Gestor

*Módulo de Projetos: Programa → Projeto → Oficina → Encontro → Percurso*

*Documento de apoio à definição do escopo. Não é aprovado. Cada história depende das decisões marcadas como **[D-nn]** (seção 9).*

---

## 0. Convenções

### Perfis (RBAC já existente)

| Perfil | Papel nas jornadas |
| --- | --- |
| **Administrador** | Configura permissões por módulo, salas e modelos de Oficina. |
| **Coordenador Pedagógico** | Administra Programas e Projetos, agenda Encontros, define Plano da Oficina e Percursos. Acompanha o andamento. |
| **Facilitador** | Conduz os Encontros: planeja, registra chamada, avalia percursos e cria ocorrências. **[D-01]** |
| **Assistente Social** | Recebe ocorrências e casos que exigem atenção social. |

### Permissões por módulo

Toda história indica quais ações o perfil precisa ter. A configuração é feita pelo Administrador, por módulo, com quatro ações: **Ver, Criar, Editar, Excluir**. Este documento não redefine a regra. Ele só informa a ação necessária. Por exemplo: *"Requer Criar em Encontros"*.

### Regras transversais desta versão

- **RT-01 Multitenancy:** nenhuma jornada mostra dados de outro tenant.
- **RT-02 Permissão no backend:** a ação é validada no servidor, não só escondida na tela.
- **RT-03 Auditoria:** alterações de agenda, sala, facilitador, percurso e caso ficam registradas (quem, quando, o quê).
- **RT-04 Sem exclusão silenciosa:** encontro com registros (presença, planejamento, relatório, avaliação) não é apagado; é cancelado (ver **[D-06]**).
- **RT-05 Mensagem clara:** conflito e erro de regra aparecem em linguagem do usuário.
- **RT-06 Dados sensíveis:** informação de caso e de ocorrência só aparece para quem tem permissão de Ver no módulo correspondente, como já ocorre hoje.

---

## Jornada 1 — Estrutura: Programa, Projeto, Oficina, Eixo e Percurso

### J1-01 Administrar Programas

Como **Coordenador Pedagógico**, quero criar, editar e encerrar Programas, para organizar a instituição em áreas de atuação.

- Requer Ver, Criar e Editar em **Programas**.
- Encerrar um Programa não apaga os Projetos vinculados; eles aparecem como "encerrados".

### J1-02 Administrar Projetos dentro de um Programa

Como **Coordenador Pedagógico**, quero criar Projetos dentro de um Programa, para que cada Projeto tenha suas Oficinas e sua equipe.

- Requer Criar em **Projetos**.
- Um Projeto pertence a um único Programa. **[D-02]**

### J1-03 Cadastrar Eixos norteadores

Como **Coordenador Pedagógico**, quero cadastrar Eixos norteadores no tenant, para organizar os Percursos por tema pedagógico.

- Requer Criar em **Eixos**.
- Eixo é catálogo do tenant, reutilizável entre Programas e Projetos. **[D-04]**
- Não permite nome duplicado no mesmo tenant.

### J1-04 Criar Percursos vinculados a um Eixo

Como **Coordenador Pedagógico**, quero criar Percursos dentro de um Eixo, para estruturar o conteúdo que cada Encontro trabalha.

- Requer Criar em **Percursos**.
- Um Percurso pertence a um Eixo. **[D-04]**
- Percurso é o tema trabalhado no Encontro, não o deslocamento entre Grupos (ver nota de nomenclatura no plano).
- Desativar um Percurso não remove avaliações já registradas.

### J1-05 Criar Oficina a partir de um modelo

Como **Coordenador Pedagógico**, quero criar uma Oficina a partir de um modelo do catálogo, para não preencher tudo do zero.

- Requer Criar em **Oficinas**.
- Os campos do modelo são sugestões editáveis na Oficina. Alterar a Oficina não altera o modelo.
- **[D-07]** define se o modelo é copiado (congelado) ou versionado.

### J1-06 Vincular Percursos à Oficina

Como **Coordenador Pedagógico**, quero indicar quais Percursos a Oficina trabalha, para que o planejamento dos Encontros os mostre como opção.

- Requer Editar em **Oficinas**.
- Um Percurso pode estar em mais de uma Oficina.

---

## Jornada 2 — Calendário: agendar, alterar e cancelar Encontros

### J2-01 Agendar Encontros em lote por período

Como **Coordenador Pedagógico**, quero gerar os Encontros de uma Oficina para um trimestre, semestre ou ano de uma vez, informando dia da semana, horário e período.

- Requer Criar em **Encontros**.
- Antes de gravar, o sistema mostra uma **prévia** com a lista de datas e os conflitos encontrados (ver jornada 3).
- A gravação só acontece depois da confirmação.
- Cada Encontro é um registro próprio, agrupado por uma série (`seriesId`).

### J2-02 Definir o plano pedagógico da Oficina no momento do agendamento

Como **Coordenador Pedagógico**, quero preencher o plano da Oficina na mesma tela do agendamento, para que a série já nasça com objetivos e percursos definidos.

- Requer Editar em **Oficinas**.
- O plano da Oficina é único por Oficina. Os Encontros herdam o plano como referência. **[D-09]**

### J2-03 Alterar o horário de uma série

Como **Coordenador Pedagógico**, quero mudar o horário de uma série inteira, sem recadastrar encontro por encontro.

- Requer Editar em **Encontros**.
- A prévia mostra quantos Encontros mudam e quais geram conflito. A alteração só é gravada após confirmação.
- Encontros já realizados ou com registros não são alterados nessa operação.

### J2-04 Alterar um Encontro isolado

Como **Coordenador Pedagógico**, quero mudar data, horário, sala ou facilitador de um único Encontro, sem afetar a série.

- Requer Editar em **Encontros**.
- A verificação de conflitos da jornada 3 se aplica.

### J2-05 Cancelar um semestre inteiro e recriar em outro horário

Como **Coordenador Pedagógico**, quero cancelar os Encontros futuros de um período e gerar uma nova série em outro horário, para corrigir a agenda sem perder o histórico.

- Requer Excluir em **Encontros** para cancelar, e Criar para gerar a nova série.
- Encontros cancelados continuam visíveis no histórico, marcados como cancelados. **[D-06]**
- Encontros com presença, planejamento ou relatório não são removidos; ficam cancelados com o registro preservado (RT-04).

### J2-06 Criar Encontro extraordinário

Como **Coordenador Pedagógico**, quero criar um Encontro avulso, fora da série, como uma palestra que surgiu de repente.

- Requer Criar em **Encontros**.
- Passa pela mesma verificação de conflitos de sala, facilitador e pessoas.
- Fica marcado como **extraordinário**, para aparecer separado nos relatórios.

---

## Jornada 3 — Logística: salas, facilitadores e conflitos

### J3-01 Cadastrar salas

Como **Administrador**, quero cadastrar as salas do tenant, com nome e capacidade, para usá-las nos Encontros.

- Requer Criar em **Salas**.
- Sala desativada não aparece para novos agendamentos, mas continua nos Encontros existentes.

### J3-02 Ver salas livres e ocupadas

Como **Coordenador Pedagógico**, quero ver a ocupação das salas por período, para saber quais estão livres antes de agendar.

- Requer Ver em **Salas**.
- A visão mostra, por sala, os Encontros que ocupam cada horário.

### J3-03 Vincular sala e facilitador ao Encontro

Como **Coordenador Pedagógico**, quero escolher sala e facilitador ao agendar, para ter controle logístico completo.

- Requer Editar em **Encontros**.
- Só aparecem salas ativas e facilitadores ativos.

### J3-04 Bloquear dupla reserva de sala ou facilitador

Como **Coordenador Pedagógico**, quero que o sistema não salve dois Encontros na mesma sala ou com o mesmo facilitador no mesmo horário.

- **Bloqueio:** a gravação é recusada e a mensagem indica o Encontro conflitante.
- Vale para agendamento em lote (a prévia já indica os conflitos), edição e encontro extraordinário.
- A validação fica no serviço, não no banco (ver nota técnica do plano).

### J3-05 Avisar conflito de pessoa entre projetos

Como **Coordenador Pedagógico**, quero ser avisado quando uma pessoa tem Encontros de projetos diferentes no mesmo horário.

- **Aviso:** não bloqueia o agendamento. **[D-05]**
- Visível apenas para a equipe técnica.

### J3-06 Ver horários livres do facilitador

Como **Coordenador Pedagógico**, quero ver a agenda de cada facilitador, para escolher alguém disponível.

- Requer Ver em **Encontros** e em **Facilitadores**.

---

## Jornada 4 — Planejamento: plano da Oficina e planejamento do Encontro

### J4-01 Plano da Oficina (Coordenador)

Como **Coordenador Pedagógico**, quero registrar objetivos, eixo e percursos gerais de cada Oficina, para orientar todos os facilitadores.

- Requer Editar em **Oficinas**.
- É o plano de referência. Não substitui o planejamento de cada Encontro.

### J4-02 Planejamento do Encontro (Facilitador)

Como **Facilitador**, quero preparar com antecedência as atividades de cada Encontro, para não improvisar em sala.

- Requer Editar em **Encontros** para o próprio Encontro. **[D-01]**
- Pode ser feito semanas antes. Fica disponível no dia do Encontro.
- Campos de planejamento não bloqueiam a chamada se estiverem vazios.

### J4-03 Escolher os Percursos do Encontro

Como **Facilitador**, quero escolher quais Percursos serão trabalhados em cada Encontro, dentro dos Percursos da Oficina.

- Requer Editar em **Encontros**.
- Um Encontro pode ter mais de um Percurso. **[D-03]**
- Só aparecem Percursos vinculados à Oficina (J1-06).

---

## Jornada 5 — Execução: agenda, chamada, avaliação e relatório

### J5-01 Ver a própria agenda

Como **Facilitador**, quero ver meus Encontros do dia, da semana e do mês, com sala e horário, para organizar meu tempo.

- Requer Ver em **Encontros**.
- Mostra apenas Encontros em que o facilitador está vinculado.

### J5-02 Fazer a chamada de forma prática

Como **Facilitador**, quero marcar presença com um toque por pessoa e "selecionar todos", para registrar a chamada em segundos.

- Requer Editar em **Presença**.
- Marcado = presente; desmarcado = ausente.
- Só aparecem pessoas elegíveis ao Encontro (escopo dos grupos agendados).
- Não altera avaliações já registradas.

### J5-03 Avaliar o avanço de cada atendido nos Percursos

Como **Facilitador**, quero avaliar o avanço de cada pessoa nos Percursos trabalhados, para acompanhar a evolução de forma precisa.

- Requer Editar em **Presença** ou em **Avaliações**, conforme configurado pelo Administrador.
- A escala de avaliação segue **[D-08]**.
- A avaliação fica vinculada ao Encontro e ao Percurso, e pode ser consultada depois.

### J5-04 Gerar o relatório do Encontro

Como **Facilitador**, quero preencher um relatório curto ao final do Encontro, com campos pré-preenchidos (data, sala, presença, Percursos), para registrar sem perder tempo.

- Requer Editar em **Relatórios**.
- Os dados de presença e Percursos vêm preenchidos; o facilitador só complementa o que é observação.
- Pode ser enviado ao Coordenador Pedagógico na conclusão.

### J5-05 Registrar ocorrência durante o Encontro

Como **Facilitador**, quero registrar uma ocorrência de forma rápida, a partir do próprio Encontro, para que a informação não se perca.

- Requer Criar em **Ocorrências**.
- Vincula automaticamente ao Encontro e à pessoa, quando houver.

---

## Jornada 6 — Cuidado: ocorrências, casos e notificação

### J6-01 Receber aviso de ocorrência que exige atenção social

Como **Assistente Social**, quero ser notificada quando uma ocorrência for marcada para atenção social, para agir sem esperar que alguém me procure.

- Requer Ver em **Ocorrências** ou **Casos**.
- A notificação aparece na tela inicial e pode ser vista na lista de pendências. **[D-10]**

### J6-02 Transformar ocorrência em caso

Como **Assistente Social**, quero abrir um caso a partir de uma ocorrência, para acompanhar a situação.

- Requer Criar em **Casos**.
- Mantém o vínculo com a ocorrência de origem.

### J6-03 Acompanhar casos com acesso restrito

Como **Assistente Social**, quero acompanhar casos e seu histórico, com acesso apenas aos dados que minha permissão permite.

- Requer Ver e Editar em **Casos**.
- Dados sensíveis seguem a regra RT-06.

---

## Jornada 7 — Acompanhamento: andamento, frequência e relatórios

### J7-01 Acompanhar o andamento do Projeto

Como **Coordenador Pedagógico**, quero ver em uma tela o andamento do Projeto: Encontros realizados, cancelados e previstos, e percentual concluído.

- Requer Ver em **Projetos**.
- Os números são calculados na consulta, não armazenados.

### J7-02 Acompanhar frequência dos atendidos

Como **Coordenador Pedagógico**, quero ver a frequência de cada pessoa por Oficina e por período.

- Requer Ver em **Presença**.
- Mostra presenças, faltas e percentual.

### J7-03 Ler relatórios dos facilitadores

Como **Coordenador Pedagógico**, quero ver os relatórios dos Encontros de cada facilitador, filtrados por período e Oficina.

- Requer Ver em **Relatórios**.

### J7-04 Ver avaliações por Percurso

Como **Coordenador Pedagógico**, quero ver o avanço de cada pessoa nos Percursos, para avaliar o resultado pedagógico do Projeto.

- Requer Ver em **Avaliações**.
- Sem avaliações, mostra "sem dados", não zero.

### J7-05 Relatório de Encontros extraordinários

Como **Coordenador Pedagógico**, quero um relatório separado dos Encontros extraordinários, para prestação de contas.

- Requer Ver em **Encontros**.

---

## Jornada 8 — Pessoas e grupos (referência)

Estas histórias já estão detalhadas no documento de histórias anterior. Aqui servem só como ponto de ligação com a agenda.

### J8-01 Montar a equipe do Projeto

Como **Coordenador Pedagógico**, quero montar a equipe do Projeto e reutilizar essa equipe nas Oficinas e nos Encontros.

- Requer Editar em **Projetos** (aba Equipe).
- Ver HU-01 a HU-07 no documento anterior.

### J8-02 Vincular grupos aos Encontros

Como **Coordenador Pedagógico**, quero que cada Encontro mostre só as pessoas dos grupos agendados para ele.

- Ver Fase 8 do plano e **[D-11]**.

---

## 9. Decisões pendentes

| Código | Decisão | Suposição adotada até confirmação |
| --- | --- | --- |
| **D-01** | O perfil Facilitador é um perfil RBAC próprio? | Sim, com permissões por módulo configuradas pelo Administrador. |
| **D-02** | Quem administra Programas? Existe "Gestor de Programa" ou é o Coordenador Pedagógico? | Coordenador Pedagógico. |
| **D-03** | Um Encontro pode ter mais de um Percurso? | **Resolvido ao contrário da suposição (correção 2026-12-04):** não, 1:1 (`Meeting.percursoId`) - decisão do usuário em 2026-12-01, Fase 6. Um Percurso é trabalhado por vários Encontros em sequência, nunca o inverso. |
| **D-04** | Eixo é catálogo do tenant e cada Percurso pertence a um Eixo? | **Resolvido, confere com a suposição (correção 2026-12-04):** sim para os dois - Fases 5 e 6. |
| **D-05** | Conflito de pessoa entre projetos: aviso ou bloqueio? | Aviso. Sala e facilitador: bloqueio. |
| **D-06** | Encontro com registros é cancelado ou excluído? | **Resolvido, confere com a suposição (correção 2026-12-04):** cancelado, histórico preservado - Fase 12. |
| **D-07** | Modelo de Oficina é copiado ou versionado? | Copiado no momento da criação. |
| **D-08** | Qual escala de avaliação por Percurso? Por Encontro ou por período? | **Resolvido (correção 2026-12-04):** por Encontro, mantém o Int 1-5 que já existia em `MeetingAttendance.qualityScore` - decisão confirmada com o usuário, Fase 7. |
| **D-09** | O plano da Oficina e o planejamento do Encontro são dois níveis separados? | Sim. |
| **D-10** | Ocorrências e casos já notificam a Assistente Social? Se sim, a notificação é extensão, não módulo novo. | **Resolvido (correção 2026-12-04):** sim, via `Pendencia` (fila da equipe técnica) - Fase 16. |
| **D-11** | Vínculo pessoa↔grupo ao vivo ou matrícula independente? | **Resolvido (correção 2026-12-04):** matrícula materializada + cascata automática (não "join ao vivo") - Fase 2. |

**Nota (2026-12-04):** as linhas acima marcadas "Resolvido" estavam
como pendentes neste documento desde que as Fases correspondentes do
plano de Oficinas/Percursos foram concluídas (25/11 a 02/12) - este
documento nunca foi revisitado depois. D-01, D-02, D-05, D-07 e D-09
não foram conferidos nesta correção (sem evidência direta encontrada) -
podem continuar pendentes de verdade, ou podem ter sido decididos
também sem que eu tenha achado a evidência; não assumir nenhum dos dois
sem checar.

---

## 10. Ordem sugerida de validação

1. Confirmar D-01, D-02, D-03, D-04 e D-06. Eles mudam a modelagem de Percurso, Encontro e permissões.
2. Verificar D-10 no código atual, antes de desenhar qualquer notificação.
3. Validar com a Assistente Social as jornadas 6 e 7 (dados e alertas).
4. Escrever os critérios de aceite automatizados para J2-01, J2-05 e J3-04, que são as jornadas de maior risco de regressão.
