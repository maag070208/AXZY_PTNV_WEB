import { useEffect, useMemo, useState } from "react";
import { ITAlert, ITInputNumber, ITToast } from "@axzydev/axzy_ui_system";
import { FaCheck, FaCog, FaLock, FaRegSave, FaUsers, FaWallet } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import {
  muelleApi,
  type MuelleAdminPerson,
  type MuelleDepartment,
  type MuelleMe,
} from "@entities/muelle";
import { AppPage } from "@shared/ui/app-page";
import { ProfileAvatar } from "@shared/ui/profile-avatar";
import { dyn } from "@shared/i18n/dyn";
import { MUELLE_PAGE_CLASS, MuelleSearchBox, errorMessage, money } from "./shared";

type Flag = "isHead" | "isManager" | "isPurchasing" | "isDirection" | "isAdmin" | "isFeedbackReviewer";
type Tab = "people" | "areas";

/** Roles de Muelle en el orden de la ruta de firmas, cada uno con su color. */
const ROLES: { flag: Flag; key: string; on: string; dot: string }[] = [
  { flag: "isHead", key: "head", on: "bg-[#1f5a73]! text-white! border-[#1f5a73]!", dot: "bg-[#1f5a73]" },
  { flag: "isManager", key: "manager", on: "bg-[#3b5bdb]! text-white! border-[#3b5bdb]!", dot: "bg-[#3b5bdb]" },
  { flag: "isPurchasing", key: "purchasing", on: "bg-[#c77d16]! text-white! border-[#c77d16]!", dot: "bg-[#c77d16]" },
  { flag: "isDirection", key: "direction", on: "bg-[#7048a8]! text-white! border-[#7048a8]!", dot: "bg-[#7048a8]" },
  { flag: "isFeedbackReviewer", key: "feedback", on: "bg-[#0f766e]! text-white! border-[#0f766e]!", dot: "bg-[#0f766e]" },
  { flag: "isAdmin", key: "admin", on: "bg-[#152b4a]! text-white! border-[#152b4a]!", dot: "bg-[#152b4a]" },
];

const ROW_GRID = "grid grid-cols-[minmax(220px,1.6fr)_minmax(120px,1fr)_repeat(6,92px)] items-center gap-2";

const hasAnyRole = (person: MuelleAdminPerson) => ROLES.some((role) => person[role.flag]);

