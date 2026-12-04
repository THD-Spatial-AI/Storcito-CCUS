import { useMemo } from "react";
import { useTranslation } from "@/i18n";

// numbers in the user's language, euros short (1,2 M €)
export const useFormat = () => {
  const { i18n } = useTranslation();
  return useMemo(() => {
    const euro = new Intl.NumberFormat(i18n.language, {
      style: "currency",
      currency: "EUR",
      notation: "compact",
      maximumFractionDigits: 2,
    });
    const whole = new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 0 });
    const one = new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 1 });
    return {
      euro: (value: number) => euro.format(value),
      whole: (value: number) => whole.format(value),
      one: (value: number) => one.format(value),
    };
  }, [i18n.language]);
};
