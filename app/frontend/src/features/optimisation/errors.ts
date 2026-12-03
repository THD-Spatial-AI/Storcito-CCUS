// the backend sends {error}, and from AdOpT that can be a string, a check report or fastapi's list
export const optimisationError = (error: unknown, fallback: string): string => {
  const payload = (error as { response?: { data?: { error?: unknown } } })?.response?.data?.error;
  if (typeof payload === "string") return payload;
  if (Array.isArray(payload)) {
    return payload.map((item) => (item as { msg?: string })?.msg ?? String(item)).join("; ");
  }
  const problems = (payload as { problems?: string[] } | undefined)?.problems;
  if (problems?.length) return problems.join("; ");
  return error instanceof Error && !payload ? error.message : fallback;
};
