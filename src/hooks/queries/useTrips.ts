import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  bindTripInvoice,
  createTicketTemplate,
  createTrip,
  deleteTicketTemplate,
  deleteTrip,
  duplicateTicketTemplate,
  getTicketTemplates,
  getTripById,
  getTripPassengerNames,
  getTrips,
  getTripSuggestions,
  getTripSummary,
  resetTicketTemplate,
  setDefaultTicketTemplate,
  syncTripAttachments,
  syncTripPictures,
  unbindTripInvoice,
  updateTicketTemplate,
  updateTrip,
  type CreateTicketTemplatePayload,
  type CreateTripPayload,
  type TripListParams,
  type TripType,
  type UpdateTicketTemplatePayload,
  type UpdateTripPayload,
} from "@/api/trips";

export const tripKeys = {
  all: ["trips"] as const,
  lists: () => [...tripKeys.all, "list"] as const,
  list: (params: TripListParams) => [...tripKeys.lists(), params] as const,
  summaries: () => [...tripKeys.all, "summary"] as const,
  summary: (
    params: Omit<TripListParams, "page" | "size" | "sortBy" | "sortDir">,
  ) => [...tripKeys.summaries(), params] as const,
  details: () => [...tripKeys.all, "detail"] as const,
  detail: (id: number) => [...tripKeys.details(), id] as const,
  suggestions: (tripType?: TripType) =>
    [...tripKeys.all, "suggestions", tripType ?? "ALL"] as const,
  passengers: () => [...tripKeys.all, "passengers"] as const,
  templates: (tripType?: TripType) =>
    ["ticket-templates", tripType ?? "ALL"] as const,
};

export const useTrips = (params: TripListParams) =>
  useQuery({
    queryKey: tripKeys.list(params),
    queryFn: async () => (await getTrips(params)).data,
  });

export const useTripSummary = (
  params: Omit<TripListParams, "page" | "size" | "sortBy" | "sortDir">,
) =>
  useQuery({
    queryKey: tripKeys.summary(params),
    queryFn: async () => (await getTripSummary(params)).data,
  });

export const useTripDetail = (id: number | null) =>
  useQuery({
    queryKey: tripKeys.detail(id ?? 0),
    queryFn: async () => (await getTripById(id!)).data,
    enabled: id != null,
  });

export const useTripSuggestions = (tripType?: TripType) =>
  useQuery({
    queryKey: tripKeys.suggestions(tripType),
    queryFn: async () => (await getTripSuggestions(tripType)).data,
  });

export const useTripPassengerNames = () =>
  useQuery({
    queryKey: tripKeys.passengers(),
    queryFn: async () => (await getTripPassengerNames()).data,
  });

export const useTicketTemplates = (tripType?: TripType) =>
  useQuery({
    queryKey: tripKeys.templates(tripType),
    queryFn: async () => (await getTicketTemplates(tripType)).data,
  });

export const useCreateTrip = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateTripPayload) =>
      (await createTrip(payload)).data,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: tripKeys.all });
    },
  });
};

export const useUpdateTrip = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: number; data: UpdateTripPayload }) =>
      (await updateTrip(id, data)).data,
    onSuccess: (_, vars) => {
      void qc.invalidateQueries({ queryKey: tripKeys.lists() });
      void qc.invalidateQueries({ queryKey: tripKeys.summaries() });
      void qc.invalidateQueries({ queryKey: tripKeys.detail(vars.id) });
      void qc.invalidateQueries({ queryKey: tripKeys.passengers() });
      void qc.invalidateQueries({ queryKey: [...tripKeys.all, "suggestions"] });
    },
  });
};

export const useDeleteTrip = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      await deleteTrip(id);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: tripKeys.all });
    },
  });
};

export const useSyncTripPictures = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      tripId,
      fileIds,
    }: {
      tripId: number;
      fileIds: number[];
    }) => (await syncTripPictures(tripId, fileIds)).data,
    onSuccess: (_, vars) => {
      void qc.invalidateQueries({ queryKey: tripKeys.detail(vars.tripId) });
      void qc.invalidateQueries({ queryKey: tripKeys.lists() });
    },
  });
};

export const useSyncTripAttachments = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      tripId,
      fileIds,
    }: {
      tripId: number;
      fileIds: number[];
    }) => (await syncTripAttachments(tripId, fileIds)).data,
    onSuccess: (_, vars) => {
      void qc.invalidateQueries({ queryKey: tripKeys.detail(vars.tripId) });
      void qc.invalidateQueries({ queryKey: tripKeys.lists() });
    },
  });
};

export const useBindTripInvoice = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      tripId,
      invoiceId,
    }: {
      tripId: number;
      invoiceId: number;
    }) => {
      await bindTripInvoice(tripId, invoiceId);
    },
    onSuccess: (_, vars) => {
      void qc.invalidateQueries({ queryKey: tripKeys.detail(vars.tripId) });
      void qc.invalidateQueries({ queryKey: tripKeys.lists() });
    },
  });
};

export const useUnbindTripInvoice = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      tripId,
      invoiceId,
    }: {
      tripId: number;
      invoiceId: number;
    }) => {
      await unbindTripInvoice(tripId, invoiceId);
    },
    onSuccess: (_, vars) => {
      void qc.invalidateQueries({ queryKey: tripKeys.detail(vars.tripId) });
      void qc.invalidateQueries({ queryKey: tripKeys.lists() });
    },
  });
};

export const useCreateTicketTemplate = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateTicketTemplatePayload) =>
      (await createTicketTemplate(payload)).data,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["ticket-templates"] });
    },
  });
};

export const useUpdateTicketTemplate = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      data,
    }: {
      id: number;
      data: UpdateTicketTemplatePayload;
    }) => (await updateTicketTemplate(id, data)).data,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["ticket-templates"] });
      void qc.invalidateQueries({ queryKey: tripKeys.all });
    },
  });
};

export const useDuplicateTicketTemplate = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, name }: { id: number; name?: string }) =>
      (await duplicateTicketTemplate(id, name)).data,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["ticket-templates"] });
    },
  });
};

export const useSetDefaultTicketTemplate = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => (await setDefaultTicketTemplate(id)).data,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["ticket-templates"] });
    },
  });
};

export const useResetTicketTemplate = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => (await resetTicketTemplate(id)).data,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["ticket-templates"] });
      void qc.invalidateQueries({ queryKey: tripKeys.all });
    },
  });
};

export const useDeleteTicketTemplate = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      await deleteTicketTemplate(id);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["ticket-templates"] });
    },
  });
};
