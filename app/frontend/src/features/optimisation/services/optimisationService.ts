import axios from "@/lib/axios";

import type { AdoptSupported, CaseRequest, CheckResult, EstimateRequest, EstimateResult } from "../types";

interface ApiResponse<T> {
  success: boolean;
  data: T;
}

// estimate can take minutes until the precomputed table is there
const ESTIMATE_TIMEOUT_MS = 5 * 60 * 1000;

export const optimisationService = {
  // nodes the estimate can use, the rest stays greyed out
  async getSupported(): Promise<AdoptSupported> {
    const { data } = await axios.get<ApiResponse<AdoptSupported>>("/co2-nodes/adopt-supported");
    return data.data;
  },

  async check(request: CaseRequest): Promise<CheckResult> {
    const { data } = await axios.post<ApiResponse<CheckResult>>("/optimisation/check", request);
    return data.data;
  },

  async estimate(request: EstimateRequest): Promise<EstimateResult> {
    const { data } = await axios.post<ApiResponse<EstimateResult>>("/optimisation/estimate", request, {
      timeout: ESTIMATE_TIMEOUT_MS,
    });
    return data.data;
  },
};
