import { useEffect, useMemo, useState } from "react";
import { ITAlert, ITButton, ITDialog, ITFlex, ITInput, ITText, ITToast } from "@axzydev/axzy_ui_system";
import { FaAddressBook, FaEnvelope, FaPen, FaPhone } from "react-icons/fa";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { muelleApi, muelleV3Api, type MuelleDirectoryRow, type MuelleMe } from "@entities/muelle";
import { AppPage } from "@shared/ui/app-page";
import { normalizeText } from "@shared/lib/normalizeText";
import { ProfileAvatar } from "@shared/ui/profile-avatar";
import { MUELLE_PAGE_CLASS, MuelleSearchBox, errorMessage, formatDate } from "./shared";

const MONTHS = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, "0"));
const DAYS = Array.from({ length: 31 }, (_, i) => String(i + 1).padStart(2, "0"));

const matches = (row: MuelleDirectoryRow, query: string): boolean => {
  const text = normalizeText([row.name, row.departmentName, row.jobTitle, row.phoneExtension].filter(Boolean).join(" "));
  return normalizeText(query).split(/\s+/).every((word) => text.includes(word));
};

/** Directorio para localizar a alguien: buscador, área, ficha y llamada. Cada quien edita su contacto; RH, el de cualquiera. */
export default function DirectoryPage() {
  const { t, i18n } = useTranslation(["muelle", "common"]);
  const navigate = useNavigate();
  const [params] = useSearchParams();
  /** Persona elegida en el buscador de Inicio. */
  const personId = params.get("person");
  const [rows, setRows] = useState<MuelleDirectoryRow[] | null>(null);
  const [me, setMe] = useState<MuelleMe | null>(null);
  const [query, setQuery] = useState("");
  const [area, setArea] = useState("");
  const [selected, setSelected] = useState<MuelleDirectoryRow | null>(null);
  const [editing, setEditing] = useState<MuelleDirectoryRow | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    muelleV3Api
      .directory()
      .then((list) => {
        setRows(list);
        setSelected(list.find((row) => row.id === personId) ?? null);
      })
      .catch((err) => setError(errorMessage(err)));
    muelleApi.me().then(setMe).catch((err) => setError(errorMessage(err)));
  }, [personId]);

  const areas = useMemo(
    () =>
      [...new Map((rows ?? []).flatMap((row) => (row.departmentId ? [[row.departmentId, row.departmentName ?? ""] as const] : [])))]
        .sort((a, b) => a[1].localeCompare(b[1])),
    [rows]
  );
  const visible = useMemo(
    () => (rows ?? []).filter((row) => (!area || row.departmentId === area) && matches(row, query)),
    [rows, area, query]
  );
  /** Externos y cuentas de sistema: se pueden localizar, pero no son plantilla. */
  const others = visible.filter((row) => !row.isStaff).length;
  const mine = rows?.find((row) => row.id === me?.person.id) ?? null;

  const birthday = (value: string) => {
    const [month, day] = value.split("-").map(Number);
    return new Date(2024, month - 1, day).toLocaleDateString(i18n.language, { day: "numeric", month: "long" });
  };

  const onSaved = (updated: MuelleDirectoryRow) => {
    setRows((current) => current?.map((row) => (row.id === updated.id ? updated : row)) ?? null);
    setSelected((current) => (current?.id === updated.id ? updated : current));
    setEditing(null);
    setToast(t("v3.directory.saved"));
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

        <ITFlex gap={2} wrap="wrap" align="center">
          <MuelleSearchBox name="directorySearch" value={query} placeholder={t("v3.directory.search")} onChange={setQuery} />
          <select
            value={area}
            onChange={(event) => setArea(event.target.value)}
            aria-label={t("v3.directory.area")}
            className="min-h-11 max-w-full rounded-xl border border-slate-200! bg-white! px-3 text-[14px] text-slate-700"
          >
            <option value="">{t("v3.directory.allAreas")}</option>
            {areas.map(([id, name]) => (
              <option key={id} value={id}>{name}</option>
            ))}
          </select>
          {rows && <span className="text-[14px] text-slate-500">{[
                t("v3.directory.count", { count: visible.length - others }),
                others > 0 ? t("v3.directory.others", { count: others }) : null,
              ]
                .filter(Boolean)
                .join(" · ")}</span>}
          {mine && (
            <ITButton
              className="sm:ml-auto"
              variant="filled"
              color="primary"
              icon={<FaPen size={11} />}
              label={t("v3.directory.editMine")}
              onClick={() => setEditing(mine)}
            />
          )}
        </ITFlex>

        {!rows && !error && <ITText className="text-[14px] text-slate-500">{t("common:actions.loading")}</ITText>}
        {rows && visible.length === 0 && <ITText className="text-[14px] text-slate-500">{t("v3.directory.empty")}</ITText>}

        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((row) => (
            <li key={row.id} className="flex flex-col gap-3 rounded-2xl border border-slate-200! bg-white p-4">
              <button type="button" onClick={() => setSelected(row)} className="flex min-w-0 cursor-pointer items-center gap-3 text-left">
                <ProfileAvatar name={row.name} size="sm" />
                <span className="min-w-0">
                  <span className="block text-[14px] font-bold text-slate-800">{row.name}</span>
                  <span className="block text-[14px] text-slate-600">
                    {[row.jobTitle, row.departmentName].filter(Boolean).join(" · ") || "—"}
                  </span>
                  {row.phoneExtension && (
                    <span className="block text-[14px] font-semibold text-slate-700">
                      {t("v3.directory.extension")} {row.phoneExtension}
                    </span>
                  )}
                </span>
              </button>
              <ContactLinks row={row} />
            </li>
          ))}
        </ul>
      </ITFlex>

      <ITDialog isOpen={selected !== null && editing === null} onClose={() => setSelected(null)} title={selected?.name ?? ""} className="max-w-lg">
        {selected && (
          <ITFlex direction="column" gap={3}>
            <dl className="grid grid-cols-2 gap-3 text-[14px]">
              <Detail label={t("v3.directory.job")} value={selected.jobTitle} />
              <Detail label={t("v3.directory.area")} value={selected.departmentName} />
              <Detail label={t("v3.directory.extension")} value={selected.phoneExtension} />
              <Detail label={t("v3.directory.workPhone")} value={selected.workPhone} />
              <Detail label={t("v3.directory.workEmail")} value={selected.workEmail} />
              <Detail label={t("v3.directory.birthday")} value={selected.birthMonthDay && birthday(selected.birthMonthDay)} />
            </dl>
            <ContactLinks row={selected} />
            <ITText className="text-[14px] text-slate-500">
              {selected.contactUpdatedAt
                ? t("v3.directory.updatedAt", { date: formatDate(selected.contactUpdatedAt, i18n.language) })
                : t("v3.directory.neverUpdated")}
            </ITText>
            <ITFlex gap={2} wrap="wrap" justify="end">
              {me?.roles.isHr && (
                <ITButton
                  variant="outlined"
                  color="secondary"
                  label={t("v3.directory.editEmployee")}
                  onClick={() => navigate(`/employees/${selected.id}/edit`)}
                />
              )}
              {selected.canEdit && (
                <ITButton
                  variant="filled"
                  color="primary"
                  label={selected.id === me?.person.id ? t("v3.directory.editMine") : t("v3.directory.editPerson")}
                  onClick={() => setEditing(selected)}
                />
              )}
            </ITFlex>
          </ITFlex>
        )}
      </ITDialog>

      {editing && <ContactDialog key={editing.id} row={editing} onClose={() => setEditing(null)} onSaved={onSaved} />}
      {toast && <ITToast message={toast} type="success" onClose={() => setToast(null)} />}
    </AppPage>
  );
}

