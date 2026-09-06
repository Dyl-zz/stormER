import { useQuery } from "@tanstack/react-query";

import { getDocument, listDocuments, listNodeTypes } from "./queries";

export function useDocuments(after?: string | null) {
  return useQuery({
    queryKey: ["documents", { after }],
    queryFn: () => listDocuments(after),
  });
}

export function useDocument(documentId: string | undefined) {
  return useQuery({
    queryKey: ["document", documentId],
    queryFn: () => getDocument(documentId!),
    enabled: Boolean(documentId),
    refetchInterval: (query) => {
      const canvas = query.state.data;
      const hasInFlight = canvas?.branches.some((branch) =>
        branch.nodes.some((node) => node.in_flight !== null),
      );
      return hasInFlight ? 2_000 : false;
    },
  });
}

export function useNodeTypes() {
  return useQuery({
    queryKey: ["node-types"],
    queryFn: listNodeTypes,
    staleTime: 60_000,
  });
}
