import { cn } from "@/lib/utils";

// toggle chips used across the estimate step
export const chipClass = (active: boolean) =>
  cn(
    "rounded-full border px-2.5 py-1 text-xs font-medium transition-colors duration-150",
    active
      ? "border-primary bg-primary/10 text-primary"
      : "border-border bg-card text-muted-foreground hover:border-muted-foreground/40 hover:text-foreground",
  );
