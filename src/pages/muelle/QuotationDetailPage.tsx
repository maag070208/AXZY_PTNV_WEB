import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { ITAlert, ITButton, ITFlex, ITGrid, ITInput, ITText } from "@axzydev/axzy_ui_system";
import { FaArrowLeft, FaPlus } from "react-icons/fa";
import { useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  muelleApi,
  toFilePayload,
  type MuelleMe,
  type MuelleQuotation,
  type MuelleQuotationOption,
  type MuelleQuotationStatus,
} from "@entities/muelle";
import { ConfirmDialog } from "@shared/ui/confirm-dialog";
import { dyn } from "@shared/i18n/dyn";
import {
  MUELLE_PAGE_CLASS,
  MuelleQuotationStatusBadge,
  errorMessage,
  formatDate,
  formatDateTime,
  money,
} from "./shared";
import { MuelleFileViewer, type ViewerFile } from "./FileViewer";

/** Paso actual de "Cómo funciona" según el estado (1..4). */
const STEP_OF: Record<MuelleQuotationStatus, number> = {
  requested: 2,
  in_review: 2,
  ready: 3,
  ordered: 4,
  cancelled: 0,
};

const CARD = "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm";

function Field({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="min-w-0">
      <ITText className="mb-1 text-[11px] font-semibold text-slate-500">{label}</ITText>
      <div className="truncate rounded-lg bg-slate-100 px-3 py-2 text-[13px] text-slate-800">{value}</div>
    </div>
  );
}

