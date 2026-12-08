import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  scheduleApi,
  toDayKey,
  ROSTER_STATE_TYPES,
  type RosterCell,
  type RosterEntry,
  type RosterStateType,
  type RosterWeek,
  type Schedule,
} from "@entities/schedule";
import { useDepartmentOptions } from "@entities/department";
import { useWeekStartDay } from "@entities/sys-config";
import { useCurrentDepartmentId, usePermission } from "@entities/user";

/** Valor del select para «Descanso»; "" = «Horario base» (quita el rol). */
export const REST_VALUE = "__REST__";

/** Valor de un estado del día sin turno (`__VACATION__`…; el descanso es `REST_VALUE`). */
export const stateValue = (type: RosterStateType): string => `__${type}__`;
/** Estado que representa un valor del select (null = turno o «horario base»). */
export const valueState = (value: string): RosterStateType | null =>
  ROSTER_STATE_TYPES.find((type) => stateValue(type) === value) ?? null;

/** Último departamento elegido (RH/ADMIN): nadie abre en «Todos». */
const DEPARTMENT_KEY = "roster.department";
const readSavedDepartment = (): string => {
  try {
    return localStorage.getItem(DEPARTMENT_KEY) ?? "";
  } catch {
    return "";
  }
};

const shiftDays = (date: Date, days: number) => {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
};

export const cellKey = (userId: string, date: string) => `${userId}|${date}`;

/** Valor del select que representa lo ya guardado en la celda. */
export const savedValue = (cell: RosterCell): string => {
  if (cell.dayType === "UNAVAILABLE") return "__UNAVAILABLE__";
  if (cell.source !== "ROSTER") return "";
  if (cell.dayType && cell.dayType !== "SHIFT") return stateValue(cell.dayType);
  return cell.restDay ? REST_VALUE : (cell.scheduleId ?? "");
};

const errorMessage = (e: unknown, fallback: string) => (e instanceof Error && e.message ? e.message : fallback);

/**
 * Estado del rol semanal: semana, departamento, datos del API, cambios locales
 * (solo las celdas modificadas) y acciones de guardar / copiar.
 */
