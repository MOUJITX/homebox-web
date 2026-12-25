import axios from "@/api/axios";
import type { Page } from "@/api/goods";

export const TRIP_TYPES = ["TRAIN", "FLIGHT", "OTHER"] as const;
export type TripType = (typeof TRIP_TYPES)[number];

export type TicketElementType =
  | "text"
  | "qrcode"
  | "barcode"
  | "badges"
  | "divider"
  | "rect"
  | "arrow"
  | "image";

export interface TicketCustomField {
  key: string;
  label: string;
  placeholder?: string;
  inputType?: "input" | "preset";
  options?: string[];
}

export interface TicketBackgroundConfig {
  type: "solid" | "gradient" | "image";
  color?: string;
  gradientFrom?: string;
  gradientTo?: string;
  gradientAngle?: number;
  borderColor?: string;
  borderRadius?: number;
}

export interface TicketElement {
  id: string;
  type: TicketElementType;
  label?: string;
  x: number;
  y: number;
  w: number;
  h: number;
  binding?: string;
  fontSize?: number;
  fontWeight?: "normal" | "semibold" | "bold";
  fontFamily?: "sans" | "serif" | "mono";
  lineHeight?: number;
  color?: string;
  align?: "left" | "center" | "right";
  rotation?: number;
  maxLines?: number;
  backgroundColor?: string;
  borderColor?: string;
  borderRadius?: number;
  borderStyle?: "none" | "solid" | "dashed" | "dotted";
  borderWidth?: number;
  borderDashArray?: string;
  padding?: number;
  dashed?: boolean;
  orientation?: "horizontal" | "vertical";
  imageUrl?: string;
  imageFileId?: number;
  objectFit?: "contain" | "cover" | "fill";
  opacity?: number;
}

export interface TicketLayoutConfig {
  version: number;
  baseWidth: number;
  background: TicketBackgroundConfig;
  customFields?: TicketCustomField[];
  elements: TicketElement[];
}

