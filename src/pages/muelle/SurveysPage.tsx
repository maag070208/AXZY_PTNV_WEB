import { useEffect, useState } from "react";
import { ITAlert, ITButton, ITFlex, ITInput, ITText } from "@axzydev/axzy_ui_system";
import { FaPoll, FaPlus, FaTrash } from "react-icons/fa";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { muelleApi, muelleV3Api, type MuelleArea, type MuelleMe, type MuelleSurveyCreateInput, type MuelleSurveyRow } from "@entities/muelle";
import { AppPage } from "@shared/ui/app-page";
import { PanelCard } from "@shared/ui/panel-card";
import { FIELD_INPUT, FIELD_LABEL, MUELLE_PAGE_CLASS, errorMessage, formatDate, localDay } from "./shared";

type DraftQuestion = { text: string; type: "scale" | "option" | "text"; options: string };

const EMPTY_DRAFT: DraftQuestion = { text: "", type: "scale", options: "" };

export default function SurveysPage() {
  const { t, i18n } = useTranslation(["muelle", "common"]);
  const [rows, setRows] = useState<MuelleSurveyRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [closesAt, setClosesAt] = useState("");
  const [anonymous, setAnonymous] = useState(true);
  const [questions, setQuestions] = useState<DraftQuestion[]>([{ ...EMPTY_DRAFT, text: "" }]);
  const [busy, setBusy] = useState(false);
  const [me, setMe] = useState<MuelleMe | null>(null);
  const [areas, setAreas] = useState<MuelleArea[]>([]);
  // "" = todo el hotel (solo Dirección y admin; los jefes preguntan a su área).
  const [audience, setAudience] = useState("");

  const canAskAnyone = Boolean(me && (me.roles.isAdmin || me.roles.isDirection));
  const canCreate = canAskAnyone || Boolean(me?.person.departmentId && (me.roles.isHead || me.roles.isManager));

  const load = () =>
    muelleV3Api
      .surveys()
      .then(setRows)
      .catch((err) => setError(errorMessage(err)));

  useEffect(() => {
    void load();
    muelleApi
      .me()
      .then((person) => {
        setMe(person);
        if (person.roles.isAdmin || person.roles.isDirection) return muelleV3Api.areas().then(setAreas);
        setAudience(person.person.departmentId ?? "");
        return undefined;
      })
      .catch((err) => setError(errorMessage(err)));
  }, []);

  const updateQuestion = (index: number, patch: Partial<DraftQuestion>) =>
    setQuestions((prev) => prev.map((q, i) => (i === index ? { ...q, ...patch } : q)));

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const input: MuelleSurveyCreateInput = {
        title: title.trim(),
        description: description.trim() || null,
        departmentId: audience || null,
        anonymous,
        closesAt,
        questions: questions
          .filter((q) => q.text.trim())
          .map((q) => ({
            text: q.text.trim(),
            type: q.type,
            ...(q.type === "option"
              ? { options: q.options.split(",").map((o) => o.trim()).filter(Boolean) }
              : {}),
          })),
      };
      await muelleV3Api.createSurvey(input);
      setCreating(false);
      setTitle("");
      setDescription("");
      setClosesAt("");
      setQuestions([{ ...EMPTY_DRAFT }]);
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppPage
      noPadding
      className={MUELLE_PAGE_CLASS}
      title={t("v3.surveys.title")}
      description={t("v3.surveys.description")}
      icon={<FaPoll size={20} />}
    >
      <ITFlex direction="column" gap={4}>
        {error && (
          <ITAlert variant="error" dismissible onDismiss={() => setError(null)}>
            {error}
          </ITAlert>
        )}

        {canCreate && (
          <ITFlex justify="end">
            <ITButton
              variant="filled"
              color="primary"
              icon={<FaPlus size={10} />}
              label={t("v3.surveys.new")}
              onClick={() => setCreating((value) => !value)}
            />
          </ITFlex>
        )}

        {creating && (
          <PanelCard>
            <ITText className="mb-3 text-[14px] font-bold text-slate-800">{t("v3.surveys.new")}</ITText>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <ITInput name="surveyTitle" label={t("v3.surveys.fieldTitle")} value={title} onChange={(e) => setTitle(e.target.value)} />
              <label className={FIELD_LABEL}>
                {t("v3.surveys.closes")}
                <input
                  type="date"
                  name="surveyCloses"
                  className={FIELD_INPUT}
                  min={localDay(new Date())}
                  value={closesAt}
                  onChange={(e) => setClosesAt(e.target.value)}
                />
              </label>
              <div className="md:col-span-2">
                <ITInput name="surveyDescription" label={t("v3.surveys.fieldDescription")} value={description} onChange={(e) => setDescription(e.target.value)} />
              </div>
              <label className="flex flex-col gap-1 text-[14px] text-slate-700">
                {t("v3.surveys.audience")}
                <select
                  className="min-h-11 rounded-md border border-slate-300 px-2 py-2"
                  value={audience}
                  disabled={!canAskAnyone}
                  onChange={(e) => setAudience(e.target.value)}
                >
                  {canAskAnyone ? (
                    <>
                      <option value="">{t("v3.surveys.wholeHotel")}</option>
                      {areas.map((area) => (
                        <option key={area.id} value={area.id}>{area.name}</option>
                      ))}
                    </>
                  ) : (
                    <option value={audience}>{me?.person.departmentName}</option>
                  )}
                </select>
              </label>
              <label className="flex items-center gap-2 text-[14px] text-slate-700">
                <input type="checkbox" checked={anonymous} onChange={(e) => setAnonymous(e.target.checked)} />
                {t("v3.surveys.anonymous")}
              </label>
            </div>

            <ITAlert variant="info" className="mt-3">{t("v3.surveys.publicNote")}</ITAlert>

            <ITText className="mb-2 mt-4 text-[14px] font-bold text-slate-700">{t("v3.surveys.questions")}</ITText>
            <div className="space-y-2">
              {questions.map((q, index) => (
                <div key={index} className="grid grid-cols-1 gap-2 md:grid-cols-[2fr_1fr_2fr_auto] md:items-end">
                  <ITInput name={`q${index}`} label={t("v3.surveys.questionText")} value={q.text} onChange={(e) => updateQuestion(index, { text: e.target.value })} />
                  <label className="flex flex-col gap-1 text-[14px] text-slate-700">
                    {t("v3.surveys.questionType")}
                    <select className="rounded-md border border-slate-300 px-2 py-2" value={q.type} onChange={(e) => updateQuestion(index, { type: e.target.value as DraftQuestion["type"] })}>
                      <option value="scale">{t("v3.surveys.types.scale")}</option>
                      <option value="option">{t("v3.surveys.types.option")}</option>
                      <option value="text">{t("v3.surveys.types.text")}</option>
                    </select>
                  </label>
                  {q.type === "option" ? (
                    <ITInput name={`o${index}`} label={t("v3.surveys.options")} placeholder="Mañana, Tarde, Noche" value={q.options} onChange={(e) => updateQuestion(index, { options: e.target.value })} />
                  ) : (
                    <span />
                  )}
                  <ITButton variant="outlined" color="danger" icon={<FaTrash size={10} />} label={t("v3.surveys.removeQuestion")} disabled={questions.length === 1} onClick={() => setQuestions((prev) => prev.filter((_, i) => i !== index))} />
                </div>
              ))}
            </div>
            <ITFlex gap={2} className="mt-3">
              <ITButton variant="outlined" color="primary" label={t("v3.surveys.addQuestion")} onClick={() => setQuestions((prev) => [...prev, { ...EMPTY_DRAFT }])} />
              <ITButton
                variant="filled"
                color="primary"
                label={t("v3.surveys.publish")}
                disabled={busy || !title.trim() || !closesAt || questions.every((q) => !q.text.trim())}
                onClick={() => void save()}
              />
            </ITFlex>
          </PanelCard>
        )}

        <PanelCard>
          {rows.length === 0 && <ITText className="text-[14px] text-slate-500">{t("v3.surveys.empty")}</ITText>}
          <ul className="divide-y divide-slate-100">
            {rows.map((row) => (
              <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <Link to={`/muelle/surveys/${row.id}`} className="min-w-0 flex-1">
                  <div className="font-semibold text-slate-800">{row.title}</div>
                  <div className="text-[14px] text-slate-500">
                    {row.departmentName ?? t("v3.surveys.wholeHotel")} · {t("v3.surveys.closesOn", { date: formatDate(row.closesAt, i18n.language) })}
                  </div>
                </Link>
                <span className={`rounded-full px-2 py-0.5 text-[14px] font-semibold ${row.status === "open" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>
                  {row.status === "open" ? t("v3.surveys.open") : t("v3.surveys.closed")}
                </span>
                {row.canAnswer && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[14px] font-semibold text-amber-800">{t("v3.surveys.pendingBadge")}</span>}
                {row.answered && <span className="text-[14px] text-slate-500">{t("v3.surveys.answeredBadge")}</span>}
              </li>
            ))}
          </ul>
        </PanelCard>
      </ITFlex>
    </AppPage>
  );
}