function Detail({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="min-w-0">
      <dt className="text-[14px] font-semibold text-slate-500">{label}</dt>
      <dd className="m-0 break-words font-semibold text-slate-800">{value || "—"}</dd>
    </div>
  );
}

const LINK_CLASS =
  "flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200! px-3 text-[14px] font-semibold text-[#1f5a73]! hover:bg-slate-50";

/** Llamar y escribir; desde un celular "Llamar al …" abre el teléfono. */
function ContactLinks({ row }: { row: MuelleDirectoryRow }) {
  const { t } = useTranslation("muelle");
  if (!row.workPhone && !row.workEmail) {
    return row.phoneExtension ? null : <span className="text-[14px] text-slate-500">{t("v3.directory.noContact")}</span>;
  }
  return (
    <div className="flex flex-col gap-2">
      {row.workPhone && (
        <a href={`tel:${row.workPhone.replace(/[^0-9+]/g, "")}`} className={LINK_CLASS}>
          <FaPhone size={11} aria-hidden /> {t("v3.directory.callTo", { phone: row.workPhone })}
        </a>
      )}
      {row.workEmail && (
        <a href={`mailto:${row.workEmail}`} className={`${LINK_CLASS} break-all`}>
          <FaEnvelope size={11} aria-hidden /> {row.workEmail}
        </a>
      )}
    </div>
  );
}