export interface TicketTemplate {
  id: number;
  templateKey: string | null;
  name: string;
  tripType: TripType;
  builtIn: boolean;
  isDefault: boolean;
  aspectRatio: number;
  backgroundColor: string | null;
  backgroundFileId: number | null;
  backgroundUrl: string | null;
  layoutConfig: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TripPicture {
  id: number;
  fileId: number;
  originalFilename: string;
  contentType: string;
  fileSize: number;
  url: string;
}

export interface TripAttachment {
  id: number;
  fileId: number;
  originalFilename: string;
  contentType: string;
  fileSize: number;
  url: string;
}

export interface TripInvoice {
  id: number;
  invoiceId: number;
  invoiceNumber: string | null;
  invoiceDate: string | null;
  invoiceType: string | null;
  invoiceStatus: string | null;
  totalAmount: number | null;
  sellerName: string | null;
}

export interface TripRecord {
  id: number;
  tripType: TripType;
  templateId: number | null;
  templateName: string | null;
  templateKey: string | null;
  departurePlace: string;
  departureCode: string | null;
  arrivalPlace: string;
  arrivalCode: string | null;
  departureTime: string;
  arrivalTime: string | null;
  carrierNumber: string | null;
  carrierName: string | null;
  seatClass: string | null;
  seatNumber: string | null;
  passengerName: string | null;
  passengerIdNo: string | null;
  price: number | null;
  ticketNumber: string | null;
  remark: string | null;
  extraData: string | null;
  pictureCount: number;
  attachmentCount: number;
  invoiceCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface TripDetail {
  id: number;
  tripType: TripType;
  template: TicketTemplate | null;
  departurePlace: string;
  departureCode: string | null;
  arrivalPlace: string;
  arrivalCode: string | null;
  departureTime: string;
  arrivalTime: string | null;
  carrierNumber: string | null;
  carrierName: string | null;
  seatClass: string | null;
  seatNumber: string | null;
  passengerName: string | null;
  passengerIdNo: string | null;
  price: number | null;
  ticketNumber: string | null;
  remark: string | null;
  extraData: string | null;
  pictures: TripPicture[];
  attachments: TripAttachment[];
  invoices: TripInvoice[];
  createdAt: string;
  updatedAt: string;
}

export interface TripSuggestions {
  places: { name: string; code: string | null }[];
  passengers: { name: string; idNo: string | null }[];
  carriers: string[];
  checkings: string[];
  seatClasses?: string[];
  extraFields?: Record<string, string[]>;
}

export interface TripSummary {
  totalCount: number;
  trainCount: number;
  flightCount: number;
  otherCount: number;
  totalPrice: number;
}

export interface TripParseResult {
  tripType: TripType | null;
  suggestedTemplateId: number | null;
  departurePlace: string | null;
  departureCode: string | null;
  arrivalPlace: string | null;
  arrivalCode: string | null;
  departureTime: string | null;
  arrivalTime: string | null;
  carrierNumber: string | null;
  carrierName: string | null;
  seatClass: string | null;
  seatNumber: string | null;
  passengerName: string | null;
  passengerIdNo: string | null;
  price: number | null;
  ticketNumber: string | null;
  remark: string | null;
  extraData: string | null;
  sourceInvoiceId: number | null;
  pictureFileId?: number | null;
  pictureUrl?: string | null;
  pictureOriginalFilename?: string | null;
  parseError?: string | null;
}

export interface TripListParams {
  search?: string;
  tripType?: TripType;
  passengerName?: string;
  year?: number;
  page?: number;
  size?: number;
  sortBy?: string;
  sortDir?: "asc" | "desc";
}

export interface CreateTripPayload {
  tripType: TripType;
  templateId?: number | null;
  departurePlace: string;
  departureCode?: string | null;
  arrivalPlace: string;
  arrivalCode?: string | null;
  departureTime: string;
  arrivalTime?: string | null;
  carrierNumber?: string | null;
  carrierName?: string | null;
  seatClass?: string | null;
  seatNumber?: string | null;
  passengerName?: string | null;
  passengerIdNo?: string | null;
  price?: number | null;
  ticketNumber?: string | null;
  remark?: string | null;
  extraData?: string | null;
  invoiceId?: number | null;
  pictureFileIds?: number[];
}

export type UpdateTripPayload = Partial<Omit<CreateTripPayload, "invoiceId" | "pictureFileIds">>;

export interface CreateTicketTemplatePayload {
  name: string;
  tripType: TripType;
  aspectRatio?: number;
  backgroundColor?: string | null;
  backgroundFileId?: number | null;
  layoutConfig: string;
  description?: string | null;
  isDefault?: boolean;
}

export interface UpdateTicketTemplatePayload extends Partial<CreateTicketTemplatePayload> {
  clearBackgroundFile?: boolean;
}

export const getTrips = (params: TripListParams = {}) =>
  axios.get<Page<TripRecord>>("/trips", { params });

export const getTripById = (id: number) =>
  axios.get<TripDetail>(`/trips/${id}`);

export const createTrip = (data: CreateTripPayload) =>
  axios.post<TripDetail>("/trips", data);

export const updateTrip = (id: number, data: UpdateTripPayload) =>
  axios.put<TripDetail>(`/trips/${id}`, data);

export const deleteTrip = (id: number) => axios.delete(`/trips/${id}`);

export const getTripSummary = (
  params: Omit<TripListParams, "page" | "size" | "sortBy" | "sortDir"> = {},
) => axios.get<TripSummary>("/trips/summary", { params });

export const getTripSuggestions = (tripType?: TripType) =>
  axios.get<TripSuggestions>("/trips/suggestions", {
    params: tripType ? { tripType } : undefined,
  });

export const getTripPassengerNames = () =>
  axios.get<string[]>("/trips/passenger-names");

export const parseTripFile = (file: File) => {
  const formData = new FormData();
  formData.append("file", file);
  return axios.post<TripParseResult>("/trips/parse", formData);
};

export const parseTripText = (text: string) =>
  axios.post<TripParseResult>("/trips/parse-text", { text });

export const parseTripFromInvoice = (invoiceId: number) =>
  axios.post<TripParseResult>(`/trips/parse-invoice/${invoiceId}`);

export const syncTripPictures = (tripId: number, fileIds: number[]) =>
  axios.put<TripPicture[]>(`/trips/${tripId}/pictures`, { fileIds });

export const syncTripAttachments = (tripId: number, fileIds: number[]) =>
  axios.put<TripAttachment[]>(`/trips/${tripId}/attachments`, { fileIds });

export const bindTripInvoice = (tripId: number, invoiceId: number) =>
  axios.post(`/trips/${tripId}/invoices/${invoiceId}`);

export const unbindTripInvoice = (tripId: number, invoiceId: number) =>
  axios.delete(`/trips/${tripId}/invoices/${invoiceId}`);

export const getTicketTemplates = (tripType?: TripType) =>
  axios.get<TicketTemplate[]>("/ticket-templates", {
    params: tripType ? { tripType } : undefined,
  });

export const createTicketTemplate = (data: CreateTicketTemplatePayload) =>
  axios.post<TicketTemplate>("/ticket-templates", data);

export const updateTicketTemplate = (
  id: number,
  data: UpdateTicketTemplatePayload,
) => axios.put<TicketTemplate>(`/ticket-templates/${id}`, data);

export const duplicateTicketTemplate = (id: number, name?: string) =>
  axios.post<TicketTemplate>(
    `/ticket-templates/${id}/duplicate`,
    name ? { name } : {},
  );

export const setDefaultTicketTemplate = (id: number) =>
  axios.post<TicketTemplate>(`/ticket-templates/${id}/default`);

export const resetTicketTemplate = (id: number) =>
  axios.post<TicketTemplate>(`/ticket-templates/${id}/reset`);

export const deleteTicketTemplate = (id: number) =>
  axios.delete(`/ticket-templates/${id}`);
