import { useEffect, useState } from "react";
import { ITAlert, ITButton, ITFlex, ITInput, ITText } from "@axzydev/axzy_ui_system";
import { FaPoll } from "react-icons/fa";
import { useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { muelleV3Api, type MuelleSurveyDetail, type MuelleSurveyResults } from "@entities/muelle";
import { AppPage } from "@shared/ui/app-page";
import { PanelCard } from "@shared/ui/panel-card";
import { MUELLE_PAGE_CLASS, errorMessage, formatDate } from "./shared";

export default function SurveyDetailPage() {
  const { t, i18n } = useTranslation(["muelle", "common"]);
  const { id = "" } = useParams();
  const [survey, setSurvey] = useState<MuelleSurveyDetail | null>(null);
  const [results, setResults] = useState<MuelleSurveyResults | null>(null);
  const [answers, setAnswers] = useState<Record<string, number | string>>({});
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    try {
      const detail = await muelleV3Api.survey(id);
      setSurvey(detail);
      if (detail.canViewResults) setResults(await muelleV3Api.surveyResults(id));
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const canAnswer = survey !== null && survey.canAnswer && !done;

  const submit = async () => {
    if (!survey) return;
    setBusy(true);
    setError(null);
    try {
      await muelleV3Api.answerSurvey(survey.id, answers);
      setDone(true);
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const close = async () => {
    if (!survey) return;
    setBusy(true);
    try {
      await muelleV3Api.closeSurvey(survey.id);
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const allAnswered = survey?.questions.every((q) => {
    const value = answers[q.id];
    return value !== undefined && value !== "";
  });

  return (
    <AppPage
      noPadding
      className={MUELLE_PAGE_CLASS}
      title={survey?.title ?? t("v3.surveys.title")}
      description={survey ? `${survey.departmentName ?? t("v3.surveys.wholeHotel")} · ${t("v3.surveys.closesOn", { date: formatDate(survey.closesAt, i18n.language) })}` : undefined}
      icon={<FaPoll size={20} />}
    >
      <ITFlex direction="column" gap={4}>
        {error && (
          <ITAlert variant="error" dismissible onDismiss={() => setError(null)}>
            {error}
          </ITAlert>
        )}
        {done && <ITAlert variant="success">{t("v3.surveys.thanks")}</ITAlert>}

        {survey && canAnswer && (
          <PanelCard>
            {survey.anonymous && <ITText className="mb-3 text-[12px] text-slate-500">{t("v3.surveys.anonymousNote")}</ITText>}
            {survey.publicResults && <ITText className="mb-3 text-[12px] text-slate-500">{t("v3.surveys.publicNote")}</ITText>}
            <div className="space-y-4">
              {survey.questions.map((question) => (
                <div key={question.id}>
                  <ITText className="mb-2 text-[13px] font-semibold text-slate-800">
                    {question.position}. {question.text}
                  </ITText>
                  {question.type === "scale" && (
                    <div className="flex gap-2">
                      {[1, 2, 3, 4, 5].map((value) => (
                        <button
                          key={value}
                          type="button"
                          onClick={() => setAnswers((prev) => ({ ...prev, [question.id]: value }))}
                          className={`h-10 w-10 rounded-lg border text-[14px] font-semibold ${answers[question.id] === value ? "border-slate-800 bg-slate-800 text-white" : "border-slate-300 bg-white text-slate-700"}`}
                        >
                          {value}
                        </button>
                      ))}
                      <span className="self-center text-[11px] text-slate-500">{t("v3.surveys.scaleHint")}</span>
                    </div>
                  )}
                  {question.type === "option" && (
                    <div className="flex flex-col gap-1">
                      {question.options.map((option) => (
                        <label key={option} className="flex items-center gap-2 text-[13px] text-slate-700">
                          <input
                            type="radio"
                            name={question.id}
                            checked={answers[question.id] === option}
                            onChange={() => setAnswers((prev) => ({ ...prev, [question.id]: option }))}
                          />
                          {option}
                        </label>
                      ))}
                    </div>
                  )}
                  {question.type === "text" && (
                    <ITInput
                      name={question.id}
                      label={t("v3.surveys.yourAnswer")}
                      value={String(answers[question.id] ?? "")}
                      onChange={(e) => setAnswers((prev) => ({ ...prev, [question.id]: e.target.value }))}
                    />
                  )}
                </div>
              ))}
            </div>
            <ITFlex justify="end" className="mt-4">
              <ITButton variant="filled" color="primary" label={t("v3.surveys.send")} disabled={busy || !allAnswered} onClick={() => void submit()} />
            </ITFlex>
          </PanelCard>
        )}

        {survey && !canAnswer && !survey.canViewResults && (
          <ITText className="text-[13px] text-slate-500">
            {survey.answered ? t("v3.surveys.alreadyAnswered") : t("v3.surveys.closedNote")}
          </ITText>
        )}

        {results && (
          <PanelCard>
            <ITText className="mb-3 text-[14px] font-bold text-slate-800">
              {t("v3.surveys.results", { count: results.responses })}
            </ITText>
            <div className="space-y-4">
              {results.questions.map((question) => (
                <div key={question.id}>
                  <ITText className="mb-1 text-[13px] font-semibold text-slate-800">{question.text}</ITText>
                  {question.type === "scale" && (
                    <div className="text-[13px] text-slate-700">
                      <span className="text-[22px] font-bold">{question.average ?? "—"}</span>
                      <span className="ml-1 text-slate-500">{t("v3.surveys.outOf5")}</span>
                      <ResultBars counts={question.counts} total={results.responses} />
                    </div>
                  )}
                  {question.type === "option" && (
                    <ResultBars counts={question.counts} total={results.responses} />
                  )}
                  {question.type === "text" && (
                    <ul className="space-y-1 text-[13px] italic text-slate-700">
                      {question.comments.map((comment, index) => (
                        <li key={index}>“{comment}”</li>
                      ))}
                      {question.comments.length === 0 && <li className="not-italic text-slate-500">{t("v3.surveys.noComments")}</li>}
                    </ul>
                  )}
                </div>
              ))}
            </div>
            {survey?.canClose && survey.status === "open" && (
              <ITFlex justify="end" className="mt-4">
                <ITButton variant="outlined" color="danger" label={t("v3.surveys.close")} disabled={busy} onClick={() => void close()} />
              </ITFlex>
            )}
          </PanelCard>
        )}
      </ITFlex>
    </AppPage>
  );
}

/** Porcentaje y conteo de cada respuesta. */
function ResultBars({ counts, total }: { counts: Record<string, number>; total: number }) {
  return (
    <ul className="mt-2 space-y-2 text-[13px] text-slate-700">
      {Object.entries(counts).map(([answer, count]) => {
        const percent = total > 0 ? Math.round((count / total) * 100) : 0;
        return (
          <li key={answer}>
            <div className="flex justify-between gap-2">
              <span>{answer}</span>
              <span className="font-semibold">{percent}% ({count})</span>
            </div>
            <div className="mt-1 h-2 rounded-full bg-slate-100" aria-hidden>
              <div className="h-2 rounded-full bg-[#1f5a73]" style={{ width: `${percent}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
