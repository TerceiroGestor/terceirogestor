"use client";

import type { DataProvider, SearchArgs, SearchResult } from "@/web-client/data-provider/types";
import { listAuditLogs } from "@/web-client/data-provider/rest/audit";
import { searchPantryDonors } from "@/web-client/data-provider/rest/pantry-donors";
import { searchPantryHistory } from "@/web-client/data-provider/rest/pantry-history";
import { searchDepositDonors } from "@/web-client/data-provider/rest/deposit-donors";
import { searchDepositHistory } from "@/web-client/data-provider/rest/deposit-history";
import {
  createAdminRole,
  createAdminUser,
  deleteAdminRole,
  deleteAdminUser,
  readAdminAuditLog,
  readAdminRole,
  readAdminSettingsOverview,
  readAdminTenant,
  readAdminUser,
  searchAdminAuditLogs,
  searchAdminPermissions,
  searchAdminRoles,
  searchAdminUsers,
  updateAdminRole,
  updateAdminTenant,
  updateAdminUser,
} from "@/web-client/data-provider/rest/admin";
import {
  createProgramRecord,
  deleteProgramRecord,
  readProgram,
  searchPrograms,
  updateProgramRecord,
} from "@/web-client/data-provider/rest/programs";
import {
  createPeopleGroupRecord,
  deletePeopleGroupRecord,
  readPeopleGroup,
  searchPeopleGroups,
  updatePeopleGroupRecord,
} from "@/web-client/data-provider/rest/people-groups";
import {
  createOccurrenceRecord,
  deleteOccurrenceRecord,
  readOccurrence,
  searchOccurrences,
  updateOccurrenceRecord,
} from "@/web-client/data-provider/rest/occurrences";
import {
  createAttendanceRecord,
  deleteAttendanceRecord,
  readAttendance,
  searchAttendances,
  updateAttendanceRecord,
} from "@/web-client/data-provider/rest/attendances";
import {
  createReferralRecord,
  deleteReferralRecord,
  readReferral,
  searchReferrals,
  updateReferralRecord,
} from "@/web-client/data-provider/rest/referrals";
import {
  createCaseRecord,
  deleteCaseRecord,
  readCase,
  searchCases,
  updateCaseRecord,
} from "@/web-client/data-provider/rest/cases";
import {
  createEixoRecord,
  deleteEixoRecord,
  readEixo,
  searchEixos,
  updateEixoRecord,
} from "@/web-client/data-provider/rest/eixos";
import {
  createPercursoRecord,
  deletePercursoRecord,
  readPercurso,
  searchPercursos,
  updatePercursoRecord,
} from "@/web-client/data-provider/rest/percursos";
import {
  createSalaRecord,
  deleteSalaRecord,
  readSala,
  searchSalas,
  updateSalaRecord,
} from "@/web-client/data-provider/rest/salas";
import {
  createTrilhaRecord,
  deleteTrilhaRecord,
  readTrilha,
  searchTrilhas,
  updateTrilhaRecord,
} from "@/web-client/data-provider/rest/trilhas";
import {
  deletePendenciaRecord,
  readPendencia,
  searchPendencias,
  updatePendenciaRecord,
} from "@/web-client/data-provider/rest/pendencias";
import {
  createProjectRecord,
  deleteProjectRecord,
  readProject,
  searchProjects,
  updateProjectRecord,
} from "@/web-client/data-provider/rest/projects";
import { searchActions } from "@/web-client/data-provider/rest/actions";
import {
  createPersonRecord,
  deletePersonRecord,
  readPerson,
  searchPeople,
  updatePersonRecord,
} from "@/web-client/data-provider/rest/people";
import {
  createTaskRecordRemote,
  deleteTaskRecordRemote,
  readTask,
  searchTaskAudit,
  searchTasks,
  updateTaskRecordRemote,
} from "@/web-client/data-provider/rest/tasks";
import { searchPantryStock } from "@/web-client/data-provider/rest/pantry-stock";
import { searchDepositStock } from "@/web-client/data-provider/rest/deposit-stock";
import {
  createPantryItem,
  createPantryDonor,
  createPantryEntry,
  createPantryExit,
  deletePantryItem,
  deletePantryDonor,
  deletePantryEntry,
  deletePantryExit,
  getPantryItem,
  getPantryDonor,
  getPantryEntry,
  getPantryExit,
  listPantryDonorAuditLogs,
  listPantryEntryAuditLogs,
  listPantryItemAuditLogs,
  listPantryExitAuditLogs,
  updatePantryItem,
  updatePantryDonor,
  updatePantryEntry,
  updatePantryExit,
} from "@/modules/pantry/api";
import {
  createDepositItem,
  createDepositDonor,
  createDepositEntry,
  createDepositExit,
  deleteDepositItem,
  deleteDepositDonor,
  deleteDepositEntry,
  deleteDepositExit,
  getDepositItem,
  getDepositDonor,
  getDepositEntry,
  getDepositExit,
  listDepositDonorAuditLogs,
  listDepositEntryAuditLogs,
  listDepositItemAuditLogs,
  listDepositExitAuditLogs,
  updateDepositItem,
  updateDepositDonor,
  updateDepositEntry,
  updateDepositExit,
} from "@/modules/deposit/api";

