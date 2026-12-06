import { useEffect, useState } from "react";
import { ITAlert, ITButton, ITFlex, ITGrid, ITInputNumber } from "@axzydev/axzy_ui_system";
import { FaSave } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import { useSuccessToast } from "@app/toast/useSuccessToast";
import { PanelCard } from "@shared/ui/panel-card";
import { receptionApi } from "../api/receptionApi";

/** Ajustes de Recepción: umbral de alerta de ocupación y minutos de apartado de la lista de espera. */
export default function SettingsTab() {
  const { t } = useTranslation("reception");
  const notify = useSuccessToast();
  const [percent, setPercent] = useState<number | null>(null);
  const [minutes, setMinutes] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    receptionApi
      .settings()
      .then((settings) => {
        if (!active) return;
        setPercent(settings.occupancyAlertPercent);
        setMinutes(settings.waitlistHoldMinutes);
      })
      .catch((err: Error) => active && setError(err.message));
    return () => {
      active = false;
    };
  }, []);

  const validation =
    percent === null || percent < 1 || percent > 100
      ? t("settings.validation.percent")
      : minutes === null || minutes < 1 || minutes > 120
        ? t("settings.validation.minutes")
        : null;

  const save = async () => {
    if (validation) {
      setError(validation);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await receptionApi.saveSettings({ occupancyAlertPercent: percent ?? 90, waitlistHoldMinutes: minutes ?? 10 });
      notify(t("settings.saved"));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <PanelCard title={t("settings.title")} description={t("settings.description")}>
      {error && (
        <ITAlert variant="error" dismissible onDismiss={() => setError(null)}>
          {error}
        </ITAlert>
      )}
      <ITGrid container columns={12} spacing={3}>
        <ITGrid item xs={12} md={4}>
          <ITInputNumber name="settingsOccupancy" label={t("settings.occupancyPercent")} decimals={0} min={1} max={100} value={percent} onChange={(v) => setPercent(v ?? null)} />
        </ITGrid>
        <ITGrid item xs={12} md={4}>
          <ITInputNumber name="settingsHoldMinutes" label={t("settings.holdMinutes")} decimals={0} min={1} max={120} value={minutes} onChange={(v) => setMinutes(v ?? null)} />
        </ITGrid>
      </ITGrid>
      <ITFlex justify="end" className="mt-4">
        <ITButton variant="filled" color="primary" icon={<FaSave size={12} />} label={t("settings.save")} disabled={busy} onClick={() => void save()} />
      </ITFlex>
    </PanelCard>
  );
}
