import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { departmentsApi, type Department } from "@entities/department";
import type { TicketCategory, TicketProblem } from "@entities/ticket";
import { dyn } from "@shared/i18n/dyn";
import { MAX_TITLE_LENGTH } from "./constants";
import type { TicketDraft } from "./useCreateTicket";

export type AgentStep =
  | "category"
  | "detail"
  | "where"
  | "urgency"
  | "evidence"
  | "notes"
  | "requester"
  | "done";

// Orden en que el agente pregunta. "done" no es un paso pendiente.
export const AGENT_STEPS: AgentStep[] = [
  "category",
  "detail",
  "where",
  "urgency",
  "evidence",
  "notes",
];

/**
 * El ADMIN puede levantar el ticket en nombre de otra persona (p. ej. lo
 * pidió por teléfono). Solo a él le preguntan; para los demás el flujo es el
 * de siempre.
 */
export const agentSteps = (canCaptureForOthers: boolean): AgentStep[] =>
  canCaptureForOthers ? [...AGENT_STEPS, "requester"] : AGENT_STEPS;

export interface AgentMessage {
  id: number;
  from: "agent" | "user";
  text: string;
}

interface Options {
  files: File[];
  onFieldChange: (field: keyof TicketDraft, value: string) => void;
  onAddFile: (file: File) => void;
  onRemoveFile: (index: number) => void;
  userName?: string;
  /** ADMIN: puede levantar el ticket en nombre de otra persona. */
  canCaptureForOthers?: boolean;
}

type Fields = Pick<
  TicketDraft,
  "title" | "description" | "categoryId" | "problemId" | "departmentId" | "priority" | "onBehalfOfId"
>;

// Estado antes de responder un paso; sirve para regresar.
interface Snapshot {
  step: AgentStep;
  messages: AgentMessage[];
  categoryName: string;
  problems: TicketProblem[];
  detail: string;
  departmentName: string;
  notes: string;
  fields: Fields;
  fileCount: number;
  /** El ADMIN ya dijo que el ticket es de otra persona. */
  forOthers: boolean;
}

const DEFAULT_FIELDS: Fields = {
  title: "",
  description: "",
  categoryId: "",
  problemId: "",
  departmentId: "",
  priority: "MEDIUM",
  onBehalfOfId: "",
};

const buildTitle = (categoryName: string, detail: string) =>
  [categoryName, detail].filter(Boolean).join(": ").slice(0, MAX_TITLE_LENGTH);

