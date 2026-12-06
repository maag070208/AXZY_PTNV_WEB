import { ITText } from "@axzydev/axzy_ui_system";
import { useTranslation } from "react-i18next";
import type { PolicySummary } from "../model/types";
import { usePolicyText } from "../model/usePolicyText";

interface Props {
  policy: PolicySummary | null | undefined;
  /** Texto cuando no hay política. */
  emptyLabel?: string;
}

/** Nombre de la política y su explicación en una línea o dos. */
export default function PolicyLine({ policy, emptyLabel }: Props) {
  const { t } = useTranslation("reception");
  const policyText = usePolicyText();
  if (!policy) {
    return (
      <ITText muted className="!text-[11.5px]">
        {emptyLabel ?? t("policyText.none")}
      </ITText>
    );
  }
  return (
    <ITText muted className="!text-[11.5px]">
      <span className="font-semibold text-slate-700">{policy.name}</span> · {policyText(policy)}
    </ITText>
  );
}