function ContactDialog({
  row,
  onClose,
  onSaved,
}: {
  row: MuelleDirectoryRow;
  onClose: () => void;
  onSaved: (row: MuelleDirectoryRow) => void;
}) {
  const { t } = useTranslation(["muelle", "common"]);
  const [phoneExtension, setPhoneExtension] = useState(row.phoneExtension ?? "");
  const [workPhone, setWorkPhone] = useState(row.workPhone ?? "");
  const [workEmail, setWorkEmail] = useState(row.workEmail ?? "");
  const [month, setMonth] = useState(row.birthMonthDay?.slice(0, 2) ?? "");
  const [day, setDay] = useState(row.birthMonthDay?.slice(3) ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      onSaved(
        await muelleV3Api.updateContact(row.id, {
          phoneExtension: phoneExtension.trim(),
          workPhone: workPhone.trim(),
          workEmail: workEmail.trim(),
          birthMonthDay: month && day ? `${month}-${day}` : null,
        })
      );
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  const select = "min-h-11 rounded-md border border-slate-300 px-2 text-[14px]";
  return (
    <ITDialog isOpen onClose={() => !busy && onClose()} title={row.name} className="max-w-lg">
      <ITFlex direction="column" gap={3}>
        {error && <ITAlert variant="error">{error}</ITAlert>}
        <ITText className="text-[14px] text-slate-500">{t("v3.directory.privacyNote")}</ITText>
        <ITInput name="contactExtension" label={t("v3.directory.extension")} value={phoneExtension} maxLength={10} onChange={(e) => setPhoneExtension(e.target.value)} />
        <ITInput name="contactWorkPhone" label={t("v3.directory.workPhone")} value={workPhone} maxLength={20} onChange={(e) => setWorkPhone(e.target.value)} />
        <ITInput name="contactWorkEmail" type="email" label={t("v3.directory.workEmail")} value={workEmail} maxLength={120} onChange={(e) => setWorkEmail(e.target.value)} />
        <ITFlex gap={3} wrap="wrap">
          <label className="flex flex-col gap-1 text-[14px]">
            {t("v3.home.birthdayMonth")}
            <select className={select} value={month} onChange={(e) => setMonth(e.target.value)}>
              <option value="">—</option>
              {MONTHS.map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-[14px]">
            {t("v3.home.birthdayDay")}
            <select className={select} value={day} onChange={(e) => setDay(e.target.value)}>
              <option value="">—</option>
              {DAYS.map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
          </label>
        </ITFlex>
        <ITText className="text-[14px] text-slate-500">{t("v3.directory.birthdayHint")}</ITText>
        <ITFlex justify="end" gap={2}>
          <ITButton variant="outlined" color="secondary" label={t("common:actions.cancel")} disabled={busy} onClick={onClose} />
          <ITButton variant="filled" color="primary" label={t("common:actions.save")} disabled={busy} onClick={() => void save()} />
        </ITFlex>
      </ITFlex>
    </ITDialog>
  );
}