export default function AdminPage() {
  const { t, i18n } = useTranslation(["muelle", "common"]);
  const tr = dyn(t);
  const [me, setMe] = useState<MuelleMe | null>(null);
  const [people, setPeople] = useState<MuelleAdminPerson[]>([]);
  const [departments, setDepartments] = useState<MuelleDepartment[]>([]);
  const [drafts, setDrafts] = useState<Record<string, { costCenter: string; budget: string }>>({});
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>("people");
  const [query, setQuery] = useState("");
  const [area, setArea] = useState("");
  const [roleFilter, setRoleFilter] = useState<Flag | "any" | null>(null);
  const [showInactive, setShowInactive] = useState(false);
  // Celdas guardándose ahora ("persona:bandera"): evita doble clic mientras responde la API.
  const [busy, setBusy] = useState<Set<string>>(new Set());

  const toDraft = (department: MuelleDepartment) => ({
    costCenter: department.costCenter ?? "",
    budget: department.budget === null ? "" : String(department.budget),
  });

  useEffect(() => {
    Promise.all([muelleApi.me(), muelleApi.adminPeople(), muelleApi.adminDepartments()])
      .then(([person, list, areas]) => {
        setMe(person);
        setPeople(list);
        setDepartments(areas);
        setDrafts(Object.fromEntries(areas.map((department) => [department.id, toDraft(department)])));
      })
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  const counts = useMemo(
    () =>
      Object.fromEntries(
        ROLES.map((role) => [role.flag, people.filter((person) => person.active && person[role.flag]).length])
      ) as Record<Flag, number>,
    [people]
  );

  const areaNames = useMemo(
    () =>
      [...new Set(people.map((person) => person.departmentName).filter((name): name is string => Boolean(name)))].sort(
        (a, b) => a.localeCompare(b)
      ),
    [people]
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return people.filter((person) => {
      if (!showInactive && !person.active) return false;
      if (area && person.departmentName !== area) return false;
      if (roleFilter === "any" && !hasAnyRole(person)) return false;
      if (roleFilter && roleFilter !== "any" && !person[roleFilter]) return false;
      if (!q) return true;
      return [person.name, person.username, person.departmentName ?? ""].some((value) =>
        value.toLowerCase().includes(q)
      );
    });
  }, [people, query, area, roleFilter, showInactive]);

  // Cambio inmediato en pantalla; si la API falla, se regresa como estaba.
  const toggle = async (person: MuelleAdminPerson, flag: Flag) => {
    const cell = `${person.id}:${flag}`;
    if (busy.has(cell)) return;
    const value = !person[flag];
    setBusy((current) => new Set(current).add(cell));
    setPeople((current) => current.map((row) => (row.id === person.id ? { ...row, [flag]: value } : row)));
    try {
      const updated = await muelleApi.updatePersonRoles(person.id, { [flag]: value });
      setPeople((current) => current.map((row) => (row.id === updated.id ? updated : row)));
      setToast(t("admin.savedFor", { name: person.name }));
    } catch (err) {
      setPeople((current) => current.map((row) => (row.id === person.id ? person : row)));
      setError(errorMessage(err));
    } finally {
      setBusy((current) => {
        const next = new Set(current);
        next.delete(cell);
        return next;
      });
    }
  };

  const saveDepartment = async (department: MuelleDepartment) => {
    const draft = drafts[department.id];
    if (!draft) return;
    try {
      const saved = await muelleApi.updateDepartmentBudget(department.id, {
        costCenter: draft.costCenter.trim() || null,
        budget: draft.budget.trim() === "" ? null : Number(draft.budget),
      });
      setDepartments((current) => current.map((row) => (row.id === saved.id ? saved : row)));
      setDrafts((current) => ({ ...current, [saved.id]: toDraft(saved) }));
      setToast(t("admin.saved"));
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  if (me && !me.roles.isAdmin) {
    return (
      <AppPage noPadding className={MUELLE_PAGE_CLASS} title={t("admin.title")} icon={<FaCog size={20} />}>
        <ITAlert variant="error">{t("admin.onlyAdmin")}</ITAlert>
      </AppPage>
    );
  }

  const peopleByArea = (departmentId: string) =>
    people.filter((person) => person.active && person.departmentId === departmentId);

  return (
    <AppPage
      noPadding
      className={MUELLE_PAGE_CLASS}
      title={t("admin.title")}
      description={t("admin.description")}
      icon={<FaCog size={20} />}
    >
      <div className="flex flex-col gap-4">
        {error && (
          <ITAlert variant="error" dismissible onDismiss={() => setError(null)}>
            {error}
          </ITAlert>
        )}

        {/* Resumen: cuántas personas tienen cada rol; un clic filtra la tabla. */}
        <div className="flex flex-wrap gap-3">
          {ROLES.map((role) => {
            const active = tab === "people" && roleFilter === role.flag;
            return (
              <button
                key={role.flag}
                type="button"
                onClick={() => {
                  setTab("people");
                  setRoleFilter(active ? null : role.flag);
                }}
                aria-pressed={active}
                className={`flex min-w-[150px] flex-1 cursor-pointer items-center gap-3 rounded-2xl border px-4 py-3 text-left transition ${
                  active ? "border-[#152b4a]! bg-white! ring-2 ring-[#152b4a]/15" : "border-slate-200! bg-white! hover:border-slate-300!"
                }`}
              >
                <span className={`h-9 w-1.5 shrink-0 rounded-full ${role.dot}`} aria-hidden />
                <span>
                  <span className="block text-[22px] font-bold leading-none text-slate-900">{counts[role.flag] ?? 0}</span>
                  <span className="mt-1 block text-[12px] font-semibold text-slate-500">{tr(`admin.plural.${role.key}`)}</span>
                </span>
              </button>
            );
          })}
        </div>

        <div className="rounded-2xl border border-slate-200! bg-white">
          {/* Pestañas */}
          <div className="flex flex-wrap items-center gap-1 border-b border-slate-100! px-4 pt-3" role="tablist">
            {(
              [
                { id: "people", icon: <FaUsers size={12} />, label: t("admin.people") },
                { id: "areas", icon: <FaWallet size={12} />, label: t("admin.departments") },
              ] as const
            ).map((option) => (
              <button
                key={option.id}
                type="button"
                role="tab"
                aria-selected={tab === option.id}
                onClick={() => setTab(option.id)}
                className={`-mb-px flex cursor-pointer items-center gap-2 border-b-2 bg-transparent! px-3 pb-3 pt-1 text-[13px] font-semibold ${
                  tab === option.id ? "border-[#152b4a]! text-[#152b4a]!" : "border-transparent! text-slate-500! hover:text-slate-800!"
                }`}
              >
                {option.icon} {option.label}
              </button>
            ))}
          </div>

          {tab === "people" && (
            <>
              <div className="flex flex-col gap-3 px-4 py-4">
                <p className="text-[12px] leading-relaxed text-slate-500">{t("admin.peopleHint")}</p>
                <div className="flex flex-wrap items-center gap-2">
                  <MuelleSearchBox
                    name="muelleAdminPersonSearch"
                    value={query}
                    placeholder={t("admin.searchPerson")}
                    onChange={setQuery}
                  />
                  <select
                    value={area}
                    onChange={(event) => setArea(event.target.value)}
                    aria-label={t("admin.columns.department")}
                    className="rounded-xl border border-slate-200! bg-white! px-3 py-2.5 text-[13px] text-slate-700"
                  >
                    <option value="">{t("admin.allAreas")}</option>
                    {areaNames.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    aria-pressed={roleFilter === "any"}
                    onClick={() => setRoleFilter(roleFilter === "any" ? null : "any")}
                    className={`cursor-pointer rounded-full border px-3.5 py-2 text-[12px] font-semibold ${
                      roleFilter === "any" ? "border-[#152b4a]! bg-[#152b4a]! text-white!" : "border-slate-200! bg-white! text-slate-700!"
                    }`}
                  >
                    {t("admin.onlyWithRole")}
                  </button>
                  <label className="flex cursor-pointer items-center gap-2 px-2 text-[12px] font-semibold text-slate-600">
                    <input type="checkbox" checked={showInactive} onChange={(event) => setShowInactive(event.target.checked)} />
                    {t("admin.showInactive")}
                  </label>
                  <span className="ml-auto text-[12px] text-slate-500">
                    {t("admin.showing", { count: visible.length, total: people.length })}
                  </span>
                </div>
              </div>

              <div className="overflow-x-auto">
                <div className="min-w-[860px]">
                  <div className={`${ROW_GRID} border-y border-slate-100! bg-slate-50 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500`}>
                    <span>{t("admin.columns.person")}</span>
                    <span>{t("admin.columns.department")}</span>
                    {ROLES.map((role) => (
                      <span key={role.flag} className="text-center">
                        {tr(`admin.columns.${role.key}`)}
                      </span>
                    ))}
                  </div>
                  {loading && <p className="px-4 py-6 text-[13px] text-slate-400">{t("common:actions.loading")}</p>}
                  {!loading && visible.length === 0 && (
                    <p className="px-4 py-6 text-[13px] text-slate-400">{t("admin.noPeople")}</p>
                  )}
                  {visible.map((person) => (
                    <div
                      key={person.id}
                      className={`${ROW_GRID} border-b border-slate-100! px-4 py-2 last:border-b-0 hover:bg-slate-50 ${
                        person.active ? "" : "opacity-60"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <ProfileAvatar name={person.name} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate text-[13px] font-semibold text-slate-800">{person.name}</p>
                          <p className="truncate text-[11px] text-slate-500">
                            {person.username}
                            {person.active ? "" : ` · ${t("admin.inactive")}`}
                          </p>
                        </div>
                      </div>
                      <span className="truncate text-[12px] text-slate-600">{person.departmentName ?? "—"}</span>
                      {ROLES.map((role) => {
                        const on = person[role.flag];
                        const locked = role.flag === "isAdmin" && person.isSystemAdmin;
                        const saving = busy.has(`${person.id}:${role.flag}`);
                        const label = `${tr(`admin.columns.${role.key}`)} · ${person.name}`;
                        return (
                          <div key={role.flag} className="flex justify-center">
                            <button
                              type="button"
                              role="switch"
                              aria-checked={on}
                              aria-label={label}
                              title={locked ? t("admin.systemAdmin") : label}
                              disabled={locked || saving}
                              onClick={() => void toggle(person, role.flag)}
                              className={`flex h-8 w-8 items-center justify-center rounded-lg! border transition ${
                                on ? role.on : "border-slate-200! bg-white! text-transparent! hover:border-slate-400!"
                              } ${locked ? "cursor-not-allowed opacity-80" : "cursor-pointer"} ${saving ? "animate-pulse" : ""}`}
                            >
                              {locked ? <FaLock size={10} /> : <FaCheck size={11} />}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {tab === "areas" && (
            <div className="overflow-x-auto">
              <div className="min-w-[860px]">
                <div className="grid grid-cols-[minmax(160px,1fr)_minmax(180px,1.4fr)_180px_200px_110px] items-center gap-3 border-b border-slate-100! bg-slate-50 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <span>{t("admin.columns.department")}</span>
                  <span>{t("admin.headsOfArea")}</span>
                  <span>{t("admin.costCenter")}</span>
                  <span>{t("admin.budget")}</span>
                  <span />
                </div>
                {departments.map((department) => {
                  const draft = drafts[department.id] ?? toDraft(department);
                  const saved = toDraft(department);
                  const budgetOf = (value: string) => (value.trim() === "" ? null : Number(value));
                  const dirty =
                    draft.costCenter.trim() !== saved.costCenter || budgetOf(draft.budget) !== budgetOf(saved.budget);
                  const members = peopleByArea(department.id);
                  const heads = members.filter((person) => person.isHead || person.isManager);
                  return (
                    <div
                      key={department.id}
                      className="grid grid-cols-[minmax(160px,1fr)_minmax(180px,1.4fr)_180px_200px_110px] items-center gap-3 border-b border-slate-100! px-4 py-3 last:border-b-0"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-bold text-slate-800">{department.name}</p>
                        <p className="text-[11px] text-slate-500">
                          {t("admin.membersCount", { count: members.length })}
                          {department.budget !== null ? ` · ${money(department.budget, i18n.language)}` : ""}
                        </p>
                      </div>
                      <p className={`truncate text-[12px] ${heads.length ? "text-slate-700" : "font-semibold text-amber-700"}`}>
                        {heads.length ? heads.map((person) => person.name).join(", ") : t("admin.noHead")}
                      </p>
                      <input
                        value={draft.costCenter}
                        aria-label={`${t("admin.costCenter")} · ${department.name}`}
                        placeholder="CC-000"
                        onChange={(event) =>
                          setDrafts((current) => ({ ...current, [department.id]: { ...draft, costCenter: event.target.value } }))
                        }
                        className="w-full rounded-xl border border-slate-200! bg-white! px-3 py-2 text-[13px] text-slate-800 outline-none focus:border-[#1f5a73]!"
                      />
                      <ITInputNumber
                        name={`budget-${department.id}`}
                        decimals={2}
                        prefix="$"
                        min={0}
                        value={draft.budget === "" ? null : Number(draft.budget)}
                        onChange={(value) =>
                          setDrafts((current) => ({
                            ...current,
                            [department.id]: { ...draft, budget: value === null || value === undefined ? "" : String(value) },
                          }))
                        }
                      />
                      <button
                        type="button"
                        disabled={!dirty}
                        onClick={() => void saveDepartment(department)}
                        className={`flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-[12px] font-bold ${
                          dirty
                            ? "cursor-pointer bg-[#152b4a]! text-white! hover:opacity-90"
                            : "cursor-default border border-slate-200! bg-white! text-slate-400!"
                        }`}
                      >
                        <FaRegSave size={11} /> {t("common:actions.save")}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {toast && <ITToast message={toast} type="success" onClose={() => setToast(null)} />}
    </AppPage>
  );
}