// Conversación guiada: el agente pregunta un dato a la vez con opciones que se
// tocan. Solo la nota final es texto libre. Los campos viven en el formulario de
// useCreateTicket; aquí está el avance del chat y el historial para regresar.
export const useTicketAgent = ({
  files,
  onFieldChange,
  onAddFile,
  onRemoveFile,
  userName,
  canCaptureForOthers = false,
}: Options) => {
  const { t } = useTranslation("tickets");
  const [step, setStep] = useState<AgentStep>("category");
  const [messages, setMessages] = useState<AgentMessage[]>([]);
  const [typing, setTyping] = useState(false);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [categoryName, setCategoryName] = useState("");
  // Fallas de la categoría elegida (si no tiene, se ofrecen los síntomas genéricos).
  const [problems, setProblems] = useState<TicketProblem[]>([]);
  const [detail, setDetail] = useState("");
  const [departmentName, setDepartmentName] = useState("");
  const [notes, setNotes] = useState("");
  const [dropfileKey, setDropfileKey] = useState(0);
  const [history, setHistory] = useState<Snapshot[]>([]);
  // El ADMIN ya dijo que el ticket es de otra persona: se busca quién.
  const [forOthers, setForOthers] = useState(false);
  const nextId = useRef(0);
  const timers = useRef<number[]>([]);
  const pending = useRef(0);
  const fields = useRef<Fields>(DEFAULT_FIELDS);
  const steps = agentSteps(canCaptureForOthers);

  const clearTimers = () => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
    pending.current = 0;
    setTyping(false);
  };

  // El agente "escribe" antes de contestar: se siente como plática, no como menú.
  const say = (text: string, delay: number) => {
    pending.current += 1;
    setTyping(true);
    timers.current.push(
      window.setTimeout(() => {
        pending.current -= 1;
        setMessages((m) => [...m, { id: nextId.current++, from: "agent", text }]);
        setTyping(pending.current > 0);
      }, delay),
    );
  };

  const sayUser = (text: string) =>
    setMessages((m) => [...m, { id: nextId.current++, from: "user", text }]);

  // Escribe un campo del ticket y lo recuerda para poder revertirlo.
  const setField = (field: keyof Fields, value: string) => {
    fields.current = { ...fields.current, [field]: value };
    onFieldChange(field, value);
  };

  // Guarda cómo estaba todo antes de responder el paso actual.
  const remember = () =>
    setHistory((h) => [
      ...h,
      {
        step,
        messages,
        categoryName,
        problems,
        detail,
        departmentName,
        notes,
        fields: fields.current,
        fileCount: files.length,
        forOthers,
      },
    ]);

  const greet = () => {
    say(
      userName ? t("new.agent.greetingNamed", { name: userName }) : t("new.agent.greeting"),
      300,
    );
    say(t("new.agent.askCategory"), 1200);
  };

  useEffect(() => {
    greet();
    departmentsApi.list().then(setDepartments).catch(() => setDepartments([]));
    return clearTimers;
    // Solo al montar: el saludo no debe repetirse en cada render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const composeDescription = (detailText: string, notesText: string) =>
    notesText ? `${detailText}\n\n${notesText}` : detailText;

  const pickCategory = (category: TicketCategory) => {
    remember();
    sayUser(category.name);
    setCategoryName(category.name);
    setField("categoryId", category.id);
    setField("problemId", "");
    setProblems(category.problems ?? []);
    setField("title", category.name);
    setStep("detail");
    say(t("new.agent.askDetail"), 600);
  };

  const pickSymptom = (label: string) => {
    remember();
    sayUser(label);
    setDetail(label);
    setField("title", buildTitle(categoryName, label));
    setField("description", composeDescription(label, notes));
    setStep("where");
    say(t("new.agent.askWhere"), 600);
  };

  // Falla del catálogo: el título se llena con su nombre.
  const pickProblem = (problem: TicketProblem) => {
    remember();
    sayUser(problem.name);
    setDetail(problem.name);
    setField("problemId", problem.id);
    setField("title", problem.name.slice(0, MAX_TITLE_LENGTH));
    setField("description", composeDescription(problem.name, notes));
    setStep("where");
    say(t("new.agent.askWhere"), 600);
  };

  const pickDepartment = (department: Department) => {
    remember();
    sayUser(department.name);
    setDepartmentName(department.name);
    setField("departmentId", department.id);
    setStep("urgency");
    say(t("new.agent.askUrgency"), 600);
  };

  const skipDepartment = () => {
    remember();
    sayUser(t("new.agent.skipped"));
    setDepartmentName("");
    setField("departmentId", "");
    setStep("urgency");
    say(t("new.agent.askUrgency"), 600);
  };

  const pickPriority = (priority: string) => {
    remember();
    sayUser(dyn(t)(`priorityLabels.${priority}`));
    setField("priority", priority);
    setStep("evidence");
    say(t("new.agent.askEvidence"), 600);
  };

  const attachFile = (file: File) => {
    onAddFile(file);
    sayUser(t("new.agent.attached", { name: file.name }));
    setDropfileKey((k) => k + 1);
  };

  const finishEvidence = () => {
    remember();
    sayUser(files.length > 0 ? t("new.agent.continue") : t("new.agent.noEvidence"));
    setStep("notes");
    say(t("new.agent.askNotes"), 600);
  };

  // Única respuesta de texto libre. Vacía significa "sin nota".
  const sendNotes = (text: string) => {
    remember();
    const value = text.trim();
    sayUser(value || t("new.agent.noNotes"));
    setNotes(value);
    setField("description", composeDescription(detail, value));
    // Al ADMIN se le pregunta de quién es el ticket antes de mandarlo.
    if (canCaptureForOthers) {
      setStep("requester");
      say(t("new.agent.askForWhom"), 600);
      return;
    }
    setStep("done");
    say(t("new.agent.done"), 600);
  };

  // El ticket es del usuario que lo está levantando.
  const keepAsMine = () => {
    remember();
    sayUser(t("new.agent.forMe"));
    setField("onBehalfOfId", "");
    setForOthers(false);
    setStep("done");
    say(t("new.agent.done"), 600);
  };

  // El ticket es de otra persona (p. ej. lo pidió por teléfono).
  const askWhoRequested = () => {
    remember();
    sayUser(t("new.agent.forOther"));
    setForOthers(true);
  };

  const pickRequester = (id: string, name: string) => {
    remember();
    sayUser(name);
    setField("onBehalfOfId", id);
    setStep("done");
    say(t("new.agent.done"), 600);
  };

  // Regresa al paso anterior: vuelve a mostrar su pregunta y revierte sus datos.
  const goBack = () => {
    const previous = history[history.length - 1];
    if (!previous) return;
    clearTimers();
    setHistory((h) => h.slice(0, -1));
    setMessages(previous.messages);
    setStep(previous.step);
    setCategoryName(previous.categoryName);
    setProblems(previous.problems);
    setDetail(previous.detail);
    setDepartmentName(previous.departmentName);
    setNotes(previous.notes);
    setForOthers(previous.forOthers);
    (Object.keys(previous.fields) as (keyof Fields)[]).forEach((field) =>
      setField(field, previous.fields[field]),
    );
    for (let i = files.length - 1; i >= previous.fileCount; i -= 1) onRemoveFile(i);
  };

  const restart = () => {
    clearTimers();
    setHistory([]);
    setMessages([]);
    setStep("category");
    setCategoryName("");
    setProblems([]);
    setDetail("");
    setDepartmentName("");
    setNotes("");
    setForOthers(false);
    (Object.keys(DEFAULT_FIELDS) as (keyof Fields)[]).forEach((field) =>
      setField(field, DEFAULT_FIELDS[field]),
    );
    for (let i = files.length - 1; i >= 0; i -= 1) onRemoveFile(i);
    greet();
  };

  return {
    step,
    messages,
    typing,
    departments,
    categoryName,
    problems,
    detail,
    departmentName,
    notes,
    dropfileKey,
    canGoBack: history.length > 0,
    /** Pasos del flujo (el último solo aparece para el ADMIN). */
    steps,
    forOthers,
    completed: step === "done" ? steps.length : steps.indexOf(step),
    pickCategory,
    pickSymptom,
    pickProblem,
    pickDepartment,
    skipDepartment,
    pickPriority,
    attachFile,
    finishEvidence,
    sendNotes,
    keepAsMine,
    askWhoRequested,
    pickRequester,
    goBack,
    restart,
  };
};
