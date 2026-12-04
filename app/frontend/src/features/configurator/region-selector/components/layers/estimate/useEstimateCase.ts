import { useMemo } from "react";

import { useNodesQuery } from "@/features/co2-nodes";
import { caseRequestOf, useEstimateStore } from "@/features/optimisation";

import { missingPick } from "./readiness";

// the request for the backend plus what's still missing, shared by check and run
export const useEstimateCase = () => {
  const state = useEstimateStore();
  const { data: catalogue } = useNodesQuery();
  const request = useMemo(() => caseRequestOf(state), [state]);

  const missing = useMemo(() => {
    if (!state.application) return null;
    const picked = (catalogue ?? []).filter((node) => state.siteIds.includes(node.id));
    return missingPick(state.application, picked, state.nutsCodes);
  }, [catalogue, state.application, state.siteIds, state.nutsCodes]);

  return { request, missing, renewableShare: state.renewableShare };
};
