/**
 * Máquina de estados da contratação.
 *
 * A fonte da verdade é a função SQL `public.advance_job` (o banco recusa
 * qualquer transição inválida). Este módulo espelha as mesmas regras para a
 * interface decidir quais botões mostrar. Se mudar aqui, mude lá também.
 */

export const JOB_STATUSES = [
  "accepted",
  "scheduled",
  "in_progress",
  "provider_done",
  "completed",
  "disputed",
  "cancelled",
] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];

export type JobAction = "schedule" | "start" | "mark_done" | "confirm_done" | "dispute" | "cancel";
export type Party = "client" | "provider";

interface Transition {
  from: readonly JobStatus[];
  to: JobStatus;
  by: readonly Party[];
}

const TRANSITIONS: Record<JobAction, Transition> = {
  schedule: { from: ["accepted"], to: "scheduled", by: ["provider"] },
  start: { from: ["accepted", "scheduled"], to: "in_progress", by: ["provider"] },
  mark_done: { from: ["in_progress"], to: "provider_done", by: ["provider"] },
  confirm_done: { from: ["provider_done"], to: "completed", by: ["client"] },
  dispute: { from: ["scheduled", "in_progress", "provider_done"], to: "disputed", by: ["client", "provider"] },
  cancel: { from: ["accepted", "scheduled"], to: "cancelled", by: ["client", "provider"] },
};

/** Próximo estado, ou null se a ação não for permitida. */
export function nextJobStatus(current: JobStatus, action: JobAction, party: Party): JobStatus | null {
  const t = TRANSITIONS[action];
  return t.from.includes(current) && t.by.includes(party) ? t.to : null;
}

/** Ações que a parte pode executar no estado atual (para montar os botões). */
export function availableJobActions(current: JobStatus, party: Party): JobAction[] {
  return (Object.keys(TRANSITIONS) as JobAction[]).filter((a) => nextJobStatus(current, a, party) !== null);
}

export const JOB_STATUS_LABEL: Record<JobStatus, string> = {
  accepted: "Profissional escolhido",
  scheduled: "Visita ou início agendado",
  in_progress: "Em andamento",
  provider_done: "Aguardando sua confirmação",
  completed: "Concluído",
  disputed: "Em análise",
  cancelled: "Cancelado",
};

export const JOB_ACTION_LABEL: Record<JobAction, string> = {
  schedule: "Agendar",
  start: "Iniciar serviço",
  mark_done: "Marcar como concluído",
  confirm_done: "Confirmar conclusão",
  dispute: "Relatar um problema",
  cancel: "Cancelar",
};
