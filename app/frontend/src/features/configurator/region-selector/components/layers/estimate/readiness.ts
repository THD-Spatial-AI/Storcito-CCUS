import { isEmitter, isSink, type CO2Node } from "@/features/co2-nodes";
import type { CaseApplication } from "@/features/optimisation";

// same hints as the site question, so the user sees what is still missing
const HINTS: Record<CaseApplication, { key: string; fallback: string }> = {
  existing_projects: {
    key: "configurator.estimate.sites.hintExisting",
    fallback: "Pick at least one emitter and one sink.",
  },
  point_to_point: { key: "configurator.estimate.sites.hintPointToPoint", fallback: "Pick one emitter and one sink." },
  find_partners: {
    key: "configurator.estimate.sites.hintFindPartners",
    fallback: "Pick one site. For an emitter AdOpT looks for sinks, for a sink it looks for emitters.",
  },
  region: { key: "configurator.estimate.region.hintPick", fallback: "Pick at least one region." },
};

/** What is still missing before the case can go to AdOpT, null when nothing. */
export const missingPick = (
  application: CaseApplication,
  picked: CO2Node[],
  nutsCodes: string[],
): { key: string; fallback: string } | null => {
  const emitters = picked.filter(isEmitter).length;
  const sinks = picked.filter(isSink).length;
  const ok = {
    existing_projects: emitters >= 1 && sinks >= 1,
    point_to_point: emitters === 1 && sinks === 1,
    find_partners: picked.length === 1,
    region: nutsCodes.length > 0,
  }[application];
  return ok ? null : HINTS[application];
};
