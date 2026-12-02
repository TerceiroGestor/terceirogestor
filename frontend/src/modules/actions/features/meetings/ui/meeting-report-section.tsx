"use client";

import * as React from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { RichText } from "@/components/ui/richtext/RichText";
import { resolveMediaUrl } from "@/lib/api";
import {
  listMeetingAttendances,
  type ApiMeeting,
  type MeetingAttendancesListItem,
} from "@/modules/actions/api";
import { OCCURRENCE_STATUS_LABELS } from "@/modules/actions/shared/domain/actions.constants";

/**
 * Fase 13 (plano Oficinas/Percursos, J5-04): relatório do Encontro,
 * pré-preenchido com data/sala/percurso/presença/avaliação - o
 * facilitador só complementa observação (campo "Notas", já existente e
 * editável na aba Detalhes). Achado ao planejar: não existe nenhum
 * endpoint/aba de relatório funcionando hoje para copiar (nem no nível
 * da Oficina - `ACTION_MANAGE_TEXT.report`/`action-report.constants.ts`
 * eram código órfão, sem nenhuma tela ligada). Tudo que o relatório usa
 * já existe em `Meeting`/`MeetingAttendance` - decisão do usuário:
 * compor só no frontend, sem endpoint novo.
 */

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

export function MeetingReportSection({
  token,
  projectId,
  actionId,
  meeting,
}: {
  token: string;
  projectId: string;
  actionId: string;
  meeting: ApiMeeting;
}) {
  const [rows, setRows] = React.useState<MeetingAttendancesListItem[]>([]);
  const [loading, setLoading] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    setLoading(true);
    listMeetingAttendances(token, projectId, actionId, meeting.id, { limit: 200 })
      .then((response) => {
        if (active) setRows(response.data);
      })
      .catch(() => {
        if (active) setRows([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token, projectId, actionId, meeting.id]);

  const summary = React.useMemo(() => {
    let present = 0;
    let absent = 0;
    let excused = 0;
    let notRecorded = 0;
    for (const row of rows) {
      const status = row.attendance?.status;
      if (status === "PRESENT") present += 1;
      else if (status === "EXCUSED") excused += 1;
      else if (status === "ABSENT") absent += 1;
      else notRecorded += 1;
    }
    return { total: rows.length, present, absent, excused, notRecorded };
  }, [rows]);

  const highlights = React.useMemo(() => rows.filter((row) => row.attendance?.isHighlight), [rows]);

  const qualityRows = React.useMemo(
    () => rows.filter((row) => typeof row.attendance?.qualityScore === "number"),
    [rows],
  );
  const qualityAverage = qualityRows.length
    ? qualityRows.reduce((sum, row) => sum + (row.attendance?.qualityScore ?? 0), 0) / qualityRows.length
    : null;

  return (
    <div id="meeting-report-print" className="flex flex-col gap-6 px-1 py-4">
      <style>{`
        @media print {
          body * { visibility: hidden; }
          #meeting-report-print, #meeting-report-print * { visibility: visible; }
          #meeting-report-print { position: absolute; left: 0; top: 0; width: 100%; padding: 24px; }
          #meeting-report-print .no-print { display: none !important; }
        }
      `}</style>

      <div className="no-print flex items-start justify-between gap-4">
        <p className="text-sm text-muted-foreground">
          Prévia do relatório deste Encontro. Use Imprimir para gerar um PDF.
        </p>
        <Button type="button" variant="outline" size="sm" onClick={() => window.print()}>
          Imprimir
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <p className="text-xs font-medium text-muted-foreground">Data</p>
          <p className="text-sm">
            {formatDateOnly(meeting.scheduledDate)} · {formatTimeOnly(meeting.startTime)}
            {meeting.endTime ? `–${formatTimeOnly(meeting.endTime)}` : ""}
          </p>
        </div>
        <div>
          <p className="text-xs font-medium text-muted-foreground">Status</p>
          <div className="flex items-center gap-2">
            <Badge variant="outline">{OCCURRENCE_STATUS_LABELS[meeting.status]}</Badge>
            {meeting.isExtraordinary ? <Badge variant="outline">Extraordinário</Badge> : null}
          </div>
        </div>
        <div>
          <p className="text-xs font-medium text-muted-foreground">Sala</p>
          <p className="text-sm">{meeting.sala?.name ?? "Não informada"}</p>
        </div>
        <div>
          <p className="text-xs font-medium text-muted-foreground">Percurso</p>
          <p className="text-sm">{meeting.percurso?.name ?? "Nenhum percurso vinculado"}</p>
        </div>
      </div>

      <div>
        <p className="text-xs font-medium text-muted-foreground">Presença</p>
        {loading ? (
          <p className="text-sm text-muted-foreground">Carregando...</p>
        ) : summary.total === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhum participante elegível pra este Encontro.</p>
        ) : (
          <p className="text-sm">
            {summary.present} presente(s), {summary.absent} ausente(s), {summary.excused} justificado(s)
            {summary.notRecorded ? `, ${summary.notRecorded} não registrado(s)` : ""} — {summary.total} no
            total.
          </p>
        )}
      </div>

      {meeting.percursoId ? (
        <div>
          <p className="text-xs font-medium text-muted-foreground">Avaliação do Percurso</p>
          <p className="text-sm">
            {qualityRows.length
              ? `${qualityRows.length} avaliação(ões) registrada(s), média ${qualityAverage?.toFixed(1)}.`
              : "Nenhuma avaliação registrada."}
          </p>
        </div>
      ) : null}

      <div>
        <p className="text-xs font-medium text-muted-foreground">Destaques</p>
        {highlights.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhum destaque registrado.</p>
        ) : (
          <ul className="mt-1 space-y-1">
            {highlights.map((row) => (
              <li key={row.enrollment.id} className="text-sm">
                <span className="font-medium">{row.enrollment.person.fullName}</span>
                {row.attendance?.qualityNotes ? ` — ${row.attendance.qualityNotes}` : ""}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <p className="text-xs font-medium text-muted-foreground">Notas</p>
        <p className="whitespace-pre-wrap text-sm">{meeting.notes || "Não informado."}</p>
      </div>

      <div>
        <p className="mb-2 text-xs font-medium text-muted-foreground">Planejamento</p>
        <RichText value={meeting.planHtml ?? ""} onChange={() => {}} disabled />
      </div>
      <div>
        <p className="mb-2 text-xs font-medium text-muted-foreground">Execução</p>
        <RichText value={meeting.executedHtml ?? ""} onChange={() => {}} disabled />
      </div>
      <div>
        <p className="mb-2 text-xs font-medium text-muted-foreground">Conclusão</p>
        <RichText value={meeting.conclusionHtml ?? ""} onChange={() => {}} disabled />
      </div>

      {meeting.photoPaths && meeting.photoPaths.length > 0 ? (
        <div>
          <p className="mb-2 text-xs font-medium text-muted-foreground">Fotos</p>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            {meeting.photoPaths.map((path) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={path}
                src={resolveMediaUrl(path)}
                alt="Foto do encontro"
                className="h-32 w-full rounded-lg border border-border/60 object-cover"
              />
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
