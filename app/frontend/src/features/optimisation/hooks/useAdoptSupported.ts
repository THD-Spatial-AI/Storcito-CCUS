import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

import { optimisationService } from "../services/optimisationService";

// backend caches it 10 min too
export const useAdoptSupported = (enabled = true) => {
  const query = useQuery({
    queryKey: ["adopt-supported"],
    queryFn: () => optimisationService.getSupported(),
    staleTime: 10 * 60 * 1000,
    retry: 1,
    enabled,
  });
  const ids = useMemo(() => new Set(query.data?.node_ids ?? []), [query.data]);
  return { ...query, supportedIds: ids };
};
