import type { FC } from "react";
import { Lock } from "lucide-react";
import { useTranslation } from "@/i18n";
import { useAuth } from "@/providers/auth-provider";
import { hasMinimumAccessLevel } from "@/utils/access-level";
import { useEstimateStore } from "@/features/optimisation";

import { LayerShell } from "./shared/LayerShell";
import { QuestionSection } from "../wizard";
import { CaseTypePicker } from "./estimate/CaseTypePicker";
import { SitePicker } from "./estimate/SitePicker";
import { RegionPicker } from "./estimate/RegionPicker";
import { CaseOptionsForm } from "./estimate/CaseOptionsForm";
import { CaseCheck } from "./estimate/CaseCheck";
import { EstimateRun } from "./estimate/EstimateRun";
import type { ConfiguratorContext } from "./types";

/** Quick AdOpT estimate step. */
export const Layer5Estimate: FC<{ ctx: ConfiguratorContext }> = ({ ctx }) => {
  const { t } = useTranslation();
  const { user } = useAuth();
  // backend only lets experts in for now
  const isExpert = hasMinimumAccessLevel(user?.access_level, "expert");
  const application = useEstimateStore((state) => state.application);

  const sitesHint: Record<string, string> = {
    existing_projects: t("configurator.estimate.sites.hintExisting", "Pick at least one emitter and one sink."),
    point_to_point: t("configurator.estimate.sites.hintPointToPoint", "Pick one emitter and one sink."),
    find_partners: t(
      "configurator.estimate.sites.hintFindPartners",
      "Pick one site. For an emitter AdOpT looks for sinks, for a sink it looks for emitters.",
    ),
  };

  return (
    <LayerShell
      purpose={t(
        "configurator.estimate.purpose",
        "A screening estimate with AdOpT-NET0: every emitter captures all its CO₂ and the demand is flat over the year.",
      )}
      nextStepHint={t("configurator.estimate.nextStepHint", "Next we'll do a final review before saving.")}
    >
      {isExpert ? (
        <div className="space-y-6">
          <QuestionSection
            compact
            index={1}
            title={t("configurator.estimate.typeQuestion", "What do you want to estimate?")}
            description={t("configurator.estimate.typeInfo", "Each type uses your sites in a different way.")}
          >
            <CaseTypePicker />
          </QuestionSection>
          {application && application !== "region" && (
            <QuestionSection
              compact
              index={2}
              title={t("configurator.estimate.sites.question", "Which sites?")}
              description={sitesHint[application]}
            >
              <SitePicker selectedNodeIds={ctx.state.selectedNodeIds} application={application} />
            </QuestionSection>
          )}
          {application === "region" && (
            <QuestionSection
              compact
              index={2}
              title={t("configurator.estimate.region.question", "Which region?")}
              description={t(
                "configurator.estimate.region.info",
                "AdOpT takes every emitter in these regions, so the sites from step 2 only help to find the codes.",
              )}
            >
              <RegionPicker selectedNodeIds={ctx.state.selectedNodeIds} />
            </QuestionSection>
          )}
          {application && (
            <QuestionSection
              compact
              index={3}
              title={t("configurator.estimate.options.question", "Any options?")}
              description={t("configurator.estimate.options.info", "Left as they are, the model defaults are used.")}
            >
              <CaseOptionsForm application={application} />
            </QuestionSection>
          )}
          {application && (
            <QuestionSection
              compact
              index={4}
              title={t("configurator.estimate.check.question", "Does it work?")}
              description={t(
                "configurator.estimate.check.info",
                "AdOpT checks the sites and connections. It takes a second, not the full estimate.",
              )}
            >
              <CaseCheck />
            </QuestionSection>
          )}
          {application && (
            <QuestionSection
              compact
              index={5}
              title={t("configurator.estimate.run.question", "Does capture pay?")}
              description={t(
                "configurator.estimate.run.info",
                "Screening estimate: every emitter captures all it can, demand is flat, carbon is counted on both sides.",
              )}
            >
              <EstimateRun />
            </QuestionSection>
          )}
        </div>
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