export const useShiftRoster = () => {
  const { t } = useTranslation("schedules");
  const [weekDate, setWeekDate] = useState(() => new Date());
  /** `null` = aún sin decidir (se resuelve al cargar los departamentos); "" = «Todos». */
  const [departmentId, setDepartmentIdState] = useState<string | null>(null);
  const [week, setWeek] = useState<RosterWeek | null>(null);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  /** Cambios sin guardar: valor elegido por celda. */
  const [edits, setEditsState] = useState<Record<string, string>>({});
  /** Espejo síncrono de `edits` para pintar/arrastrar sin cierres obsoletos. */
  const editsRef = useRef<Record<string, string>>({});
  /** Pila de mapas previos para «Deshacer» (máx. 30). */
  const undoRef = useRef<Record<string, string>[]>([]);
  const [undoCount, setUndoCount] = useState(0);
  /** Notas del día sin guardar (`userId|fecha` → texto). */
  const [noteEdits, setNoteEditsState] = useState<Record<string, string>>({});
  const [search, setSearch] = useState("");
  /** Pincel: null = ninguno; "" = horario base; REST_VALUE; o scheduleId. */
  const [brush, setBrush] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const setEdits = useCallback((next: Record<string, string>) => {
    editsRef.current = next;
    setEditsState(next);
  }, []);
  const departmentList = useDepartmentOptions();
  const viewScope = usePermission("schedules.view");
  const manageScope = usePermission("schedules.manage");
  const ownDepartmentId = useCurrentDepartmentId();
  /** Con view AREA solo existe su departamento (y no hay «Todos»). */
  const restrictedToArea = viewScope === "AREA";
  /** Con manage AREA (p. ej. MANAGER) abre en su departamento pero puede ver otras áreas. */
  const opensInOwnArea = restrictedToArea || manageScope === "AREA";
  const departments = useMemo(
    () => ({
      ...departmentList,
      data: restrictedToArea ? departmentList.data.filter((d) => d.id === ownDepartmentId) : departmentList.data,
    }),
    [departmentList, restrictedToArea, ownDepartmentId]
  );
  const weekStart = useWeekStartDay();

  const date = toDayKey(weekDate);

  // Departamento inicial: AREA abre en el suyo; RH/ADMIN en el último elegido o el primero de la lista.
  useEffect(() => {
    if (departmentId !== null) return;
    if (opensInOwnArea && ownDepartmentId) {
      setDepartmentIdState(ownDepartmentId);
      return;
    }
    if (restrictedToArea) {
      setDepartmentIdState("");
      return;
    }
    if (departmentList.loading) return;
    const saved = readSavedDepartment();
    const pick = departmentList.data.find((d) => d.id === saved) ?? departmentList.data[0];
    setDepartmentIdState(pick?.id ?? "");
  }, [departmentId, restrictedToArea, opensInOwnArea, ownDepartmentId, departmentList.loading, departmentList.data]);

  const setDepartmentId = useCallback((id: string) => {
    setDepartmentIdState(id);
    try {
      if (id) localStorage.setItem(DEPARTMENT_KEY, id);
    } catch {
      /* sin localStorage: no se recuerda */
    }
  }, []);

  const rangeValue = useMemo<[Date, Date]>(() => {
    const offset = (weekDate.getDay() - weekStart + 7) % 7;
    const start = new Date(weekDate);
    start.setDate(weekDate.getDate() - offset);
    start.setHours(0, 0, 0, 0);
    return [start, shiftDays(start, 6)];
  }, [weekDate, weekStart]);

  const reloadSchedules = useCallback(async () => {
    try {
      setSchedules(await scheduleApi.list());
    } catch {
      /* el rol sigue funcionando con la lista previa */
    }
  }, []);
  useEffect(() => {
    void reloadSchedules();
  }, [reloadSchedules]);

  useEffect(() => {
    if (departmentId === null) return; // esperando el departamento inicial
    let active = true;
    setLoading(true);
    setError(null);
    scheduleApi
      .rosterQuery({ weekDate: date, departmentId: departmentId || undefined })
      .then((res) => {
        if (!active) return;
        setWeek(res);
        setEdits({});
        setNoteEditsState({});
        undoRef.current = [];
        setUndoCount(0);
      })
      .catch((e: unknown) => active && setError(errorMessage(e, t("roster.loadError"))))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [date, departmentId, reloadKey, t, setEdits]);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  const dirtyCount = new Set([...Object.keys(edits), ...Object.keys(noteEdits)]).size;
  const closed = week?.closed ?? false;

  /** Personas visibles tras el filtro de búsqueda (nombre o número de empleado). */
  const visiblePeople = useMemo(() => {
    const people = week?.people ?? [];
    const q = search.trim().toLowerCase();
    if (!q) return people;
    return people.filter((p) => p.name.toLowerCase().includes(q) || (p.employeeNumber ?? "").toLowerCase().includes(q));
  }, [week, search]);

  /** Personas editables por quien consulta (el resto es solo lectura). */
  const editablePeople = useMemo(() => new Set((week?.people ?? []).filter((p) => p.editable).map((p) => p.userId)), [week]);

  /** Índice userId|fecha → celda, para pintar por coordenadas. */
  const cellIndex = useMemo(() => {
    const map = new Map<string, RosterCell>();
    for (const p of week?.people ?? []) for (const c of p.cells) map.set(cellKey(p.userId, c.date), c);
    return map;
  }, [week]);

  const pushUndo = () => {
    undoRef.current.push(editsRef.current);
    if (undoRef.current.length > 30) undoRef.current.shift();
    setUndoCount(undoRef.current.length);
  };

  /** Pinta celdas con un valor; `newOperation` apila un punto de deshacer. */
  const paintCells = (keys: string[], value: string, newOperation = true) => {
    const prev = editsRef.current;
    let next: Record<string, string> | null = null;
    for (const key of keys) {
      const cell = cellIndex.get(key);
      if (!cell || cell.dayType === "UNAVAILABLE" || !editablePeople.has(key.split("|")[0])) continue;
      const current = key in (next ?? prev) ? (next ?? prev)[key] : savedValue(cell);
      const target = value === savedValue(cell) ? null : value;
      if ((target ?? savedValue(cell)) === current) continue;
      if (!next) next = { ...prev };
      if (target === null) delete next[key];
      else next[key] = target;
    }
    if (!next) return;
    if (newOperation) pushUndo();
    setEdits(next);
  };

  /** Inicia un trazo de arrastre: un único punto de deshacer. */
  const beginStroke = () => pushUndo();
  /** Si el trazo no cambió nada, retira su punto de deshacer. */
  const endStroke = (startEdits: Record<string, string>) => {
    if (editsRef.current === startEdits && undoRef.current.length) {
      undoRef.current.pop();
      setUndoCount(undoRef.current.length);
    }
  };
  const currentEdits = () => editsRef.current;

  const undo = () => {
    const prev = undoRef.current.pop();
    if (!prev) return;
    setUndoCount(undoRef.current.length);
    setEdits(prev);
  };

  const discard = () => {
    undoRef.current = [];
    setUndoCount(0);
    setEdits({});
    setNoteEditsState({});
  };

  /** Nota del día de una celda: vacía = sin nota. Solo aplica si la celda queda con entrada de rol. */
  const setNote = (key: string, text: string) => {
    const cell = cellIndex.get(key);
    const saved = cell?.note ?? "";
    setNoteEditsState((prev) => {
      const next = { ...prev };
      if (text === saved) delete next[key];
      else next[key] = text;
      return next;
    });
  };

  const save = async () => {
    const keys = [...new Set([...Object.keys(edits), ...Object.keys(noteEdits)])];
    const entries: RosterEntry[] = [];
    for (const key of keys) {
      const [userId, cellDate] = key.split("|");
      const cell = cellIndex.get(key);
      const value = key in edits ? edits[key] : cell ? savedValue(cell) : "";
      const note = key in noteEdits ? { note: noteEdits[key] } : {};
      if (value === "") {
        // Sin entrada de rol no hay dónde guardar una nota: solo se limpia lo editado.
        if (key in edits) entries.push({ userId, date: cellDate, clear: true });
        continue;
      }
      const state = valueState(value);
      if (state) entries.push({ userId, date: cellDate, dayType: state, ...note });
      else entries.push({ userId, date: cellDate, scheduleId: value, ...note });
    }
    if (!entries.length) {
      setNoteEditsState({});
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await scheduleApi.rosterSave(entries);
      setNotice(t("roster.saved", { count: res.saved + res.cleared }));
      reload();
    } catch (e) {
      setError(errorMessage(e, t("roster.saveError")));
    } finally {
      setSaving(false);
    }
  };

  /** INCIDENCIAS de la semana de una persona (se guardan al momento; texto vacío la borra). */
  const saveWeekNote = async (userId: string, text: string): Promise<boolean> => {
    setSaving(true);
    setError(null);
    try {
      await scheduleApi.rosterSaveWeekNotes([{ userId, weekDate: date, text }]);
      setNotice(t("roster.saved", { count: 1 }));
      reload();
      return true;
    } catch (e) {
      setError(errorMessage(e, t("roster.weekNoteEdit.error")));
      return false;
    } finally {
      setSaving(false);
    }
  };

  /** Asigna en bloque (personas × días) SIN guardar: queda en los cambios pendientes como un solo paso de deshacer. */
  const stageBulk = (userIds: string[], days: string[], value: string) => {
    const keys: string[] = [];
    for (const userId of userIds) for (const day of days) keys.push(cellKey(userId, day));
    paintCells(keys, value);
  };

  const copyPreviousWeek = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await scheduleApi.rosterCopyWeek({
        fromWeekDate: toDayKey(shiftDays(weekDate, -7)),
        toWeekDate: date,
        // Con filtro de departamento solo se copia a las personas que se ven.
        userIds: (departmentId || search.trim()) && week ? visiblePeople.map((p) => p.userId) : undefined,
      });
      setNotice(t("roster.copied", { count: res.copied }));
      reload();
    } catch (e) {
      setError(errorMessage(e, t("roster.copyError")));
    } finally {
      setSaving(false);
    }
  };

  const hasRosterCells = useMemo(
    () => !!week?.people.some((p) => p.cells.some((c) => c.source === "ROSTER")),
    [week],
  );

  return {
    weekDate,
    setWeekDate,
    previousWeek: () => setWeekDate((d) => shiftDays(d, -7)),
    nextWeek: () => setWeekDate((d) => shiftDays(d, 7)),
    rangeValue,
    departmentId: departmentId ?? "",
    setDepartmentId,
    departments,
    /** Con alcance AREA no existe «Todos». */
    restrictedToArea,
    week,
    schedules,
    reloadSchedules,
    loading,
    error,
    setError,
    notice,
    setNotice,
    saving,
    closed,
    dirtyCount,
    hasRosterCells,
    edits,
    noteEdits,
    setNote,
    saveWeekNote,
    cellIndex,
    reload,
    search,
    setSearch,
    visiblePeople,
    brush,
    setBrush,
    paintCells,
    beginStroke,
    endStroke,
    currentEdits,
    undo,
    undoCount,
    discard,
    save,
    stageBulk,
    copyPreviousWeek,
  };
};

export type UseShiftRoster = ReturnType<typeof useShiftRoster>;
