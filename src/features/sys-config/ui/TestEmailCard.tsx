import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { ITAlert, ITButton, ITCard, ITFlex, ITInput, ITText } from "@axzydev/axzy_ui_system";
import { FaPaperPlane } from "react-icons/fa";
import type { RootState } from "@app/store";
import { sysConfigApi, type TestEmailResult } from "@entities/sys-config";
import { isValidEmail } from "@features/sys-config";

/**
 * Prueba de envío: manda un correo DIRECTO (sin cola) y muestra el resultado
 * real del proveedor, para saber al momento si la configuración funciona.
 */
export default function TestEmailCard() {
  const { t } = useTranslation(["catalog", "common"]);
  const userEmail = useSelector((s: RootState) => s.auth.user?.email) ?? "";
  const [to, setTo] = useState(userEmail);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<TestEmailResult | null>(null);
  const [requestError, setRequestError] = useState<string | null>(null);

  const valid = isValidEmail(to.trim());

  const handleSend = async () => {
    if (!valid || sending) return;
    setSending(true);
    setResult(null);
    setRequestError(null);
    try {
      setResult(await sysConfigApi.sendTestEmail(to.trim()));
    } catch (err) {
      setRequestError(err instanceof Error ? err.message : t("sysConfig.testEmailError"));
    } finally {
      setSending(false);
    }
  };

  return (
    <ITCard
      title={t("sysConfig.testEmailTitle")}
      className="!p-5 border border-slate-200"
      actions={
        <ITFlex justify="end">
          <ITButton variant="filled" color="primary" onClick={handleSend} disabled={!valid || sending}>
            <ITFlex align="center" gap={1}>
              <FaPaperPlane size={11} />
              <ITText className="font-bold text-[11px]">
                {sending ? t("sysConfig.testEmailSending") : t("sysConfig.testEmailSend")}
              </ITText>
            </ITFlex>
          </ITButton>
        </ITFlex>
      }
    >
      <ITInput
        name="testEmailTo"
        label={t("sysConfig.testEmailTo")}
        placeholder="correo@dominio.com"
        value={to}
        onChange={(e) => {
          setTo(e.target.value);
          setResult(null);
        }}
        onKeyDown={(e) => e.key === "Enter" && handleSend()}
      />
      <ITText className="mt-2 block text-[11px] text-slate-500">{t("sysConfig.testEmailHelp")}</ITText>

      {result?.ok && (
        <ITAlert variant={result.dryRun ? "warning" : "success"} className="mt-3">
          {result.dryRun ? t("sysConfig.testEmailDryRun") : t("sysConfig.testEmailOk", { to: to.trim() })}
        </ITAlert>
      )}
      {(result && !result.ok) || requestError ? (
        <ITAlert variant="error" className="mt-3">
          {t("sysConfig.testEmailFailed")} {result?.reason ?? requestError}
        </ITAlert>
      ) : null}
    </ITCard>
  );
}
