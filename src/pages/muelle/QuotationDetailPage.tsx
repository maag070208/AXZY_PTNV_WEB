import { useEffect, useState, type FormEvent } from "react";
import {
  ITAlert,
  ITBadget,
  ITButton,
  ITCard,
  ITFlex,
  ITGrid,
  ITInput,
  ITText,
} from "@axzydev/axzy_ui_system";
import { FaArrowLeft, FaDownload, FaPlus } from "react-icons/fa";
import { useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  muelleApi,
  toFilePayload,
  type MuelleMe,
  type MuelleQuotation,
  type MuelleQuotationOption,
} from "@entities/muelle";
import { AppPage } from "@shared/ui/app-page";
import { ConfirmDialog } from "@shared/ui/confirm-dialog";
import { PanelCard } from "@shared/ui/panel-card";
import { MUELLE_PAGE_CLASS, MuelleQuotationStatusBadge, errorMessage, formatDate, money } from "./shared";

const OPEN = ["requested", "in_review"] as const;

export default function QuotationDetailPage() {
  const { t, i18n } = useTranslation(["muelle", "common"]);
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const [me, setMe] = useState<MuelleMe | null>(null);
  const [row, setRow] = useState<MuelleQuotation | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);

  // Formulario de opción (solo Compras).
  const [supplier, setSupplier] = useState("");
  const [price, setPrice] = useState("");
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
      <AppPage noPadding className={MUELLE_PAGE_CLASS} title={t("quotations.title")}>
        {error ? (
          <ITAlert variant="error">{error}</ITAlert>
        ) : (
          <ITText className="text-[12px] text-slate-400">{t("common:actions.loading")}</ITText>
        )}
      </AppPage>
    );
  }

  const isRequester = me?.person.id === row.requesterId;
  const canAttend = Boolean(me?.permissions.canAttendQuotation);
  const isOpen = (OPEN as readonly string[]).includes(row.status);
  const canAddOption = canAttend && isOpen;
  const canMarkReady = canAttend && row.status === "in_review" && row.options.length > 0;
  const canChoose = isRequester && row.status === "ready";
  const canCancel = isRequester && (isOpen || row.status === "ready");
  const cheapestId = row.options.find((option) => option.totalPrice !== null)?.id ?? null;

  const addOption = async (event: FormEvent) => {
    event.preventDefault();
    const amount = Number(price);
    if (!supplier.trim() || !Number.isFinite(amount) || amount < 0) return;
    await run(async () => {
      await muelleApi.addQuotationOption(row.id, {
        supplier: supplier.trim(),
        totalPrice: amount,
        deliveryDays: deliveryDays ? Number(deliveryDays) : null,
        notes: notes.trim() || null,
        file: file ? await toFilePayload(file) : null,
      });
      setSupplier("");
      setPrice("");
      setDeliveryDays("");
      setNotes("");
      setFile(null);
    });
  };

  const choose = async (option: MuelleQuotationOption) => {
    setBusy(true);
    setError(null);
    try {
      const order = await muelleApi.chooseQuotationOption(row.id, option.id);
      navigate(`/muelle/purchase-orders/${order.id}`, { replace: true });
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <AppPage
      noPadding
      className={MUELLE_PAGE_CLASS}
      title={row.folio}
      description={`${row.product} · ${row.quantity ?? "—"} ${row.unit}`}
    >
      <ITFlex direction="column" gap={4}>
        {error && (
          <ITAlert variant="error" dismissible onDismiss={() => setError(null)}>
            {error}
          </ITAlert>
        )}

        <ITFlex justify="between" align="center" gap={3} wrap="wrap">
          <ITButton
            variant="outlined"
            color="secondary"
            size="sm"
            icon={<FaArrowLeft size={11} />}
            label={t("common:actions.back")}
            onClick={() => navigate("/muelle/quotations")}
          />
          <ITFlex gap={2} align="center" wrap="wrap">
            <MuelleQuotationStatusBadge status={row.status} />
            {row.purchaseOrderId && (
              <ITButton
                variant="outlined"
                color="primary"
                size="sm"
                label={t("quotations.viewOrder")}
                onClick={() => navigate(`/muelle/purchase-orders/${row.purchaseOrderId}`)}
              />
            )}
            {canCancel && (
              <ITButton
                variant="outlined"
                color="danger"
                size="sm"
                label={t("quotations.cancel")}
                disabled={busy}
                onClick={() => setConfirmCancel(true)}
              />
            )}
          </ITFlex>
        </ITFlex>

        <PanelCard title={t("quotations.request")}>
          <ITGrid container columns={12} spacing={3}>
            <ITGrid item xs={12} md={6}>
              <Field label={t("quotations.form.product")} value={row.product} />
              <Field label={t("quotations.form.quantity")} value={`${row.quantity ?? "—"} ${row.unit}`} />
              <Field label={t("quotations.form.neededBy")} value={formatDate(row.neededBy, i18n.language)} />
            </ITGrid>
            <ITGrid item xs={12} md={6}>
              <Field label={t("quotations.requester")} value={`${row.requesterName} · ${row.departmentName}`} />
              <Field label={t("quotations.form.suggestedSupplier")} value={row.suggestedSupplier ?? "—"} />
              <Field label={t("quotations.form.details")} value={row.details ?? "—"} />
            </ITGrid>
          </ITGrid>
        </PanelCard>

        <PanelCard title={t("quotations.options.title")}>
          {row.options.length === 0 && (
            <ITText className="text-[12px] text-slate-400">{t("quotations.options.empty")}</ITText>
          )}
          <ITFlex direction="column" gap={3}>
            {row.options.map((option) => (
              <ITCard key={option.id}>
                <ITFlex justify="between" align="center" gap={3} wrap="wrap">
                  <ITFlex direction="column" gap={1} className="min-w-0 flex-1">
                    <ITFlex align="center" gap={2} wrap="wrap">
                      <ITText className="text-[14px] font-bold text-slate-800">{option.supplier}</ITText>
                      {option.id === cheapestId && (
                        <ITBadget color="success" size="sm">
                          {t("quotations.options.cheapest")}
                        </ITBadget>
                      )}
                    </ITFlex>
                    <ITText className="text-[12px] text-slate-600">
                      {option.deliveryDays !== null
                        ? t("quotations.options.delivery", { days: option.deliveryDays })
                        : t("quotations.options.noDelivery")}
                      {option.notes ? ` · ${option.notes}` : ""}
                    </ITText>
                  </ITFlex>
                  <ITFlex align="center" gap={3}>
                    <ITText className="text-[15px] font-bold text-slate-800">
                      {money(option.totalPrice, i18n.language)}
                    </ITText>
                    {option.hasFile && option.fileName && (
                      <ITButton
                        variant="outlined"
                        color="secondary"
                        size="sm"
                        icon={<FaDownload size={11} />}
                        label={t("quotations.options.file")}
                        disabled={busy}
                        onClick={() =>
                          void run(() =>
                            muelleApi.downloadQuotationOption(row.id, option.id, option.fileName!)
                          )
                        }
                      />
                    )}
                    {canChoose && (
                      <ITButton
                        variant="filled"
                        color="primary"
                        size="sm"
                        label={t("quotations.options.choose")}
                        disabled={busy}
                        onClick={() => void choose(option)}
                      />
                    )}
                  </ITFlex>
                </ITFlex>
              </ITCard>
            ))}
          </ITFlex>

          {canMarkReady && (
            <ITFlex justify="end" className="mt-4">
              <ITButton
                variant="filled"
                color="primary"
                label={t("quotations.markReady")}
                disabled={busy}
                onClick={() =>
                  void run(() => muelleApi.markQuotationReady(row.id))
                }
              />
            </ITFlex>
          )}
        </PanelCard>

        {canAddOption && (
          <PanelCard title={t("quotations.addOption.title")}>
            <form onSubmit={(event) => void addOption(event)}>
              <ITGrid container columns={12} spacing={3}>
                <ITGrid item xs={12} md={4}>
                  <ITInput
                    name="muelleOptionSupplier"
                    label={t("quotations.addOption.supplier")}
                    value={supplier}
                    maxLength={120}
                    onChange={(e) => setSupplier(e.target.value)}
                    required
                  />
                </ITGrid>
                <ITGrid item xs={12} md={3}>
                  <ITInput
                    name="muelleOptionPrice"
                    type="number"
                    min={0}
                    label={t("quotations.addOption.price")}
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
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
                  <ITText className="text-[11px] font-semibold text-slate-500">
                    {t("quotations.addOption.file")}
                  </ITText>
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg"
                    onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                    className="mt-2 text-[12px]"
                  />
                </ITGrid>
              </ITGrid>
              <ITFlex justify="end" className="mt-4">
                <ITButton
                  type="submit"
                  variant="filled"
                  color="primary"
                  icon={<FaPlus size={11} />}
                  label={t("quotations.addOption.submit")}
                  disabled={busy || !supplier.trim() || !price}
                />
              </ITFlex>
            </form>
          </PanelCard>
        )}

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
    </AppPage>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <ITFlex direction="column" gap={0} className="mb-2">
      <ITText className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">{label}</ITText>
      <ITText className="text-[13px] text-slate-800">{value}</ITText>
    </ITFlex>
  );
}
