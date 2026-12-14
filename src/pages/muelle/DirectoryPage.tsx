import { useEffect, useState } from "react";
import { ITAlert, ITButton, ITFlex, ITInput, ITText } from "@axzydev/axzy_ui_system";
import { FaAddressBook } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import { muelleApi, muelleV3Api, type MuelleDirectoryRow } from "@entities/muelle";
import { AppPage } from "@shared/ui/app-page";
import { PanelCard } from "@shared/ui/panel-card";
import { MUELLE_PAGE_CLASS, errorMessage } from "./shared";

const MONTHS = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, "0"));
const DAYS = Array.from({ length: 31 }, (_, i) => i + 1);

/** Directorio de personas y "Editar mis datos" (cumpleaños, MM-DD sin año). */
export default function DirectoryPage() {
  const { t, i18n } = useTranslation(["muelle", "common"]);
  const [rows, setRows] = useState<MuelleDirectoryRow[]>([]);
  const [query, setQuery] = useState("");
  const [myId, setMyId] = useState<string | null>(null);
  const [month, setMonth] = useState("");
  const [day, setDay] = useState("");
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    muelleV3Api
      .home()
      .then((extras) => {
        if (extras.myBirthday) {
          setMonth(extras.myBirthday.slice(0, 2));
          setDay(String(Number(extras.myBirthday.slice(3))));
        }
      })
      .catch((err) => setError(errorMessage(err)));
    muelleApi
      .me()
      .then((me) => setMyId(me.person.id))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    muelleV3Api
      .directory(query)
      .then(setRows)
      .catch((err) => setError(errorMessage(err)));
  }, [query]);

  const save = async () => {
    setError(null);
    try {
      const value = month && day ? `${month}-${String(day).padStart(2, "0")}` : null;
      await muelleV3Api.setBirthday(value);
      setSaved(true);
      setRows(await muelleV3Api.directory(query));
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const label = (value: string) => {
    const [m, d] = value.split("-").map(Number);
    return new Date(2026, m - 1, d).toLocaleDateString(i18n.language, { day: "numeric", month: "long" });
  };

  return (
    <AppPage
      noPadding
      className={MUELLE_PAGE_CLASS}
      title={t("v3.directory.title")}
      description={t("v3.directory.description")}
      icon={<FaAddressBook size={20} />}
    >
      <ITFlex direction="column" gap={4}>
        {error && (
          <ITAlert variant="error" dismissible onDismiss={() => setError(null)}>
            {error}
          </ITAlert>
        )}

        <PanelCard>
          <ITText className="mb-2 text-[14px] font-bold text-slate-800">{t("v3.directory.editMine")}</ITText>
          <ITFlex gap={3} wrap="wrap" align="end">
            <label className="flex flex-col gap-1 text-[12px]">
              {t("v3.home.birthdayMonth")}
              <select className="rounded-md border border-slate-300 px-2 py-1" value={month} onChange={(e) => { setMonth(e.target.value); setSaved(false); }}>
                <option value="">—</option>
                {MONTHS.map((value) => <option key={value} value={value}>{value}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-[12px]">
              {t("v3.home.birthdayDay")}
              <select className="rounded-md border border-slate-300 px-2 py-1" value={day} onChange={(e) => { setDay(e.target.value); setSaved(false); }}>
                <option value="">—</option>
                {DAYS.map((value) => <option key={value} value={value}>{value}</option>)}
              </select>
            </label>
            <ITButton variant="filled" color="primary" label={t("common:actions.save")} onClick={() => void save()} />
            {saved && <span className="text-[12px] text-emerald-700">{t("v3.home.birthdaySaved")}</span>}
          </ITFlex>
          <ITText className="mt-2 text-[11px] text-slate-500">{t("v3.directory.birthdayHint")}</ITText>
        </PanelCard>

        <ITInput name="directorySearch" label={t("v3.directory.search")} value={query} onChange={(e) => setQuery(e.target.value)} />

        <PanelCard>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead className="text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="py-2">{t("v3.directory.name")}</th>
                  <th>{t("v3.directory.area")}</th>
                  <th>{t("v3.directory.job")}</th>
                  <th>{t("v3.directory.birthday")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} className={`border-t border-slate-100 ${row.id === myId ? "bg-slate-50" : ""}`}>
                    <td className="py-2 font-semibold text-slate-800">{row.name}</td>
                    <td>{row.departmentName ?? "—"}</td>
                    <td>{row.jobTitle ?? "—"}</td>
                    <td>{row.birthMonthDay ? label(row.birthMonthDay) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </PanelCard>
      </ITFlex>
    </AppPage>
  );
}
