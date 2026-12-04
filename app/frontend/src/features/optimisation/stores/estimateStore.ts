import { create } from "zustand";

import type { CaseApplication, CaseOptions, CaseRequest, NutsLevel, RenewableShare } from "../types";

// kept in a store so going back and forth in the wizard doesn't lose it
interface EstimateStore {
  application: CaseApplication | null;
  /** Picked from the step 2 selection. */
  siteIds: number[];
  nutsLevel: NutsLevel;
  nutsCodes: string[];
  options: CaseOptions;
  renewableShare: RenewableShare;
  setApplication: (application: CaseApplication) => void;
  setSiteIds: (ids: number[]) => void;
  setNutsLevel: (level: NutsLevel) => void;
  setNutsCodes: (codes: string[]) => void;
  setOptions: (options: CaseOptions) => void;
  setRenewableShare: (share: RenewableShare) => void;
  reset: () => void;
}

const INITIAL = {
  application: null,
  siteIds: [],
  nutsLevel: "nuts2" as NutsLevel,
  nutsCodes: [],
  options: {},
  renewableShare: 0.8 as RenewableShare,
};

export const useEstimateStore = create<EstimateStore>()((set) => ({
  ...INITIAL,
  // options differ per type, so start clean when it changes
  setApplication: (application) =>
    set((state) => (state.application === application ? state : { application, siteIds: [], options: {} })),
  setSiteIds: (siteIds) => set({ siteIds }),
  setNutsLevel: (nutsLevel) => set({ nutsLevel, nutsCodes: [] }),
  setNutsCodes: (nutsCodes) => set({ nutsCodes }),
  setOptions: (options) => set({ options }),
  setRenewableShare: (renewableShare) => set({ renewableShare }),
  reset: () => set(INITIAL),
}));

// what the backend wants, null until a type is picked
export const caseRequestOf = (state: EstimateStore): CaseRequest | null => {
  if (!state.application) return null;
  if (state.application === "region") {
    return {
      application: "region",
      region: { nuts_level: state.nutsLevel, nuts_codes: state.nutsCodes },
      options: state.options,
    };
  }
  return { application: state.application, node_ids: state.siteIds, options: state.options };
};