const inflightReadRequests = new Map<string, Promise<unknown>>();
const inflightSearchRequests = new Map<string, Promise<unknown>>();

function withInFlightRequest<T>(
  store: Map<string, Promise<unknown>>,
  key: string,
  load: () => Promise<T>,
) {
  const existing = store.get(key);
  if (existing) {
    return existing as Promise<T>;
  }

  const request = load().finally(() => {
    store.delete(key);
  });
  store.set(key, request as Promise<unknown>);
  return request;
}

export function createRestDataProvider({ token }: { token: string | null }): DataProvider {
  async function assertToken() {
    if (!token) {
      throw new Error("Token ausente.");
    }
    return token;
  }

  function normalizeAuditSourceContext(
    value: unknown,
  ): Array<{ entity?: string; ids: string[] }> {
    if (!Array.isArray(value)) return [];

    return value
      .map((item) => {
        if (!item || typeof item !== "object") {
          return null;
        }

        const entity =
          typeof (item as { entity?: unknown }).entity === "string"
            ? (item as { entity: string }).entity
            : undefined;
        const ids = Array.isArray((item as { ids?: unknown }).ids)
          ? (item as { ids: unknown[] }).ids
              .map((entry) => String(entry ?? "").trim())
              .filter(Boolean)
          : [];

        if (!entity && !ids.length) {
          return null;
        }

        return { entity, ids };
      })
      .filter(Boolean) as Array<{ entity?: string; ids: string[] }>;
  }

  return {
    async search<T>(model: string, args: SearchArgs) {
      const authToken = await assertToken();
      const requestKey = JSON.stringify(["search", authToken, model, args]);
      return withInFlightRequest(inflightSearchRequests, requestKey, async () => {
        switch (model) {
          case "admin.users":
            return (await searchAdminUsers(authToken, args)) as unknown as SearchResult<T>;
          case "admin.roles":
            return (await searchAdminRoles(authToken, args)) as unknown as SearchResult<T>;
          case "admin.permissions":
            return (await searchAdminPermissions(authToken, args)) as unknown as SearchResult<T>;
          case "admin.audit":
            return (await searchAdminAuditLogs(authToken, args)) as unknown as SearchResult<T>;
          case "pantry.history":
            return (await searchPantryHistory(authToken, args)) as unknown as SearchResult<T>;
          case "pantry.donors":
            return (await searchPantryDonors(authToken, args)) as unknown as SearchResult<T>;
          case "deposit.history":
            return (await searchDepositHistory(authToken, args)) as unknown as SearchResult<T>;
          case "deposit.donors":
            return (await searchDepositDonors(authToken, args)) as unknown as SearchResult<T>;
          case "pantry.items.audit": {
            const entityId =
              typeof args.context?.entityId === "string" ? args.context.entityId : "";
            if (!entityId) {
              throw new Error("entityId ausente para auditoria do item.");
            }
            return (await listPantryItemAuditLogs(authToken, entityId, {
              page:
                typeof args.pagination?.pageIndex === "number"
                  ? args.pagination.pageIndex + 1
                  : undefined,
              limit: args.pagination?.pageSize,
            })) as unknown as SearchResult<T>;
          }
          case "pantry.donors.audit": {
            const entityId =
              typeof args.context?.entityId === "string" ? args.context.entityId : "";
            if (!entityId) {
              throw new Error("entityId ausente para auditoria do doador.");
            }
            return (await listPantryDonorAuditLogs(authToken, entityId, {
              page:
                typeof args.pagination?.pageIndex === "number"
                  ? args.pagination.pageIndex + 1
                  : undefined,
              limit: args.pagination?.pageSize,
            })) as unknown as SearchResult<T>;
          }
          case "pantry.entries.audit": {
            const entityId =
              typeof args.context?.entityId === "string" ? args.context.entityId : "";
            if (!entityId) {
              throw new Error("entityId ausente para auditoria da entrada.");
            }
            return (await listPantryEntryAuditLogs(authToken, entityId, {
              page:
                typeof args.pagination?.pageIndex === "number"
                  ? args.pagination.pageIndex + 1
                  : undefined,
              limit: args.pagination?.pageSize,
            })) as unknown as SearchResult<T>;
          }
          case "pantry.exits.audit": {
            const entityId =
              typeof args.context?.entityId === "string" ? args.context.entityId : "";
            if (!entityId) {
              throw new Error("entityId ausente para auditoria da saida.");
            }
            return (await listPantryExitAuditLogs(authToken, entityId, {
              page:
                typeof args.pagination?.pageIndex === "number"
                  ? args.pagination.pageIndex + 1
                  : undefined,
              limit: args.pagination?.pageSize,
            })) as unknown as SearchResult<T>;
          }
          case "deposit.items.audit": {
            const entityId =
              typeof args.context?.entityId === "string" ? args.context.entityId : "";
            if (!entityId) {
              throw new Error("entityId ausente para auditoria do item.");
            }
            return (await listDepositItemAuditLogs(authToken, entityId, {
              page:
                typeof args.pagination?.pageIndex === "number"
                  ? args.pagination.pageIndex + 1
                  : undefined,
              limit: args.pagination?.pageSize,
            })) as unknown as SearchResult<T>;
          }
          case "deposit.donors.audit": {
            const entityId =
              typeof args.context?.entityId === "string" ? args.context.entityId : "";
            if (!entityId) {
              throw new Error("entityId ausente para auditoria da origem.");
            }
            return (await listDepositDonorAuditLogs(authToken, entityId, {
              page:
                typeof args.pagination?.pageIndex === "number"
                  ? args.pagination.pageIndex + 1
                  : undefined,
              limit: args.pagination?.pageSize,
            })) as unknown as SearchResult<T>;
          }
          case "deposit.entries.audit": {
            const entityId =
              typeof args.context?.entityId === "string" ? args.context.entityId : "";
            if (!entityId) {
              throw new Error("entityId ausente para auditoria da entrada.");
            }
            return (await listDepositEntryAuditLogs(authToken, entityId, {
              page:
                typeof args.pagination?.pageIndex === "number"
                  ? args.pagination.pageIndex + 1
                  : undefined,
              limit: args.pagination?.pageSize,
            })) as unknown as SearchResult<T>;
          }
          case "deposit.exits.audit": {
            const entityId =
              typeof args.context?.entityId === "string" ? args.context.entityId : "";
            if (!entityId) {
              throw new Error("entityId ausente para auditoria da saida.");
            }
            return (await listDepositExitAuditLogs(authToken, entityId, {
              page:
                typeof args.pagination?.pageIndex === "number"
                  ? args.pagination.pageIndex + 1
                  : undefined,
              limit: args.pagination?.pageSize,
            })) as unknown as SearchResult<T>;
          }
          case "pantry.stock":
            return (await searchPantryStock(authToken, args)) as unknown as SearchResult<T>;
          case "deposit.stock":
            return (await searchDepositStock(authToken, args)) as unknown as SearchResult<T>;
          case "people.list":
            return (await searchPeople(authToken, args)) as unknown as SearchResult<T>;
          case "programs.list":
            return (await searchPrograms(authToken, args)) as unknown as SearchResult<T>;
          case "people-groups.list":
            return (await searchPeopleGroups(authToken, args)) as unknown as SearchResult<T>;
          case "occurrences.list":
            return (await searchOccurrences(authToken, args)) as unknown as SearchResult<T>;
          case "attendances.list":
            return (await searchAttendances(authToken, args)) as unknown as SearchResult<T>;
          case "referrals.list":
            return (await searchReferrals(authToken, args)) as unknown as SearchResult<T>;
          case "cases.list":
            return (await searchCases(authToken, args)) as unknown as SearchResult<T>;
          case "eixos.list":
            return (await searchEixos(authToken, args)) as unknown as SearchResult<T>;
          case "percursos.list":
            return (await searchPercursos(authToken, args)) as unknown as SearchResult<T>;
          case "salas.list":
            return (await searchSalas(authToken, args)) as unknown as SearchResult<T>;
          case "trilhas.list":
            return (await searchTrilhas(authToken, args)) as unknown as SearchResult<T>;
          case "pendencias.list":
            return (await searchPendencias(authToken, args)) as unknown as SearchResult<T>;
          case "projects.list":
            return (await searchProjects(authToken, args)) as unknown as SearchResult<T>;
          case "actions.list":
            return (await searchActions(authToken, args)) as unknown as SearchResult<T>;
          case "tasks.list":
            return (await searchTasks(authToken, args)) as unknown as SearchResult<T>;
          case "tasks.audit":
            return (await searchTaskAudit(authToken, args)) as unknown as SearchResult<T>;
          case "audit.logs":
          {
            const page =
              typeof args.pagination?.pageIndex === "number"
                ? args.pagination.pageIndex + 1
                : undefined;
            const limit = args.pagination?.pageSize;
            const action =
              typeof args.context?.action === "string" ? args.context.action : undefined;
            const entity =
              typeof args.context?.entity === "string" ? args.context.entity : undefined;
            const entityId =
              typeof args.context?.entityId === "string" ? args.context.entityId : undefined;
            const userId =
              typeof args.context?.userId === "string" ? args.context.userId : undefined;
            const from = typeof args.context?.from === "string" ? args.context.from : undefined;
            const to = typeof args.context?.to === "string" ? args.context.to : undefined;
            const search =
              typeof args.context?.search === "string" ? args.context.search : undefined;
            const sourceContext = normalizeAuditSourceContext(args.context?.sourceContext);

            if (sourceContext.length) {
              const requests = sourceContext.flatMap((source) => {
                const requestEntity = source.entity ?? entity;

                if (!source.ids.length) {
                  return [
                    listAuditLogs(authToken, {
                      page,
                      limit,
                      action,
                      entity: requestEntity,
                      userId,
                      from,
                      to,
                      search,
                    }),
                  ];
                }

                return source.ids.map((sourceId) =>
                  listAuditLogs(authToken, {
                    page,
                    limit,
                    action,
                    entity: requestEntity,
                    entityId: sourceId,
                    userId,
                    from,
                    to,
                    search,
                  }),
                );
              });

              const responses = await Promise.all(requests);
              const uniqueLogs = new Map<string, T>();

              responses.forEach((response) => {
                response.data.forEach((log) => {
                  const key =
                    log && typeof log === "object" && "id" in log
                      ? String((log as { id?: unknown }).id ?? "")
                      : "";
                  uniqueLogs.set(key || JSON.stringify(log), log as T);
                });
              });

              const combinedData = Array.from(uniqueLogs.values());
              const total = responses.reduce(
                (sum, response) => sum + (response.pagination?.total ?? response.data.length),
                0,
              );

              return {
                data: combinedData,
                pagination: {
                  page: page ?? 1,
                  limit: limit ?? Math.max(combinedData.length, 1),
                  total,
                  pages:
                    limit && limit > 0 ? Math.max(Math.ceil(total / limit), 1) : 1,
                },
              } as SearchResult<T>;
            }

            return (await listAuditLogs(authToken, {
              page,
              limit,
              action,
              entity,
              entityId,
              userId,
              from,
              to,
              search,
            })) as unknown as SearchResult<T>;
          }
          default:
            throw new Error(`Model nao suportado: ${model}`);
        }
      });
    },
    async read<T>(model: string, id: string) {
      const authToken = await assertToken();
      const requestKey = JSON.stringify(["read", authToken, model, id]);
      return withInFlightRequest(inflightReadRequests, requestKey, async () => {
        switch (model) {
          case "admin.settings":
            return (await readAdminSettingsOverview(authToken)) as unknown as T;
          case "admin.tenant":
            return (await readAdminTenant(authToken)) as unknown as T;
          case "admin.users":
            return (await readAdminUser(authToken, id)) as unknown as T;
          case "admin.roles":
            return (await readAdminRole(authToken, id)) as unknown as T;
          case "admin.audit":
            return (await readAdminAuditLog(authToken, id)) as unknown as T;
          case "pantry.items":
            return (await getPantryItem(authToken, id)) as unknown as T;
          case "pantry.donors":
            return (await getPantryDonor(authToken, id)) as unknown as T;
          case "pantry.entries":
            return (await getPantryEntry(authToken, id)) as unknown as T;
          case "pantry.exits":
            return (await getPantryExit(authToken, id)) as unknown as T;
          case "deposit.items":
            return (await getDepositItem(authToken, id)) as unknown as T;
          case "deposit.donors":
            return (await getDepositDonor(authToken, id)) as unknown as T;
          case "deposit.entries":
            return (await getDepositEntry(authToken, id)) as unknown as T;
          case "deposit.exits":
            return (await getDepositExit(authToken, id)) as unknown as T;
          case "people.detail":
            return (await readPerson(authToken, id)) as unknown as T;
          case "programs.detail":
            return (await readProgram(authToken, id)) as unknown as T;
          case "people-groups.detail":
            return (await readPeopleGroup(authToken, id)) as unknown as T;
          case "occurrences.detail":
            return (await readOccurrence(authToken, id)) as unknown as T;
          case "attendances.detail":
            return (await readAttendance(authToken, id)) as unknown as T;
          case "referrals.detail":
            return (await readReferral(authToken, id)) as unknown as T;
          case "cases.detail":
            return (await readCase(authToken, id)) as unknown as T;
          case "eixos.detail":
            return (await readEixo(authToken, id)) as unknown as T;
          case "percursos.detail":
            return (await readPercurso(authToken, id)) as unknown as T;
          case "salas.detail":
            return (await readSala(authToken, id)) as unknown as T;
          case "trilhas.detail":
            return (await readTrilha(authToken, id)) as unknown as T;
          case "pendencias.detail":
            return (await readPendencia(authToken, id)) as unknown as T;
          case "projects.detail":
            return (await readProject(authToken, id)) as unknown as T;
          case "tasks.detail":
            return (await readTask(authToken, id)) as unknown as T;
          default:
            throw new Error(`read() nao implementado para ${model}`);
        }
      });
    },
    async create<T>(model: string, payload: unknown) {
      const authToken = await assertToken();
      switch (model) {
        case "admin.users":
          return (await createAdminUser(authToken, payload as never)) as unknown as T;
        case "admin.roles":
          return (await createAdminRole(authToken, payload as never)) as unknown as T;
        case "pantry.items":
          return (await createPantryItem(authToken, payload as never)) as unknown as T;
        case "pantry.donors":
          return (await createPantryDonor(authToken, payload as never)) as unknown as T;
        case "pantry.entries":
          return (await createPantryEntry(authToken, payload as never)) as unknown as T;
        case "pantry.exits":
          return (await createPantryExit(authToken, payload as never)) as unknown as T;
        case "deposit.items":
          return (await createDepositItem(authToken, payload as never)) as unknown as T;
        case "deposit.donors":
          return (await createDepositDonor(authToken, payload as never)) as unknown as T;
        case "deposit.entries":
          return (await createDepositEntry(authToken, payload as never)) as unknown as T;
        case "deposit.exits":
          return (await createDepositExit(authToken, payload as never)) as unknown as T;
        case "people.detail":
          return (await createPersonRecord(authToken, payload as never)) as unknown as T;
        case "programs.detail":
          return (await createProgramRecord(authToken, payload as never)) as unknown as T;
        case "people-groups.detail":
          return (await createPeopleGroupRecord(authToken, payload as never)) as unknown as T;
        case "occurrences.detail":
          return (await createOccurrenceRecord(authToken, payload as never)) as unknown as T;
        case "attendances.detail":
          return (await createAttendanceRecord(authToken, payload as never)) as unknown as T;
        case "referrals.detail":
          return (await createReferralRecord(authToken, payload as never)) as unknown as T;
        case "cases.detail":
          return (await createCaseRecord(authToken, payload as never)) as unknown as T;
        case "eixos.detail":
          return (await createEixoRecord(authToken, payload as never)) as unknown as T;
        case "percursos.detail":
          return (await createPercursoRecord(authToken, payload as never)) as unknown as T;
        case "salas.detail":
          return (await createSalaRecord(authToken, payload as never)) as unknown as T;
        case "trilhas.detail":
          return (await createTrilhaRecord(authToken, payload as never)) as unknown as T;
        case "projects.detail":
          return (await createProjectRecord(authToken, payload as never)) as unknown as T;
        case "tasks.detail":
          return (await createTaskRecordRemote(authToken, payload as never)) as unknown as T;
        default:
          throw new Error(`create() nao implementado para ${model}`);
      }
    },
    async update<T>(model: string, id: string, payload: unknown) {
      const authToken = await assertToken();
      switch (model) {
        case "admin.tenant":
          return (await updateAdminTenant(authToken, payload as never)) as unknown as T;
        case "admin.users":
          return (await updateAdminUser(authToken, id, payload as never)) as unknown as T;
        case "admin.roles":
          return (await updateAdminRole(authToken, id, payload as never)) as unknown as T;
        case "pantry.items":
          return (await updatePantryItem(authToken, id, payload as never)) as unknown as T;
        case "pantry.donors":
          return (await updatePantryDonor(authToken, id, payload as never)) as unknown as T;
        case "pantry.entries":
          return (await updatePantryEntry(authToken, id, payload as never)) as unknown as T;
        case "pantry.exits":
          return (await updatePantryExit(authToken, id, payload as never)) as unknown as T;
        case "deposit.items":
          return (await updateDepositItem(authToken, id, payload as never)) as unknown as T;
        case "deposit.donors":
          return (await updateDepositDonor(authToken, id, payload as never)) as unknown as T;
        case "deposit.entries":
          return (await updateDepositEntry(authToken, id, payload as never)) as unknown as T;
        case "deposit.exits":
          return (await updateDepositExit(authToken, id, payload as never)) as unknown as T;
        case "people.detail":
          return (await updatePersonRecord(authToken, id, payload as never)) as unknown as T;
        case "programs.detail":
          return (await updateProgramRecord(authToken, id, payload as never)) as unknown as T;
        case "people-groups.detail":
          return (await updatePeopleGroupRecord(authToken, id, payload as never)) as unknown as T;
        case "occurrences.detail":
          return (await updateOccurrenceRecord(authToken, id, payload as never)) as unknown as T;
        case "attendances.detail":
          return (await updateAttendanceRecord(authToken, id, payload as never)) as unknown as T;
        case "referrals.detail":
          return (await updateReferralRecord(authToken, id, payload as never)) as unknown as T;
        case "cases.detail":
          return (await updateCaseRecord(authToken, id, payload as never)) as unknown as T;
        case "eixos.detail":
          return (await updateEixoRecord(authToken, id, payload as never)) as unknown as T;
        case "percursos.detail":
          return (await updatePercursoRecord(authToken, id, payload as never)) as unknown as T;
        case "salas.detail":
          return (await updateSalaRecord(authToken, id, payload as never)) as unknown as T;
        case "trilhas.detail":
          return (await updateTrilhaRecord(authToken, id, payload as never)) as unknown as T;
        case "pendencias.detail":
          return (await updatePendenciaRecord(authToken, id, payload as never)) as unknown as T;
        case "projects.detail":
          return (await updateProjectRecord(authToken, id, payload as never)) as unknown as T;
        case "tasks.detail":
          return (await updateTaskRecordRemote(authToken, id, payload as never)) as unknown as T;
        default:
          throw new Error(`update() nao implementado para ${model}`);
      }
    },
    async delete(model: string, id: string) {
      const authToken = await assertToken();
      switch (model) {
        case "admin.users":
          await deleteAdminUser(authToken, id);
          return;
        case "admin.roles":
          await deleteAdminRole(authToken, id);
          return;
        case "pantry.items":
          await deletePantryItem(authToken, id);
          return;
        case "pantry.donors":
          await deletePantryDonor(authToken, id);
          return;
        case "pantry.entries":
          await deletePantryEntry(authToken, id);
          return;
        case "pantry.exits":
          await deletePantryExit(authToken, id);
          return;
        case "deposit.items":
          await deleteDepositItem(authToken, id);
          return;
        case "deposit.donors":
          await deleteDepositDonor(authToken, id);
          return;
        case "deposit.entries":
          await deleteDepositEntry(authToken, id);
          return;
        case "deposit.exits":
          await deleteDepositExit(authToken, id);
          return;
        case "people.detail":
          await deletePersonRecord(authToken, id);
          return;
        case "programs.detail":
          await deleteProgramRecord(authToken, id);
          return;
        case "people-groups.detail":
          await deletePeopleGroupRecord(authToken, id);
          return;
        case "occurrences.detail":
          await deleteOccurrenceRecord(authToken, id);
          return;
        case "attendances.detail":
          await deleteAttendanceRecord(authToken, id);
          return;
        case "referrals.detail":
          await deleteReferralRecord(authToken, id);
          return;
        case "cases.detail":
          await deleteCaseRecord(authToken, id);
          return;
        case "eixos.detail":
          await deleteEixoRecord(authToken, id);
          return;
        case "percursos.detail":
          await deletePercursoRecord(authToken, id);
          return;
        case "salas.detail":
          await deleteSalaRecord(authToken, id);
          return;
        case "trilhas.detail":
          await deleteTrilhaRecord(authToken, id);
          return;
        case "pendencias.detail":
          await deletePendenciaRecord(authToken, id);
          return;
        case "projects.detail":
          await deleteProjectRecord(authToken, id);
          return;
        case "tasks.detail":
          await deleteTaskRecordRemote(authToken, id);
          return;
        default:
          throw new Error(`delete() nao implementado para ${model}`);
      }
    },
  };
}
