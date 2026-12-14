import { useEffect, useState, type ReactNode } from "react";
import {
  ITAlert,
  ITButton,
  ITDialog,
  ITFlex,
  ITGrid,
  ITInput,
  ITText,
  ITTextarea,
  ITToast,
} from "@axzydev/axzy_ui_system";
import {
  FaArrowLeft,
  FaCheck,
  FaFileAlt,
  FaPaperclip,
  FaPrint,
  FaTimes,
  FaTruck,
} from "react-icons/fa";
import { useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { muelleApi, type MuelleOrderDetail } from "@entities/muelle";
import { AppPage } from "@shared/ui/app-page";
import { ConfirmDialog } from "@shared/ui/confirm-dialog";
import { PanelCard } from "@shared/ui/panel-card";
import { StickyActions } from "@shared/ui/sticky-actions";
import { useGoBack } from "@shared/lib/useGoBack";
import { dyn } from "@shared/i18n/dyn";
import { PurchaseQuotesPanel } from "./PurchaseQuotesPanel";
import {
  MUELLE_PAGE_CLASS,
  MuellePriorityBadge,
  MuelleStatusBadge,
  errorMessage,
  formatBytes,
  formatDate,
  formatDateTime,
  money,
  ORDER_STEPS as STEPS,
  CURRENT_STEP,
  latestSignature,
} from "./shared";
import { MuelleFileViewer, type ViewerFile } from "./FileViewer";

type DialogKind = "approve" | "reject" | null;
type ConfirmKind = "fulfill" | "cancel" | null;

const FIELD_GRID = "grid grid-cols-2 gap-x-4 gap-y-2 md:!grid-cols-4";
const LINE_GRID =
  "grid grid-cols-[minmax(180px,2.2fr)_minmax(90px,.8fr)_minmax(70px,.6fr)_minmax(70px,.6fr)_minmax(100px,.8fr)_minmax(110px,.9fr)] items-center gap-2";

export default function OrderDetailPage() {
  const { t, i18n } = useTranslation(["muelle", "common"]);
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const goBack = useGoBack();
  const tr = dyn(t);

  const [order, setOrder] = useState<MuelleOrderDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [dialog, setDialog] = useState<DialogKind>(null);
  const [confirm, setConfirm] = useState<ConfirmKind>(null);
  const [comment, setComment] = useState("");
  /** v3: Nº de OC que captura Compras al comprar. */
  const [purchaseOrderNumber, setPurchaseOrderNumber] = useState("");
  const [busy, setBusy] = useState(false);
  const [viewing, setViewing] = useState<ViewerFile | null>(null);

  const load = () => {
    setError(null);
    muelleApi
      .order(id)
      .then(setOrder)
      .catch((err) => setError(errorMessage(err)));
  };

  useEffect(() => {
    load();
    // El id manda; recargar al cambiar de orden.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const run = async (action: () => Promise<MuelleOrderDetail>, message: string) => {
    setBusy(true);
    setError(null);
    try {
      const updated = await action();
      setOrder(updated);
      setDialog(null);
      setConfirm(null);
      setComment("");
      setToast(message);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const approve = () => run(() => muelleApi.approveOrder(id, comment.trim() || undefined), t("orders.detail.signed"));
  const reject = () => run(() => muelleApi.rejectOrder(id, comment.trim()), t("orders.detail.rejected"));
  const fulfill = () =>
    run(() => muelleApi.fulfillOrder(id, purchaseOrderNumber.trim(), comment.trim() || undefined), t("orders.detail.fulfilled"));
  const cancel = () => run(() => muelleApi.cancelOrder(id), t("orders.detail.cancelled"));

  if (!order) {
    return (
      <AppPage
        noPadding
        className={MUELLE_PAGE_CLASS}
        title={t("orders.title")}
        icon={<FaFileAlt size={20} />}
      >
        {error ? (
          <ITAlert variant="error">{error}</ITAlert>
        ) : (
          <ITText className="text-[12px] text-slate-400">{t("common:actions.loading")}</ITText>
        )}
      </AppPage>
    );
  }

  const currentStep = CURRENT_STEP[order.status] ?? null;
  const latestOf = (step: string) => latestSignature(order.signatures, step);

  return (
    <AppPage
      noPadding
      className={MUELLE_PAGE_CLASS}
      title={`${order.folio} · ${order.firstProduct}`}
      description={`${order.departmentName} · ${order.requesterName}`}
      icon={<FaFileAlt size={20} />}
    >
      <ITFlex direction="column" gap={4}>
        <StickyActions>
          <ITButton
            variant="outlined"
            color="secondary"
            icon={<FaArrowLeft size={11} />}
            label={t("common:actions.back")}
            onClick={() => goBack("/muelle/purchase-orders")}
          />
          <ITButton
            variant="outlined"
            color="secondary"
            icon={<FaPrint size={11} />}
            label={t("orders.detail.print")}
            onClick={() => navigate(`/muelle/purchase-orders/${order.id}/print`)}
          />
          {order.canSign && (
            <>
              <ITButton
                variant="outlined"
                color="danger"
                icon={<FaTimes size={11} />}
                label={t("orders.detail.reject")}
                onClick={() => {
                  setComment("");
                  setDialog("reject");
                }}
                disabled={busy}
              />
              <ITButton
                variant="filled"
                color="primary"
                icon={<FaCheck size={11} />}
                label={t("orders.detail.approve")}
                onClick={() => {
                  setComment("");
                  setDialog("approve");
                }}
                disabled={busy}
              />
            </>
          )}
          {order.canFulfill && (
            <ITButton
              variant="filled"
              color="primary"
              icon={<FaTruck size={11} />}
              label={t("orders.detail.fulfill")}
              onClick={() => setConfirm("fulfill")}
              disabled={busy}
            />
          )}
          {order.canConfirmReceipt && (
            <ITButton
              variant="filled"
              color="primary"
              icon={<FaCheck size={11} />}
              label={t("orders.detail.confirmReceipt")}
              onClick={() => void run(() => muelleApi.confirmReceipt(id), t("orders.detail.receiptDone"))}
              disabled={busy}
            />
          )}
          {order.canCancel && (
            <ITButton
              variant="outlined"
              color="danger"
              icon={<FaTimes size={11} />}
              label={t("orders.detail.cancel")}
              onClick={() => setConfirm("cancel")}
              disabled={busy}
            />
          )}
        </StickyActions>

        {error && (
          <ITAlert variant="error" dismissible onDismiss={() => setError(null)}>
            {error}
          </ITAlert>
        )}

        <PurchaseQuotesPanel order={order} onChange={setOrder} />

        <PanelCard>
          <ITFlex justify="between" align="start" gap={3} wrap="wrap" className="mb-3">
            <ITFlex gap={2} wrap="wrap">
              <MuelleStatusBadge status={order.status} />
              <MuellePriorityBadge priority={order.priority} />
              <ITText className="text-[11px] text-slate-500">
                {tr(`expenseType.${order.expenseType}`)}
              </ITText>
            </ITFlex>
            <ITText className="text-[18px] font-bold text-slate-800">
              {money(order.total, i18n.language)}
            </ITText>
          </ITFlex>

          <div className={FIELD_GRID}>
            <Field label={t("orders.detail.requester")} value={order.requesterName} />
            <Field label={t("orders.detail.area")} value={order.departmentName} />
            <Field label={t("orders.detail.date")} value={formatDate(order.createdAt, i18n.language)} />
            <Field
              label={t("orders.detail.requiredDate")}
              value={formatDate(order.requiredDate, i18n.language)}
            />
            <Field label={t("orders.detail.costCenter")} value={order.costCenter ?? "—"} />
            <Field
              label={t("orders.detail.budget")}
              value={money(order.budget, i18n.language)}
            />
            <Field label={t("orders.detail.supplier")} value={order.supplier ?? "—"} />
            <Field label={t("orders.detail.ticketRef")} value={order.ticketRef ?? "—"} />
            {order.quotation && (
              <Field
                label={t("orders.detail.quotation")}
                value={
                  <button
                    type="button"
                    onClick={() => navigate(`/muelle/quotations/${order.quotation!.id}`)}
                    className="cursor-pointer font-semibold text-[color:var(--color-primary)]! hover:underline"
                  >
                    {order.quotation.folio}
                  </button>
                }
              />
            )}
          </div>
        </PanelCard>

        <PanelCard title={t("orders.detail.items")}>
          <div className="overflow-x-auto">
            <div className="min-w-[760px]">
              <div className={`${LINE_GRID} border-b border-slate-100 pb-2`}>
                <TH>{t("orders.detail.product")}</TH>
                <TH>{t("orders.detail.sku")}</TH>
                <TH>{t("orders.detail.quantity")}</TH>
                <TH>{t("orders.detail.unit")}</TH>
                <TH right>{t("orders.detail.unitPrice")}</TH>
                <TH right>{t("orders.detail.amount")}</TH>
              </div>
              {order.items.map((item) => (
                <div key={item.id} className={`${LINE_GRID} border-b border-slate-50 py-2`}>
                  <ITText className="text-[13px] font-semibold text-slate-800">{item.product}</ITText>
                  <ITText className="font-mono text-[12px] text-slate-500">{item.sku ?? "—"}</ITText>
                  <ITText className="text-[12px] text-slate-600">{item.quantity}</ITText>
                  <ITText className="text-[12px] text-slate-600">{item.unit}</ITText>
                  <ITText className="text-right text-[12px] text-slate-600">
                    {money(item.unitPrice, i18n.language)}
                  </ITText>
                  <ITText className="text-right text-[12px] font-semibold text-slate-800">
                    {money(item.amount, i18n.language)}
                  </ITText>
                </div>
              ))}
              <ITFlex justify="end" gap={3} className="pt-3">
                <ITText className="text-[12px] font-semibold text-slate-500">
                  {t("orders.detail.total")}
                </ITText>
                <ITText className="text-[14px] font-bold text-slate-800">
                  {money(order.total, i18n.language)}
                </ITText>
              </ITFlex>
            </div>
          </div>
        </PanelCard>

        <ITGrid container columns={12} spacing={4}>
          <ITGrid item xs={12} lg={7}>
            <PanelCard title={t("orders.detail.justification")}>
              <ITText className="whitespace-pre-wrap text-[13px] text-slate-600">
                {order.justification}
              </ITText>
              {order.urgencyReason && (
                <>
                  <ITText className="mt-3 block text-[11px] font-semibold text-slate-400">
                    {t("orders.detail.urgencyReason")}
                  </ITText>
                  <ITText className="text-[13px] text-slate-600">{order.urgencyReason}</ITText>
                </>
              )}
              {order.attachments.length > 0 && (
                <ITFlex direction="column" gap={2} className="mt-4">
                  <ITText className="text-[11px] font-semibold text-slate-400">
                    {t("orders.detail.attachments")}
                  </ITText>
                  {order.attachments.map((attachment) => (
                    <ITButton
                      key={attachment.id}
                      variant="outlined"
                      color="secondary"
                      size="sm"
                      icon={<FaPaperclip size={10} />}
                      label={`${attachment.fileName} · ${formatBytes(attachment.sizeBytes)}`}
                      onClick={() =>
                        setViewing({
                          title: attachment.fileName,
                          fileName: attachment.fileName,
                          load: () => muelleApi.attachmentFile(order.id, attachment.id),
                        })
                      }
                    />
                  ))}
                </ITFlex>
              )}
            </PanelCard>
          </ITGrid>

          <ITGrid item xs={12} lg={5}>
            <PanelCard title={t("orders.detail.signatures")}>
              <ITFlex direction="column" gap={3}>
                {STEPS.map((step) => {
                  const signature = latestOf(step);
                  const pending = !signature && currentStep === step;
                  const label = signature
                    ? `${signature.personName} · ${formatDateTime(signature.createdAt, i18n.language)}`
                    : pending
                      ? t("orders.detail.pendingHere")
                      : "—";
                  return (
                    <ITFlex key={step} direction="column" gap={1} className="rounded-xl bg-slate-50/70 p-3">
                      <ITFlex justify="between" align="center" gap={2} wrap="wrap">
                        <ITText className="text-[12px] font-bold text-slate-700">
                          {tr(`step.${step}`)}
                        </ITText>
                        {signature && (
                          <ITText
                            className={`text-[10px] font-semibold uppercase ${
                              signature.action === "rejected"
                                ? "text-rose-600"
                                : signature.action === "cancelled"
                                  ? "text-slate-500"
                                  : "text-emerald-600"
                            }`}
                          >
                            {tr(`action.${signature.action}`)}
                          </ITText>
                        )}
                        {pending && (
                          <ITText className="text-[10px] font-semibold uppercase text-amber-600">
                            {t("orders.detail.pendingHere")}
                          </ITText>
                        )}
                      </ITFlex>
                      <ITText className="text-[11px] text-slate-500">{label}</ITText>
                      {signature?.comment && (
                        <ITText className="text-[11px] italic text-slate-600">
                          “{signature.comment}”
                        </ITText>
                      )}
                    </ITFlex>
                  );
                })}

                {order.signatures
                  .filter((signature) => signature.step === "fulfilled")
                  .map((signature) => (
                    <ITFlex key={signature.id} direction="column" gap={1} className="rounded-xl bg-emerald-50 p-3">
                      <ITText className="text-[12px] font-bold text-emerald-700">
                        {t("orders.detail.fulfilled")}
                      </ITText>
                      <ITText className="text-[11px] text-emerald-700">
                        {signature.personName} · {formatDateTime(signature.createdAt, i18n.language)}
                      </ITText>
                      {signature.comment && (
                        <ITText className="text-[11px] italic text-emerald-700">
                          “{signature.comment}”
                        </ITText>
                      )}
                    </ITFlex>
                  ))}
              </ITFlex>
            </PanelCard>
          </ITGrid>
        </ITGrid>
      </ITFlex>

      <ITDialog
        isOpen={dialog !== null}
        onClose={() => !busy && setDialog(null)}
        title={dialog === "reject" ? t("orders.detail.rejectTitle") : t("orders.detail.signTitle")}
        className="max-w-lg"
      >
        <ITFlex direction="column" gap={3}>
          <ITText className="text-[12px] text-slate-500">
            {dialog === "reject" ? t("orders.detail.rejectReason") : t("orders.detail.signHint")}
          </ITText>
          <ITTextarea
            name="muelleOrderComment"
            label={t("orders.detail.comment")}
            value={comment}
            rows={3}
            onChange={setComment}
          />
          <ITFlex justify="end" gap={2}>
            <ITButton
              variant="outlined"
              color="secondary"
              label={t("common:actions.cancel")}
              onClick={() => setDialog(null)}
              disabled={busy}
            />
            <ITButton
              variant={dialog === "reject" ? "filled" : "filled"}
              color={dialog === "reject" ? "danger" : "primary"}
              label={dialog === "reject" ? t("orders.detail.reject") : t("orders.detail.approve")}
              disabled={busy || (dialog === "reject" && !comment.trim())}
              onClick={() => void (dialog === "reject" ? reject() : approve())}
            />
          </ITFlex>
        </ITFlex>
      </ITDialog>

      <ConfirmDialog
        isOpen={confirm !== null}
        onClose={() => setConfirm(null)}
        onConfirm={() => void (confirm === "fulfill" ? fulfill() : cancel())}
        title={confirm === "fulfill" ? t("orders.detail.fulfill") : t("orders.detail.cancelTitle")}
        message={
          confirm === "fulfill" ? (
            <ITFlex direction="column" gap={2}>
              <span>{t("orders.detail.confirmFulfill", { folio: order.folio })}</span>
              <ITInput
                name="purchaseOrderNumber"
                label="Nº de orden de compra"
                value={purchaseOrderNumber}
                onChange={(event) => setPurchaseOrderNumber(event.target.value)}
                placeholder="OC-2026-0007"
              />
            </ITFlex>
          ) : (
            t("orders.detail.cancelHint")
          )
        }
        confirmLabel={
          confirm === "fulfill" ? t("orders.detail.fulfill") : t("orders.detail.cancel")
        }
        cancelLabel={t("common:actions.cancel")}
        variant={confirm === "cancel" ? "danger" : "primary"}
      />

      {toast && <ITToast message={toast} type="success" onClose={() => setToast(null)} />}
      <MuelleFileViewer file={viewing} onClose={() => setViewing(null)} />
    </AppPage>
  );
}

function Field({ label, value }: { label: string; value: ReactNode }) {
  return (
    <ITFlex direction="column" gap={0}>
      <ITText className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
        {label}
      </ITText>
      <ITText className="text-[12px] font-semibold text-slate-700">{value}</ITText>
    </ITFlex>
  );
}

function TH({ children, right }: { children: React.ReactNode; right?: boolean }) {
  return (
    <ITText
      className={`text-[11px] font-semibold text-slate-400 ${right ? "text-right" : ""}`}
    >
      {children}
    </ITText>
  );
}
