import { useMemo, type FC } from "react";
import { useMutation } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, Loader2, XCircle } from "lucide-react";
import { Button } from "@spatialhub/ui";
import { useTranslation } from "@/i18n";

import { useNodesQuery } from "@/features/co2-nodes";
import { caseRequestOf, optimisationError, optimisationService, useEstimateStore } from "@/features/optimisation";

import { missingPick } from "./readiness";

/** Asks AdOpT if the case can run. */
export const CaseCheck: FC = () => {
  const { t } = useTranslation();
  const state = useEstimateStore();
  const request = useMemo(() => caseRequestOf(state), [state]);
  const check = useMutation({ mutationFn: optimisationService.check });
  const { data: catalogue } = useNodesQuery();

  // don't send a case the backend would refuse anyway, say what's missing instead
  const missing = useMemo(() => {
    if (!state.application) return null;
    const picked = (catalogue ?? []).filter((node) => state.siteIds.includes(node.id));
    return missingPick(state.application, picked, state.nutsCodes);
  }, [catalogue, state.application, state.siteIds, state.nutsCodes]);

  // a result is only shown for the case it was made for
  const key = JSON.stringify(request);
  const current = check.variables && JSON.stringify(check.variables) === key;
  const report = current ? check.data?.report : undefined;

  return (
    <div className="space-y-3">
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={!request || !!missing || check.isPending}
        onClick={() => request && check.mutate(request)}
      >
        {check.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />}
        {t("configurator.estimate.check.button", "Check the case")}
      </Button>
      {missing && <p className="text-xs text-muted-foreground">{t(missing.key, missing.fallback)}</p>}

      {current && check.isError && (
        <p className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-xs text-destructive">
          <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
          {optimisationError(check.error, t("configurator.estimate.check.failed", "The check failed."))}
        </p>
      )}

      {report && (
        <div className="space-y-2 rounded-lg border border-border bg-card p-3 text-xs" aria-live="polite">
          {/* all zeros when the model stopped before building the case */}
          {report.nodes > 0 && (
            <p className="text-muted-foreground">
              {t("configurator.estimate.check.size", {
                emitters: report.emitters,
                sinks: report.sinks,
                connections: report.connections,
                defaultValue: "Emitters: {{emitters}} · Sinks: {{sinks}} · Connections: {{connections}}",
              })}
            </p>
          )}
          {report.problems.map((problem) => (
            <p key={problem} className="flex items-start gap-2 text-destructive">
              <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
              {problem}
            </p>
          ))}
          {report.warnings.map((warning) => (
            <p key={warning} className="flex items-start gap-2 text-amber-700 dark:text-amber-400">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
              {warning}
            </p>
          ))}
          {report.problems.length === 0 && (
            <p className="flex items-center gap-2 text-foreground">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />
              {t("configurator.estimate.check.ok", "The case can be estimated.")}
            </p>
          )}
        </div>
      )}
    </div>
  );
};
