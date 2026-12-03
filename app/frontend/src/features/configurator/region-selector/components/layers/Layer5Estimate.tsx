import type { FC } from "react";
import { Lock } from "lucide-react";
import { useTranslation } from "@/i18n";
import { useAuth } from "@/providers/auth-provider";
import { hasMinimumAccessLevel } from "@/utils/access-level";

import { LayerShell } from "./shared/LayerShell";
import { QuestionSection } from "../wizard";
import { CaseTypePicker } from "./estimate/CaseTypePicker";
import type { ConfiguratorContext } from "./types";

/** Quick AdOpT estimate step. */
export const Layer5Estimate: FC<{ ctx: ConfiguratorContext }> = () => {
  const { t } = useTranslation();
  const { user } = useAuth();
  // backend only lets experts in for now
  const isExpert = hasMinimumAccessLevel(user?.access_level, "expert");

  return (
    <LayerShell
      purpose={t(
        "configurator.estimate.purpose",
        "A screening estimate with AdOpT-NET0: every emitter captures all its CO₂ and the demand is flat over the year.",
      )}
      nextStepHint={t("configurator.estimate.nextStepHint", "Next we'll do a final review before saving.")}
    >
      {isExpert ? (
        <QuestionSection
          compact
          index={1}
          title={t("configurator.estimate.typeQuestion", "What do you want to estimate?")}
          description={t("configurator.estimate.typeInfo", "Each type uses your sites in a different way.")}
        >
          <CaseTypePicker />
        </QuestionSection>
      ) : (
        <div className="flex items-start gap-2 rounded-lg border border-border bg-muted/40 p-3 text-sm text-muted-foreground">
          <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <p>
            {t(
              "configurator.estimate.expertOnly",
              "The estimate is only available for expert users for now. You can go on to the final review.",
            )}
          </p>
        </div>
      )}
    </LayerShell>
  );
};
