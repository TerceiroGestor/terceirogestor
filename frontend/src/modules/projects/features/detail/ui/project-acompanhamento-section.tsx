"use client";

import * as React from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { usePathname, useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAuth } from "@/features/auth/auth-context";
import { getTenantSlugFromPath, withTenantPath } from "@/lib/tenant-path";
import {
  getProjectProgress,
  listActivities,
  listProjectAttendanceSummary,
  listProjectOccurrencesReport,
  listProjectPercursoProgress,
  type ApiActivity,
  type ApiProjectOccurrence,
  type ApiProjectProgress,
  type ProjectAttendanceSummaryItem,
  type ProjectPercursoProgressItem,
} from "@/modules/actions/api";
import { OCCURRENCE_STATUS_LABELS } from "@/modules/actions/shared/domain/actions.constants";
import {
  listProjectTeamParticipations,
  type ApiProjectTeamParticipation,
} from "@/modules/projects/api";
import { ListView } from "@/web-client/views/ListView";

/**
 * Fase 17 (plano Oficinas/Percursos, Acompanhamento - Jornada 7): 4
 * relatorios de Projeto, todos so leitura (nada e armazenado aqui) -
 * andamento (J7-01), frequencia por pessoa/Oficina (J7-02), Encontros
 * por facilitador/periodo + extraordinarios (J7-03+J7-05, mesma lista
 * com filtros diferentes) e avanco por Percurso (J7-04). Mesmo estilo
 * "tudo local, nada exportado separado" da Dashboard do tenant
 * (core-dashboard-client-page.tsx).
 */

const NONE_VALUE = "__none__";

function formatCompletionPercent(value: number | null) {
  return value === null ? "sem dados" : `${value}%`;
}

function formatRate(value: number | null) {
  return value === null ? "—" : `${Math.round(value * 100)}%`;
}

function formatScore(value: number | null) {
  return value === null ? "sem avaliações" : value.toFixed(1);
}

function formatDateOnly(value: string) {
  return new Date(value).toLocaleDateString("pt-BR", { timeZone: "UTC" });
}

function formatTimeOnly(value: string) {
  return new Date(value).toLocaleTimeString("pt-BR", {
    timeZone: "UTC",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function resolveErrorMessage(err: unknown, fallback: string) {
  return err && typeof err === "object" && "message" in err
    ? String((err as { message?: string }).message)
    : fallback;
}

function AndamentoSection({ projectId }: { projectId: string }) {
  const { token } = useAuth();
  const [progress, setProgress] = React.useState<ApiProjectProgress | null>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    if (!token) return;
    setLoading(true);
    getProjectProgress(token, projectId)
      .then(setProgress)
      .catch(() => setProgress(null))
      .finally(() => setLoading(false));
  }, [token, projectId]);

  return (
    <section className="flex flex-col gap-3">
      <h3 className="text-sm font-semibold text-foreground">Andamento</h3>
      {loading ? (
        <p className="text-sm text-muted-foreground">Carregando...</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="text-xs uppercase tracking-[0.3em]">Previstos</CardDescription>
              <CardTitle className="text-2xl">{progress?.total ?? 0}</CardTitle>
            </CardHeader>
            <CardContent className="pt-0 text-xs text-muted-foreground">
              Total de Encontros do Projeto.
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="text-xs uppercase tracking-[0.3em]">Realizados</CardDescription>
              <CardTitle className="text-2xl">{progress?.done ?? 0}</CardTitle>
            </CardHeader>
            <CardContent className="pt-0 text-xs text-muted-foreground">
              Encontros com status Realizado.
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="text-xs uppercase tracking-[0.3em]">Cancelados</CardDescription>
              <CardTitle className="text-2xl">{progress?.canceled ?? 0}</CardTitle>
            </CardHeader>
            <CardContent className="pt-0 text-xs text-muted-foreground">
              Encontros com status Cancelado.
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="text-xs uppercase tracking-[0.3em]">% concluído</CardDescription>
              <CardTitle className="text-2xl">
                {formatCompletionPercent(progress?.completionPercent ?? null)}
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-0 text-xs text-muted-foreground">
              Realizados sobre o total válido (exclui cancelados).
            </CardContent>
          </Card>
        </div>
      )}
    </section>
  );
}

function FrequenciaSection({ projectId }: { projectId: string }) {
  const { token } = useAuth();
  const [rows, setRows] = React.useState<ProjectAttendanceSummaryItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [from, setFrom] = React.useState("");
  const [to, setTo] = React.useState("");

  const load = React.useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const response = await listProjectAttendanceSummary(token, projectId, {
        from: from || undefined,
        to: to || undefined,
        limit: 100,
      });
      setRows(response.data);
    } catch (err) {
      setRows([]);
      setError(resolveErrorMessage(err, "Falha ao carregar frequência."));
    } finally {
      setLoading(false);
    }
  }, [token, projectId, from, to]);

  React.useEffect(() => {
    void load();
  }, [load]);

  const columns = React.useMemo<ColumnDef<ProjectAttendanceSummaryItem, unknown>[]>(
    () => [
      {
        id: "person",
        header: "Participante",
        accessorFn: (row) => row.enrollment.person.fullName,
        cell: ({ row }) => <span className="font-medium">{row.original.enrollment.person.fullName}</span>,
      },
      {
        id: "action",
        header: "Oficina",
        accessorFn: (row) => row.action.title,
      },
      {
        id: "frequency",
        header: "Frequência",
        accessorFn: (row) => row.attendanceRate ?? -1,
        cell: ({ row }) => {
          const { attendanceRate, presentCount, totalMeetings } = row.original;
          return (
            <div className="space-y-0.5">
              <div className="font-medium">{formatRate(attendanceRate)}</div>
              <div className="text-xs text-muted-foreground">
                {totalMeetings > 0 ? `${presentCount}/${totalMeetings} encontros` : "Sem encontros"}
              </div>
            </div>
          );
        },
      },
      {
        id: "quality",
        header: "Média de avaliação",
        accessorFn: (row) => row.averageQuality ?? -1,
        cell: ({ row }) => formatScore(row.original.averageQuality),
      },
    ],
    [],
  );

  return (
    <section className="flex flex-col gap-3">
      <h3 className="text-sm font-semibold text-foreground">Frequência por pessoa e Oficina</h3>
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1">
          <Label className="text-xs text-muted-foreground">De</Label>
          <Input type="date" value={from} onChange={(event) => setFrom(event.target.value)} className="h-9 w-40" />
        </div>
        <div className="flex flex-col gap-1">
          <Label className="text-xs text-muted-foreground">Até</Label>
          <Input type="date" value={to} onChange={(event) => setTo(event.target.value)} className="h-9 w-40" />
        </div>
      </div>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      {loading ? (
        <p className="text-sm text-muted-foreground">Carregando...</p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhum participante encontrado.</p>
      ) : (
        <ListView data={rows} columns={columns} getRowId={(row) => `${row.enrollment.id}:${row.action.id}`} showColumnVisibilityButton={false} bordered={false} />
      )}
    </section>
  );
}

