import type { FC, ReactNode } from "react";
import { ArrowLeftRight, ListChecks, Map as MapIcon, Radar } from "lucide-react";
import { useTranslation } from "@/i18n";

import { useEstimateStore, type CaseApplication } from "@/features/optimisation";

import { ChoiceCard, ChoiceCardGroup } from "../../wizard";

const TYPES: Array<{ id: CaseApplication; icon: ReactNode; label: string; description: string }> = [
  {
    id: "existing_projects",
    icon: <ListChecks className="h-5 w-5" />,
    label: "Selected sites",
    description: "The emitters and sinks you pick, on existing connections",
  },
  {
    id: "region",
    icon: <MapIcon className="h-5 w-5" />,
    label: "Region",
    description: "Every emitter in a NUTS region and where its CO₂ can go",
  },
  {
    id: "point_to_point",
    icon: <ArrowLeftRight className="h-5 w-5" />,
    label: "Point to point",
    description: "One emitter and one sink",
  },
  {
    id: "find_partners",
    icon: <Radar className="h-5 w-5" />,
    label: "Find partners",
    description: "One site, AdOpT looks for partners around it",
  },
];

/** The four model cases. */
export const CaseTypePicker: FC = () => {
  const { t } = useTranslation();
  const application = useEstimateStore((state) => state.application);
  const setApplication = useEstimateStore((state) => state.setApplication);

  return (
    <ChoiceCardGroup columns={2}>
      {TYPES.map((type) => (
        <ChoiceCard
          key={type.id}
          icon={type.icon}
          label={t(`configurator.estimate.types.${type.id}.label`, type.label)}
          description={t(`configurator.estimate.types.${type.id}.description`, type.description)}
          selected={application === type.id}
          onSelect={() => setApplication(type.id)}
        />
      ))}
    </ChoiceCardGroup>
  );
};
