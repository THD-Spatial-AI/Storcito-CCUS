import { useEffect, useState, type FC } from "react";
import { useMutation } from "@tanstack/react-query";
import { CheckCircle2, Loader2, Play, TrendingDown, XCircle } from "lucide-react";
import { Button } from "@spatialhub/ui";
import { useTranslation } from "@/i18n";
import { cn } from "@/lib/utils";

import {
  optimisationError,
  optimisationService,
  useEstimateStore,
  type EstimatePoint,
  type EstimateRequest,
  type RenewableShare,
} from "@/features/optimisation";

import { chipClass } from "./chip";
import { useEstimateCase } from "./useEstimateCase";

const SHARES: RenewableShare[] = [0.5, 0.8, 1];

// seconds since the run started, so a long wait doesn't look frozen
const useElapsed = (running: boolean) => {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (!running) return;
    setSeconds(0);
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [running]);
  return seconds;
};

export const useEuro = () => {
  const { i18n } = useTranslation();
  const format = new Intl.NumberFormat(i18n.language, {
    style: "currency",
    currency: "EUR",
    notation: "compact",
    maximumFractionDigits: 2,
  });
  return (value: number) => format.format(value);
};

/** Point 1 or 3 with its verdict, carbon included. */
const VerdictCard: FC<{ point: EstimatePoint }> = ({ point }) => {
  const { t } = useTranslation();
  const euro = useEuro();
  const pays = point.verdict.capture_pays;
  const amount = euro(Math.abs(point.verdict.net_benefit_eur));

  return (
    <div
      className={cn(
        "space-y-2 rounded-xl border p-3",
        pays ? "border-primary/40 bg-primary/5" : "border-amber-500/40 bg-amber-500/5",
      )}
    >
      <p className="text-xs font-semibold text-foreground">
        {point.point === 1
          ? t("configurator.estimate.run.point1", "Lowest cost")
          : t("configurator.estimate.run.point3", "Lowest emissions")}
      </p>
      <p className="flex items-start gap-2 text-sm text-foreground">
        {pays ? (
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
        ) : (
          <TrendingDown className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden />
        )}
        {pays
          ? t("configurator.estimate.run.pays", { amount, defaultValue: "Capture pays: {{amount}} a year cheaper" })
          : t("configurator.estimate.run.doesNotPay", {
              amount,
              defaultValue: "Capture doesn't pay: {{amount}} a year more",
            })}
      </p>
      <p className="text-[11px] text-muted-foreground">
        {t("configurator.estimate.run.totals", {
          withCapture: euro(point.verdict.total_with_capture_eur),
          baseline: euro(point.verdict.total_baseline_eur),
          defaultValue: "{{withCapture}} with capture against {{baseline}} without",
        })}
      </p>
    </div>
  );
};

/** Share, run button and the verdict of both points. */
export const EstimateRun: FC = () => {
  const { t } = useTranslation();
  const { request, missing, renewableShare } = useEstimateCase();
  const setRenewableShare = useEstimateStore((state) => state.setRenewableShare);
  const run = useMutation({ mutationFn: optimisationService.estimate });
  const elapsed = useElapsed(run.isPending);

  const body: EstimateRequest | null = request ? { ...request, renewable_share: renewableShare } : null;
  // like the check, only show what belongs to the case on screen
  const current = run.variables && JSON.stringify(run.variables) === JSON.stringify(body);
  const result = current ? run.data?.estimate : undefined;

  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <p className="text-xs font-medium text-foreground">
          {t("configurator.estimate.run.share", "Electricity from own PV, wind and battery")}
        </p>
        <div className="flex gap-1.5">
          {SHARES.map((share) => (
            <button
              key={share}
              type="button"
              aria-pressed={renewableShare === share}
              onClick={() => setRenewableShare(share)}
              className={chipClass(renewableShare === share)}
            >
              {Math.round(share * 100)} %
            </button>
          ))}
        </div>
      </div>

      <Button
        type="button"
        size="sm"
        disabled={!body || !!missing || run.isPending}
        onClick={() => body && run.mutate(body)}
      >
        {run.isPending ? (
          <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
        ) : (
          <Play className="mr-2 h-4 w-4" aria-hidden />
        )}
        {t("configurator.estimate.run.button", "Run the estimate")}
      </Button>
      {missing && <p className="text-xs text-muted-foreground">{t(missing.key, missing.fallback)}</p>}

      {run.isPending && (
        <p className="text-xs text-muted-foreground" aria-live="polite">
          {t("configurator.estimate.run.running", {
            seconds: elapsed,
            defaultValue: "Running for {{seconds}} s. Bigger cases can take a few minutes.",
          })}
        </p>
      )}

      {current && run.isError && (
        <p className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-xs text-destructive">
          <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
          {optimisationError(run.error, t("configurator.estimate.run.failed", "The estimate failed."))}
        </p>
      )}

      {result && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2" aria-live="polite">
          {result.points.map((point) => (
            <VerdictCard key={point.point} point={point} />
          ))}
        </div>
      )}
    </div>
  );
};
