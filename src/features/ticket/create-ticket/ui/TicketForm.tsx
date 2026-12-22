import { useEffect, useId, useState } from "react";
import { ITAlert, ITButton, ITCheckbox, ITSearchSelect, ITText } from "@axzydev/axzy_ui_system";
import { LuCamera, LuX } from "react-icons/lu";
import { useDispatch, useSelector } from "react-redux";
import { useTranslation } from "react-i18next";
import type { AppDispatch, RootState } from "@app/store";
import { createTicketThunk, ticketsApi, type Ticket, type TicketCategory } from "@entities/ticket";
import { personLabel, usersApi, type User } from "@entities/user";
import { emitAppEvent } from "@shared/lib/appEvents";
import { buildTicketTitle, groupMeta, isOtherProblem, sortByGroup } from "../model/ticketGroups";

interface Props {
  /** Abre el ticket que se acaba de levantar. */
  onView: (ticketId: string) => void;
}

const FIELD_CLASS =
  "w-full rounded-xl border border-slate-300! bg-white! px-4 py-3 text-[16px] text-slate-900! outline-none placeholder:text-slate-400 focus:border-[color:var(--color-primary)]!";
const CHOICE_ON = "border-[color:var(--color-primary)]! bg-[color-mix(in_srgb,var(--color-primary)_10%,white)]! ring-1 ring-[color:var(--color-primary)]";
const CHOICE_OFF = "border-slate-200! bg-white! hover:border-slate-400!";

/**
 * Alta de ticket en una sola pantalla: qué falla, qué le pasa y dónde. La usan
 * la página `/tickets/new` y el panel de Langostín.
 */
