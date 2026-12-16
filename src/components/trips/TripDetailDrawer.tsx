import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { EyeIcon, EyeOffIcon, PencilIcon, TrashIcon } from "lucide-react";
import type { TripDetail } from "@/api/trips";
import {
  useBindTripInvoice,
  useDeleteTrip,
  useSyncTripAttachments,
  useSyncTripPictures,
  useTripDetail,
  useUnbindTripInvoice,
} from "@/hooks/queries/useTrips";
import { getErrorMessage } from "@/lib/error";
import { maskIdNumber, parseExtraData } from "@/lib/ticketRendererUtils";
import { formatCurrency } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import PictureManager from "@/components/shared/PictureManager";
import AttachmentManager from "@/components/shared/AttachmentManager";
import InvoiceBindingManager from "@/components/shared/InvoiceBindingManager";
import TicketCardRenderer from "./TicketCardRenderer";

interface TripDetailDrawerProps {
  readonly tripId: number | null;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly onEdit: (trip: TripDetail) => void;
}

export const TripDetailDrawer = ({
  tripId,
  open,
  onOpenChange,
  onEdit,
}: TripDetailDrawerProps) => {
  const { t } = useTranslation();
  const [showFullId, setShowFullId] = useState(false);

  const { data: trip, isLoading } = useTripDetail(open ? tripId : null);
  const deleteMutation = useDeleteTrip();
  const syncPictures = useSyncTripPictures();
  const syncAttachments = useSyncTripAttachments();
  const bindInvoice = useBindTripInvoice();
  const unbindInvoice = useUnbindTripInvoice();

  const handleDelete = async () => {
    if (!trip) return;
    if (!window.confirm(t("trips.deleteConfirm"))) return;
    try {
      await deleteMutation.mutateAsync(trip.id);
      toast.success(t("trips.deleteSuccess"));
      onOpenChange(false);
    } catch (err) {
      toast.error(getErrorMessage(err) ?? t("common.operationFailed"));
    }
  };

  const renderData = trip
    ? {
        tripType: trip.tripType,
        departurePlace: trip.departurePlace,
        departureCode: trip.departureCode,
        arrivalPlace: trip.arrivalPlace,
        arrivalCode: trip.arrivalCode,
        departureTime: trip.departureTime,
        arrivalTime: trip.arrivalTime,
        carrierNumber: trip.carrierNumber,
        carrierName: trip.carrierName,
        seatClass: trip.seatClass,
        seatNumber: trip.seatNumber,
        passengerName: trip.passengerName,
        passengerIdNo: trip.passengerIdNo,
        price: trip.price,
        ticketNumber: trip.ticketNumber,
        remark: trip.remark,
        extra: parseExtraData(trip.extraData),
      }
    : null;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
        <SheetHeader>
          <SheetTitle>
            {trip
              ? `${trip.departurePlace} → ${trip.arrivalPlace}`
              : t("trips.detailTitle")}
          </SheetTitle>
          <SheetDescription>
            {trip?.carrierNumber ?? ""}{" "}
            {trip?.departureTime?.replace("T", " ").slice(0, 16) ?? ""}
          </SheetDescription>
        </SheetHeader>

        {isLoading || !trip || !renderData ? (
          <div className="py-10 text-center text-sm text-muted-foreground">
            {t("common.loading")}
          </div>
        ) : (
          <div className="mt-4 grid gap-6">
            <div className="flex justify-center rounded-lg border bg-muted/30 p-4">
              <TicketCardRenderer
                template={trip.template}
                data={renderData}
                maxWidth={(trip.template?.aspectRatio ?? 1.5) < 0.8 ? 260 : 480}
              />
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Badge variant="secondary">
                  {t(`trips.types.${trip.tripType}`)}
                </Badge>
                {trip.template && (
                  <Badge variant="outline">{trip.template.name}</Badge>
                )}
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => onEdit(trip)}
                >
                  <PencilIcon className="mr-1.5 size-3.5" />
                  {t("common.edit")}
                </Button>
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={handleDelete}
                  disabled={deleteMutation.isPending}
                >
                  <TrashIcon className="mr-1.5 size-3.5" />
                  {t("common.delete")}
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-lg border p-4 text-sm">
              <div>
                <div className="text-xs text-muted-foreground">
                  {t("trips.fields.carrierNumber")}
                </div>
                <div className="font-medium">{trip.carrierNumber || "-"}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">
                  {t("trips.fields.carrierName")}
                </div>
                <div className="font-medium">{trip.carrierName || "-"}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">
                  {t("trips.fields.seatClass")}
                </div>
                <div className="font-medium">{trip.seatClass || "-"}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">
                  {t("trips.fields.seatNumber")}
                </div>
                <div className="font-medium">{trip.seatNumber || "-"}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">
                  {t("trips.fields.passengerName")}
                </div>
                <div className="font-medium">{trip.passengerName || "-"}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">
                  {t("trips.fields.passengerIdNo")}
                </div>
                <div className="flex items-center gap-1 font-medium">
                  <span>
                    {trip.passengerIdNo
                      ? showFullId
                        ? trip.passengerIdNo
                        : maskIdNumber(trip.passengerIdNo)
                      : "-"}
                  </span>
                  {trip.passengerIdNo && (
                    <button
                      type="button"
                      className="text-muted-foreground hover:text-foreground"
                      onClick={() => setShowFullId((v) => !v)}
                    >
                      {showFullId ? (
                        <EyeOffIcon className="size-3.5" />
                      ) : (
                        <EyeIcon className="size-3.5" />
                      )}
                    </button>
                  )}
                </div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">
                  {t("trips.fields.price")}
                </div>
                <div className="font-medium">
                  {trip.price != null ? formatCurrency(trip.price) : "-"}
                </div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">
                  {t("trips.fields.ticketNumber")}
                </div>
                <div className="truncate font-mono text-xs">
                  {trip.ticketNumber || "-"}
                </div>
              </div>
              {trip.remark && (
                <div className="col-span-2">
                  <div className="text-xs text-muted-foreground">
                    {t("trips.fields.remark")}
                  </div>
                  <div>{trip.remark}</div>
                </div>
              )}
            </div>

            <PictureManager
              pictures={trip.pictures.map((p) => ({
                id: p.id,
                fileId: p.fileId,
                url: p.url,
                filename: p.originalFilename,
              }))}
              onSync={async (fileIds) => {
                await syncPictures.mutateAsync({ tripId: trip.id, fileIds });
              }}
            />

            <AttachmentManager
              attachments={trip.attachments.map((a) => ({
                id: a.id,
                fileId: a.fileId,
                filename: a.originalFilename,
                fileSize: a.fileSize,
                url: a.url,
              }))}
              onSync={async (fileIds) => {
                await syncAttachments.mutateAsync({ tripId: trip.id, fileIds });
              }}
            />

            <InvoiceBindingManager
              invoices={trip.invoices}
              title={t("trips.boundInvoices")}
              emptyLabel={t("trips.noBoundInvoices")}
              bindLabel={t("trips.bindInvoice")}
              uploadNewLabel={t("trips.createAndBindInvoice")}
              boundInvoiceIds={trip.invoices.map((i) => i.invoiceId)}
              onBindInvoice={async (invoiceId) => {
                await bindInvoice.mutateAsync({ tripId: trip.id, invoiceId });
              }}
              onCreateInvoice={async (inv) => {
                await bindInvoice.mutateAsync({
                  tripId: trip.id,
                  invoiceId: inv.id,
                });
              }}
              onUnbind={async (bindingId) => {
                const found = trip.invoices.find((i) => i.id === bindingId);
                if (found) {
                  await unbindInvoice.mutateAsync({
                    tripId: trip.id,
                    invoiceId: found.invoiceId,
                  });
                }
              }}
            />
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
};

export default TripDetailDrawer;