function OcorrenciasReportSection({ projectId }: { projectId: string }) {
  const { token } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const tenantSlug = getTenantSlugFromPath(pathname);

  const [rows, setRows] = React.useState<ApiProjectOccurrence[]>([]);
  const [activities, setActivities] = React.useState<ApiActivity[]>([]);
  const [team, setTeam] = React.useState<ApiProjectTeamParticipation[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [from, setFrom] = React.useState("");
  const [to, setTo] = React.useState("");
  const [actionId, setActionId] = React.useState("");
  const [facilitadorPersonId, setFacilitadorPersonId] = React.useState("");
  const [onlyExtraordinary, setOnlyExtraordinary] = React.useState(false);

  React.useEffect(() => {
    if (!token) return;
    listActivities(token, projectId, { limit: 200 })
      .then((response) => setActivities(response.data))
      .catch(() => setActivities([]));
    listProjectTeamParticipations(token, projectId)
      .then(setTeam)
      .catch(() => setTeam([]));
  }, [token, projectId]);

  const load = React.useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const response = await listProjectOccurrencesReport(token, projectId, {
        from: from || undefined,
        to: to || undefined,
        actionId: actionId || undefined,
        facilitadorPersonId: facilitadorPersonId || undefined,
        isExtraordinary: onlyExtraordinary ? true : undefined,
        limit: 100,
      });
      setRows(response.data);
    } catch (err) {
      setRows([]);
      setError(resolveErrorMessage(err, "Falha ao carregar Encontros."));
    } finally {
      setLoading(false);
    }
  }, [token, projectId, from, to, actionId, facilitadorPersonId, onlyExtraordinary]);

  React.useEffect(() => {
    void load();
  }, [load]);

  const columns = React.useMemo<ColumnDef<ApiProjectOccurrence, unknown>[]>(
    () => [
      {
        id: "scheduledDate",
        header: "Data",
        accessorFn: (row) => row.scheduledDate,
        cell: ({ row }) => (
          <span>
            {formatDateOnly(row.original.scheduledDate)} · {formatTimeOnly(row.original.startTime)}
          </span>
        ),
      },
      {
        id: "action",
        header: "Oficina",
        accessorFn: (row) => row.action.title,
      },
      {
        id: "status",
        header: "Status",
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <Badge variant="outline">{OCCURRENCE_STATUS_LABELS[row.original.status]}</Badge>
            {row.original.isExtraordinary ? <Badge variant="outline">Extraordinário</Badge> : null}
          </div>
        ),
      },
      {
        id: "percurso",
        header: "Percurso",
        accessorFn: (row) => row.percurso?.name ?? "-",
      },
    ],
    [],
  );

  return (
    <section className="flex flex-col gap-3">
      <h3 className="text-sm font-semibold text-foreground">Relatório de Encontros</h3>
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1">
          <Label className="text-xs text-muted-foreground">De</Label>
          <Input type="date" value={from} onChange={(event) => setFrom(event.target.value)} className="h-9 w-40" />
        </div>
        <div className="flex flex-col gap-1">
          <Label className="text-xs text-muted-foreground">Até</Label>
          <Input type="date" value={to} onChange={(event) => setTo(event.target.value)} className="h-9 w-40" />
        </div>
        <div className="flex flex-col gap-1">
          <Label className="text-xs text-muted-foreground">Oficina</Label>
          <Select value={actionId || NONE_VALUE} onValueChange={(next) => setActionId(next === NONE_VALUE ? "" : next)}>
            <SelectTrigger className="h-9 w-48"><SelectValue placeholder="Todas" /></SelectTrigger>
            <SelectContent>
              <SelectItem value={NONE_VALUE}>Todas</SelectItem>
              {activities.map((activity) => (
                <SelectItem key={activity.id} value={activity.id}>{activity.title}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1">
          <Label className="text-xs text-muted-foreground">Facilitador</Label>
          <Select
            value={facilitadorPersonId || NONE_VALUE}
            onValueChange={(next) => setFacilitadorPersonId(next === NONE_VALUE ? "" : next)}
          >
            <SelectTrigger className="h-9 w-48"><SelectValue placeholder="Todos" /></SelectTrigger>
            <SelectContent>
              <SelectItem value={NONE_VALUE}>Todos</SelectItem>
              {team.map((participation) => (
                <SelectItem key={participation.personId} value={participation.personId}>
                  {participation.person.fullName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <label className="flex items-center gap-2 pb-2 text-sm">
          <Checkbox checked={onlyExtraordinary} onCheckedChange={(checked) => setOnlyExtraordinary(checked === true)} />
          Somente extraordinários
        </label>
      </div>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      {loading ? (
        <p className="text-sm text-muted-foreground">Carregando...</p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhum Encontro encontrado.</p>
      ) : (
        <ListView
          data={rows}
          columns={columns}
          getRowId={(row) => row.id}
          onRowClick={(row) =>
            router.push(
              withTenantPath(`/meetings/${row.id}?projectId=${projectId}&actionId=${row.actionId}`, tenantSlug),
            )
          }
          showColumnVisibilityButton={false}
          bordered={false}
        />
      )}
    </section>
  );
}

function PercursoProgressSection({ projectId }: { projectId: string }) {
  const { token } = useAuth();
  const [rows, setRows] = React.useState<ProjectPercursoProgressItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [from, setFrom] = React.useState("");
  const [to, setTo] = React.useState("");

  const load = React.useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const response = await listProjectPercursoProgress(token, projectId, {
        from: from || undefined,
        to: to || undefined,
      });
      setRows(response.data);
    } catch (err) {
      setRows([]);
      setError(resolveErrorMessage(err, "Falha ao carregar avanço por Percurso."));
    } finally {
      setLoading(false);
    }
  }, [token, projectId, from, to]);

  React.useEffect(() => {
    void load();
  }, [load]);

  const columns = React.useMemo<ColumnDef<ProjectPercursoProgressItem, unknown>[]>(
    () => [
      { id: "person", header: "Pessoa", accessorFn: (row) => row.fullName },
      { id: "percurso", header: "Percurso", accessorFn: (row) => row.percursoName },
      {
        id: "averageScore",
        header: "Nota média",
        accessorFn: (row) => row.averageScore ?? -1,
        cell: ({ row }) => formatScore(row.original.averageScore),
      },
      { id: "evaluatedCount", header: "Avaliações", accessorFn: (row) => row.evaluatedCount },
    ],
    [],
  );

  return (
    <section className="flex flex-col gap-3">
      <h3 className="text-sm font-semibold text-foreground">Avanço por Percurso</h3>
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1">
          <Label className="text-xs text-muted-foreground">De</Label>
          <Input type="date" value={from} onChange={(event) => setFrom(event.target.value)} className="h-9 w-40" />
        </div>
        <div className="flex flex-col gap-1">
          <Label className="text-xs text-muted-foreground">Até</Label>
          <Input type="date" value={to} onChange={(event) => setTo(event.target.value)} className="h-9 w-40" />
        </div>
      </div>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      {loading ? (
        <p className="text-sm text-muted-foreground">Carregando...</p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhum registro de avaliação ainda.</p>
      ) : (
        <ListView
          data={rows}
          columns={columns}
          getRowId={(row) => `${row.personId}:${row.percursoId}`}
          showColumnVisibilityButton={false}
          bordered={false}
        />
      )}
    </section>
  );
}

export function ProjectAcompanhamentoSection({ projectId }: { projectId: string }) {
  return (
    <div className="flex flex-col gap-8 px-1 py-4">
      <AndamentoSection projectId={projectId} />
      <FrequenciaSection projectId={projectId} />
      <OcorrenciasReportSection projectId={projectId} />
      <PercursoProgressSection projectId={projectId} />
    </div>
  );
}