export default function TicketForm({ onView }: Props) {
  const { t } = useTranslation(["tickets", "common"]);
  const dispatch = useDispatch<AppDispatch>();
  const ids = useId();
  const user = useSelector((s: RootState) => s.auth.user);
  const isAdmin = user?.role === "ADMIN" || (user?.roles ?? []).includes("ADMIN");

  const [categories, setCategories] = useState<TicketCategory[] | null>(null);
  const [people, setPeople] = useState<User[]>([]);
  const [categoryId, setCategoryId] = useState("");
  const [problemId, setProblemId] = useState("");
  const [other, setOther] = useState("");
  const [place, setPlace] = useState("");
  const [urgent, setUrgent] = useState(false);
  const [notes, setNotes] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [requesterId, setRequesterId] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ ticket: Ticket; failedFiles: string[] } | null>(null);

  useEffect(() => {
    ticketsApi
      .categories()
      .then((rows) => setCategories(sortByGroup(rows)))
      .catch(() => {
        setCategories([]);
        setError(t("new.loadError"));
      });
  }, [t]);

  // Solo Sistemas captura tickets de otra persona (p. ej. los pidió por teléfono).
  useEffect(() => {
    if (!isAdmin) return;
    usersApi
      .employees()
      .then((rows) => setPeople(rows.filter((person) => person.id !== user?.id)))
      .catch(() => setPeople([]));
  }, [isAdmin, user?.id]);

  const category = categories?.find((row) => row.id === categoryId) ?? null;
  const problems = category?.problems ?? [];
  const problem = problems.find((row) => row.id === problemId) ?? null;
  // Una categoría sin fallas en el catálogo también se describe a mano.
  const needsText = category !== null && (problems.length === 0 || (problem !== null && isOtherProblem(problem.name)));
  const problemText = needsText ? other.trim() : (problem?.name ?? "");
  const missing = !category
    ? t("new.missing.category")
    : problemText.length < 3
      ? needsText
        ? t("new.missing.other")
        : t("new.missing.problem")
      : !place.trim()
        ? t("new.missing.place")
        : null;

  const submit = async () => {
    if (saving) return;
    if (!category || missing) {
      setError(missing);
      return;
    }
    setSaving(true);
    setError(null);
    const action = await dispatch(
      createTicketThunk({
        title: buildTicketTitle(category.name, problemText, place),
        description: [
          `${category.name}: ${problemText}`,
          t("new.placeLine", { place: place.trim() }),
          ...(notes.trim() ? ["", notes.trim()] : []),
        ].join("\n"),
        priority: urgent ? "URGENT" : "MEDIUM",
        categoryId: category.id,
        problemId: problem?.id,
        onBehalfOfId: requesterId || undefined,
      })
    );
    if (!createTicketThunk.fulfilled.match(action)) {
      setSaving(false);
      setError(t("new.createError"));
      return;
    }
    // El ticket ya existe: si una foto falla se avisa, pero no se reenvía.
    const failed: string[] = [];
    for (const file of files) {
      await ticketsApi.uploadAttachment(action.payload.id, file, "PHOTO").catch(() => failed.push(file.name));
    }
    emitAppEvent("ticket:created", {});
    setCreated({ ticket: action.payload, failedFiles: failed });
  };

  if (created) {
    return (
      <div className="flex flex-col items-start gap-4" role="status">
        <span className="text-[20px] font-bold text-slate-900">{t("new.created")}</span>
        <span className="text-[16px] text-slate-700">{created.ticket.title}</span>
        {created.failedFiles.length > 0 && (
          <ITAlert variant="warning">{t("new.filesFailed", { names: created.failedFiles.join(", ") })}</ITAlert>
        )}
        <ITButton variant="filled" color="primary" className="min-h-11" label={t("new.view")} onClick={() => onView(created.ticket.id)} />
      </div>
    );
  }

  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <fieldset className="min-w-0">
        <legend className="text-[18px] font-bold text-slate-900">{t("new.whatFails")}</legend>
        <ITText className="mb-3 block text-[14px] text-slate-600">{t("new.accountHint")}</ITText>
        {categories === null && <ITText className="text-[14px] text-slate-500">{t("common:actions.loading")}</ITText>}
        <div className="grid gap-2 sm:grid-cols-2">
          {categories?.map((row) => {
            const meta = groupMeta(row.name);
            return (
              <button
                key={row.id}
                type="button"
                aria-pressed={row.id === categoryId}
                onClick={() => {
                  setCategoryId(row.id);
                  setProblemId("");
                  setError(null);
                }}
                className={`flex min-h-16 cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-left transition ${row.id === categoryId ? CHOICE_ON : CHOICE_OFF}`}
              >
                <span aria-hidden className="text-[22px] leading-none">{meta?.emoji ?? "🏷️"}</span>
                <span className="min-w-0">
                  <span className="block text-[16px] font-bold text-slate-900">{row.name}</span>
                  {meta && <span className="block text-[14px] text-slate-600">{t(meta.hintKey)}</span>}
                </span>
              </button>
            );
          })}
        </div>
      </fieldset>

      {category && (
        <fieldset className="min-w-0">
          <legend className="mb-3 text-[18px] font-bold text-slate-900">{t("new.whatHappens")}</legend>
          <div className="flex flex-wrap gap-2">
            {problems.map((row) => (
              <button
                key={row.id}
                type="button"
                aria-pressed={row.id === problemId}
                onClick={() => {
                  setProblemId(row.id);
                  setError(null);
                }}
                className={`min-h-11 cursor-pointer rounded-full border px-4 py-2 text-[15px] font-semibold text-slate-800! transition ${row.id === problemId ? CHOICE_ON : CHOICE_OFF}`}
              >
                {row.name}
              </button>
            ))}
          </div>
          {needsText && (
            <label className="mt-3 block">
              <span className="mb-1 block text-[15px] font-semibold text-slate-800">{t("new.describeOther")}</span>
              <input
                className={FIELD_CLASS}
                value={other}
                maxLength={90}
                placeholder={t("new.describeOtherPlaceholder")}
                onChange={(event) => setOther(event.target.value)}
              />
            </label>
          )}
        </fieldset>
      )}

      <label className="block">
        <span className="mb-2 block text-[18px] font-bold text-slate-900">{t("new.where")}</span>
        <input
          className={FIELD_CLASS}
          value={place}
          maxLength={50}
          placeholder={t("new.wherePlaceholder")}
          onChange={(event) => setPlace(event.target.value)}
        />
      </label>

      <div className="flex min-h-11 items-center">
        <ITCheckbox name="ticketUrgent" label={t("new.urgent")} checked={urgent} onChange={(value) => setUrgent(value)} />
      </div>

      <label className="block">
        <span className="mb-1 block text-[15px] font-semibold text-slate-800">{t("new.more")}</span>
        <textarea className={FIELD_CLASS} rows={3} value={notes} maxLength={1000} onChange={(event) => setNotes(event.target.value)} />
      </label>

      <div>
        <span className="mb-1 block text-[15px] font-semibold text-slate-800">{t("new.photo")}</span>
        <label
          htmlFor={`${ids}-files`}
          className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-slate-300! bg-white! px-4 py-2 text-[15px] font-semibold text-slate-800! focus-within:ring-2 focus-within:ring-[color:var(--color-primary)] hover:bg-slate-50!"
        >
          <LuCamera size={18} aria-hidden /> {t("new.addPhoto")}
          <input
            id={`${ids}-files`}
            type="file"
            multiple
            accept="image/png,image/jpeg,application/pdf"
            className="sr-only"
            onChange={(event) => {
              const picked = [...(event.target.files ?? [])];
              setFiles((current) => [...current, ...picked]);
              event.target.value = "";
            }}
          />
        </label>
        {files.map((file, index) => (
          <div key={`${file.name}-${index}`} className="mt-2 flex items-center gap-2">
            <span className="min-w-0 flex-1 truncate text-[14px] text-slate-700">{file.name}</span>
            <button
              type="button"
              aria-label={`${t("new.removeFile")}: ${file.name}`}
              onClick={() => setFiles((current) => current.filter((_, position) => position !== index))}
              className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-transparent! text-slate-600! hover:bg-slate-100!"
            >
              <LuX size={18} />
            </button>
          </div>
        ))}
      </div>

      {isAdmin && (
        <ITSearchSelect
          name="ticketRequester"
          label={t("new.onBehalf")}
          placeholder={t("new.onBehalfPlaceholder")}
          options={people.map((person) => ({ value: person.id, label: personLabel(person) }))}
          value={requesterId}
          onChange={(id) => setRequesterId(String(id ?? ""))}
        />
      )}

      {error && <ITAlert variant="error">{error}</ITAlert>}

      <ITButton
        type="submit"
        variant="filled"
        color="primary"
        className="min-h-12 w-full"
        disabled={saving}
        label={saving ? t("new.sending") : t("new.send")}
      />
    </form>
  );
}