export default function QuotationDetailPage() {
  const { t, i18n } = useTranslation(["muelle", "common"]);
  const tr = dyn(t);
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const [me, setMe] = useState<MuelleMe | null>(null);
  const [row, setRow] = useState<MuelleQuotation | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [viewing, setViewing] = useState<ViewerFile | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [showOptionForm, setShowOptionForm] = useState(false);
  // Opción en edición (null = alta).
  const [editingOptionId, setEditingOptionId] = useState<string | null>(null);

  // Formulario de opción (solo Compras).
  const [supplier, setSupplier] = useState("");
  // Precio unitario por renglón (id del renglón → texto capturado).
  const [prices, setPrices] = useState<Record<string, string>>({});
  const [openBreakdown, setOpenBreakdown] = useState<string | null>(null);
  const [deliveryDays, setDeliveryDays] = useState("");
  const [notes, setNotes] = useState("");
  const [file, setFile] = useState<File | null>(null);

  const load = () =>
    muelleApi
      .quotation(id)
      .then(setRow)
      .catch((err) => setError(errorMessage(err)));

  useEffect(() => {
    muelleApi.me().then(setMe).catch((err) => setError(errorMessage(err)));
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (!row) {
    return (
      <div className={`${MUELLE_PAGE_CLASS} pt-6`}>
        {error ? (
          <ITAlert variant="error">{error}</ITAlert>
        ) : (
          <ITText className="text-[12px] text-slate-400">{t("common:actions.loading")}</ITText>
        )}
      </div>
    );
  }

  const isRequester = me?.person.id === row.requesterId;
  const canAttend = Boolean(me?.permissions.canAttendQuotation);
  const canAddOption = canAttend && ["requested", "in_review", "ready"].includes(row.status);
  const canMarkReady = canAttend && row.status === "in_review" && row.options.length > 0;
  const canChoose = isRequester && row.status === "ready";
  const canCancel = isRequester && ["requested", "in_review", "ready"].includes(row.status);
  const chosen = row.options.find((option) => option.id === row.chosenOptionId) ?? null;
  // Las opciones ya vienen ordenadas por precio; la primera con precio es la más barata.
  const cheapestId = row.options.find((option) => option.totalPrice !== null)?.id ?? null;
  const step = STEP_OF[row.status];

  const banner =
    row.status === "ready"
      ? isRequester
        ? t("quotations.banner.readyRequester")
        : t("quotations.banner.ready")
      : tr(`quotations.banner.${row.status}`);

  // Total de la opción en captura: Σ precio unitario × cantidad (el servidor lo recalcula).
  const draftTotal = row.items.reduce(
    (sum, item) => sum + (Number(prices[item.id]) || 0) * (item.quantity ?? 0),
    0
  );
  const pricesComplete = row.items.length > 0 && row.items.every((item) => prices[item.id] !== undefined && prices[item.id] !== "");

  const resetOptionForm = () => {
    setEditingOptionId(null);
    setSupplier("");
    setPrices({});
    setDeliveryDays("");
    setNotes("");
    setFile(null);
    setShowOptionForm(false);
  };

  // Abre el formulario de opción prellenado con la opción a editar.
  const startEditOption = (option: MuelleQuotationOption) => {
    setEditingOptionId(option.id);
    setSupplier(option.supplier);
    setDeliveryDays(option.deliveryDays !== null ? String(option.deliveryDays) : "");
    setNotes(option.notes ?? "");
    setFile(null);
    setPrices(Object.fromEntries(option.items.map((line) => [line.quotationItemId, String(line.unitPrice)])));
    setShowOptionForm(true);
  };

  const addOption = async (event: FormEvent) => {
    event.preventDefault();
    const lines = row.items.map((item) => ({
      quotationItemId: item.id,
      unitPrice: Number(prices[item.id]),
    }));
    if (!supplier.trim() || lines.some((line) => !Number.isFinite(line.unitPrice) || line.unitPrice < 0)) return;
    await run(async () => {
      const payload = {
        supplier: supplier.trim(),
        items: lines,
        deliveryDays: deliveryDays ? Number(deliveryDays) : null,
        notes: notes.trim() || null,
        file: file ? await toFilePayload(file) : null,
      };
      if (editingOptionId) await muelleApi.updateQuotationOption(row.id, editingOptionId, payload);
      else await muelleApi.addQuotationOption(row.id, payload);
      resetOptionForm();
    });
  };

  return (
    <div className={`${MUELLE_PAGE_CLASS} pt-6`}>
      <ITFlex direction="column" gap={4}>
        <button
          type="button"
          onClick={() => navigate("/muelle/quotations")}
          className="flex w-fit cursor-pointer items-center gap-1.5 text-[13px] font-semibold text-[color:var(--color-primary)]!"
        >
          <FaArrowLeft size={10} /> {t("quotations.title")}
        </button>

        <ITFlex justify="between" align="center" gap={3} wrap="wrap">
          <div>
            <ITFlex align="center" gap={2}>
              <ITText className="font-serif text-[30px] text-slate-800!">{row.folio}</ITText>
              <MuelleQuotationStatusBadge status={row.status} />
            </ITFlex>
            <ITText className="text-[12px] text-slate-500">
              {row.requesterName} · {row.departmentName} · {formatDateTime(row.createdAt, i18n.language)}
            </ITText>
          </div>
          <ITFlex gap={2} wrap="wrap">
            {row.purchaseOrderId && (
              <ITButton
                variant="filled"
                color="primary"
                label={t("quotations.viewOrder")}
                onClick={() => navigate(`/muelle/purchase-orders/${row.purchaseOrderId}`)}
              />
            )}
            {canCancel && (
              <ITButton
                variant="outlined"
                color="danger"
                label={t("quotations.cancel")}
                disabled={busy}
                onClick={() => setConfirmCancel(true)}
              />
            )}
          </ITFlex>
        </ITFlex>

        {error && (
          <ITAlert variant="error" dismissible onDismiss={() => setError(null)}>
            {error}
          </ITAlert>
        )}

        <div className="rounded-xl border border-[color:color-mix(in_srgb,var(--color-primary)_45%,white)] bg-[color:color-mix(in_srgb,var(--color-primary)_8%,white)] px-4 py-3 text-[13px] text-slate-700">
          {banner}
        </div>

        {canChoose && chosen && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[color:var(--color-primary)]! px-4 py-3 text-white">
            <span className="text-[13px] text-white!">
              {t("quotations.chosenBar", { supplier: chosen.supplier, price: money(chosen.totalPrice, i18n.language) })}
            </span>
            <button
              type="button"
              onClick={() => navigate(`/muelle/purchase-orders/new?quotation=${row.id}`)}
              className="cursor-pointer rounded-lg bg-amber-100 px-4 py-2 text-[13px] font-bold text-amber-950!"
            >
              {t("quotations.makeOrder")}
            </button>
          </div>
        )}

        {canMarkReady && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
            <span className="text-[13px] text-amber-900">{t("quotations.markReadyHint")}</span>
            <ITButton
              variant="filled"
              color="primary"
              size="sm"
              label={t("quotations.markReady")}
              disabled={busy}
              onClick={() => void run(() => muelleApi.markQuotationReady(row.id))}
            />
          </div>
        )}

        <ITGrid container columns={12} spacing={4}>
          <ITGrid item xs={12} lg={8}>
            <div className={CARD}>
              <ITText className="mb-3 text-[15px] font-bold text-slate-800">{t("quotations.form.items")}</ITText>
              <div className="mb-4 overflow-x-auto">
                <table className="w-full text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wide text-slate-500">
                      <th className="py-2 pr-3 font-semibold">#</th>
                      <th className="py-2 pr-3 font-semibold">{t("quotations.form.product")}</th>
                      <th className="py-2 pr-3 text-right font-semibold">{t("quotations.form.quantity")}</th>
                      <th className="py-2 font-semibold">{t("quotations.form.unit")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {row.items.map((item, index) => (
                      <tr key={item.id} className="border-b border-slate-100 text-slate-700 last:border-0">
                        <td className="py-2 pr-3 text-slate-400">{index + 1}</td>
                        <td className="py-2 pr-3">
                          <span className="font-semibold text-slate-800">{item.product}</span>
                          {item.notes && <span className="block text-[12px] text-slate-500">{item.notes}</span>}
                        </td>
                        <td className="py-2 pr-3 text-right tabular-nums">{item.quantity ?? "—"}</td>
                        <td className="py-2">{item.unit}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label={t("quotations.neededFor")} value={formatDate(row.neededBy, i18n.language)} />
                <Field label={t("orders.detail.supplier")} value={row.suggestedSupplier ?? "—"} />
              </div>
              {row.details && <ITText className="mt-3 text-[13px] text-slate-600">{row.details}</ITText>}
            </div>
          </ITGrid>
          <ITGrid item xs={12} lg={4}>
            <div className={CARD}>
              <ITText className="mb-3 text-[14px] font-bold text-slate-800">{t("quotations.how.title")}</ITText>
              {[1, 2, 3, 4].map((n) => {
                const done = step > n || row.status === "ordered";
                const current = step === n;
                return (
                  <ITFlex key={n} align="center" gap={2} className="mb-2">
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                        done || current
                          ? "bg-[color:var(--color-primary)]! text-white"
                          : "bg-slate-200 text-slate-600"
                      }`}
                    >
                      {n}
                    </span>
                    <ITText className={`text-[13px] ${current ? "font-bold text-slate-800" : "text-slate-600"}`}>
                      {tr(`quotations.how.step${n}`)}
                    </ITText>
                  </ITFlex>
                );
              })}
            </div>
          </ITGrid>
        </ITGrid>

        <ITFlex justify="between" align="center">
          <ITText className="font-serif text-[22px] text-slate-800!">{t("quotations.options.title")}</ITText>
          {canAddOption && (
            <ITButton
              variant="filled"
              color="primary"
              size="sm"
              icon={<FaPlus size={10} />}
              label={t("quotations.addOption.title")}
              onClick={() => {
                if (showOptionForm && !editingOptionId) resetOptionForm();
                else {
                  resetOptionForm();
                  setShowOptionForm(true);
                }
              }}
            />
          )}
        </ITFlex>

        {canAddOption && showOptionForm && (
          <form onSubmit={(event) => void addOption(event)} className={CARD}>
            <ITGrid container columns={12} spacing={3}>
              <ITGrid item xs={12} md={5}>
                <ITInput
                  name="muelleOptionSupplier"
                  label={t("quotations.addOption.supplier")}
                  value={supplier}
                  maxLength={120}
                  onChange={(e) => setSupplier(e.target.value)}
                  required
                />
              </ITGrid>
              <ITGrid item xs={12} md={2}>
                <ITInput
                  name="muelleOptionDays"
                  type="number"
                  min={0}
                  label={t("quotations.addOption.days")}
                  value={deliveryDays}
                  onChange={(e) => setDeliveryDays(e.target.value)}
                />
              </ITGrid>
              <ITGrid item xs={12} md={3}>
                <ITInput
                  name="muelleOptionNotes"
                  label={t("quotations.addOption.notes")}
                  value={notes}
                  maxLength={500}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </ITGrid>
              <ITGrid item xs={12}>
                <ITText className="mb-1 text-[11px] font-semibold text-slate-500">
                  {t("quotations.addOption.pricesTitle")}
                </ITText>
                <table className="w-full text-[12px]">
                  <thead>
                    <tr className="text-left text-slate-500">
                      <th className="py-1 pr-3 font-semibold">{t("quotations.form.product")}</th>
                      <th className="py-1 pr-3 text-right font-semibold">{t("quotations.form.quantity")}</th>
                      <th className="py-1 pr-3 font-semibold">{t("quotations.addOption.unitPrice")}</th>
                      <th className="py-1 text-right font-semibold">{t("quotations.addOption.lineTotal")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {row.items.map((item) => (
                      <tr key={item.id} className="border-t border-slate-100">
                        <td className="py-1.5 pr-3 text-slate-800">{item.product}</td>
                        <td className="py-1.5 pr-3 text-right tabular-nums">
                          {item.quantity ?? "—"} {item.unit}
                        </td>
                        <td className="py-1.5 pr-3">
                          <ITInput
                            name={`muelleOptionUnitPrice-${item.id}`}
                            type="number"
                            min={0}
                            label=""
                            value={prices[item.id] ?? ""}
                            onChange={(e) => setPrices((prev) => ({ ...prev, [item.id]: e.target.value }))}
                            required
                          />
                        </td>
                        <td className="py-1.5 text-right tabular-nums">
                          {money((Number(prices[item.id]) || 0) * (item.quantity ?? 0), i18n.language)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <ITText className="mt-2 text-right text-[14px] font-bold text-slate-900">
                  {t("quotations.addOption.total", { total: money(draftTotal, i18n.language) })}
                </ITText>
              </ITGrid>
              <ITGrid item xs={12}>
                <ITText className="text-[11px] font-semibold text-slate-500">{t("quotations.addOption.file")}</ITText>
                <input
                  type="file"
                  accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg"
                  onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                  className="mt-2 text-[12px]"
                />
              </ITGrid>
            </ITGrid>
            <ITFlex justify="end" gap={2} className="mt-4">
              <ITButton
                variant="outlined"
                color="secondary"
                label={t("common:actions.cancel")}
                onClick={resetOptionForm}
              />
              <ITButton
                type="submit"
                variant="filled"
                color="primary"
                label={editingOptionId ? t("quotations.addOption.save") : t("quotations.addOption.submit")}
                disabled={busy || !supplier.trim() || !pricesComplete}
              />
            </ITFlex>
          </form>
        )}

        {row.options.length === 0 && (
          <div className="rounded-2xl border border-dashed border-slate-300 p-6 text-center text-[12px] text-slate-400">
            {t("quotations.options.empty")}
          </div>
        )}

        <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))" }}>
          {row.options.map((option) => {
            const isChosen = option.id === row.chosenOptionId;
            return (
              <div
                key={option.id}
                className={`flex flex-col gap-1.5 rounded-2xl border bg-white p-4 shadow-sm ${
                  isChosen ? "border-2 border-[color:var(--color-primary)]!" : "border-slate-200!"
                }`}
              >
                <ITFlex justify="between" align="center" gap={2}>
                  <ITText className="text-[14px] font-bold text-slate-800">{option.supplier}</ITText>
                  {isChosen ? (
                    <span className="rounded-full bg-[color:var(--color-primary)]! px-2 py-0.5 text-[10px] font-bold text-white">
                      {t("quotations.options.chosen")}
                    </span>
                  ) : option.id === cheapestId ? (
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                      {t("quotations.options.cheapest")}
                    </span>
                  ) : null}
                </ITFlex>
                <ITText className="text-[20px] font-bold text-slate-900">{money(option.totalPrice, i18n.language)}</ITText>
                <ITText className="text-[11px] text-slate-500">
                  {option.deliveryDays !== null
                    ? t("quotations.options.delivery", { days: option.deliveryDays })
                    : t("quotations.options.noDelivery")}
                </ITText>
                {option.notes && <ITText className="text-[12px] text-slate-700">{option.notes}</ITText>}
                {option.items.length > 0 && (
                  <>
                    <button
                      type="button"
                      className="self-start text-[11px] font-semibold text-[color:var(--color-primary)]!"
                      onClick={() => setOpenBreakdown((cur) => (cur === option.id ? null : option.id))}
                    >
                      {openBreakdown === option.id
                        ? t("quotations.options.hideBreakdown")
                        : t("quotations.options.showBreakdown")}
                    </button>
                    {openBreakdown === option.id && (
                      <ul className="flex flex-col gap-1 rounded-lg bg-slate-50 p-2 text-[11px] text-slate-700">
                        {option.items.map((line) => {
                          const item = row.items.find((it) => it.id === line.quotationItemId);
                          if (!item) return null;
                          return (
                            <li key={line.quotationItemId} className="flex justify-between gap-2">
                              <span className="min-w-0 truncate">
                                {item.product} · {item.quantity ?? "—"} {item.unit}
                              </span>
                              <span className="shrink-0 tabular-nums">
                                {money(line.unitPrice, i18n.language)} c/u
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </>
                )}
                <ITFlex gap={2} className="mt-2" wrap="wrap">
                  {option.hasFile && option.fileName && (
                    <ITButton
                      variant="outlined"
                      color="secondary"
                      size="sm"
                      label={t("quotations.options.file")}
                      disabled={busy}
                      onClick={() =>
                        setViewing({
                          title: option.supplier,
                          fileName: option.fileName!,
                          load: () => muelleApi.quotationOptionFile(row.id, option.id),
                        })
                      }
                    />
                  )}
                  {canAddOption && !isChosen && (
                    <ITButton
                      variant="outlined"
                      color="secondary"
                      size="sm"
                      label={t("quotations.options.edit")}
                      disabled={busy}
                      onClick={() => startEditOption(option)}
                    />
                  )}
                  {canChoose && !isChosen && (
                    <ITButton
                      variant="filled"
                      color="primary"
                      size="sm"
                      label={t("quotations.options.choose")}
                      disabled={busy}
                      onClick={() => void run(() => muelleApi.chooseQuotationOption(row.id, option.id))}
                    />
                  )}
                </ITFlex>
              </div>
            );
          })}
        </div>

        <ConfirmDialog
          isOpen={confirmCancel}
          title={t("quotations.cancel")}
          message={t("quotations.cancelHint")}
          confirmLabel={t("quotations.cancel")}
          onClose={() => setConfirmCancel(false)}
          onConfirm={() => {
            setConfirmCancel(false);
            void run(() => muelleApi.cancelQuotation(row.id));
          }}
        />
      </ITFlex>
      <MuelleFileViewer file={viewing} onClose={() => setViewing(null)} />
    </div>
  );
}
