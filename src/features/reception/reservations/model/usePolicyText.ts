import { useTranslation } from "react-i18next";
import type { PolicySummary } from "./types";

/** Frase en lenguaje claro de lo que hace una política de cancelación. */
export const usePolicyText = () => {
  const { t } = useTranslation("reception");
  return (policy: PolicySummary): string => {
    const parts: string[] = [];
    if (policy.freeCancellationHours === null) {
      parts.push(t("policyText.nonRefundable", { nights: policy.penaltyNights }));
    } else {
      parts.push(
        t("policyText.window", {
          hours: policy.freeCancellationHours,
          percent: policy.refundPercent,
        })
      );
      parts.push(t("policyText.late", { nights: policy.penaltyNights }));
    }
    parts.push(t("policyText.noShow", { nights: policy.noShowNights }));
    return parts.join(" ");
  };
};
