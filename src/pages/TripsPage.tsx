import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router";
import {
  LayoutGridIcon,
  ListIcon,
  PaletteIcon,
  PlusIcon,
  ReceiptIcon,
  PaperclipIcon,
  ImageIcon,
  SearchIcon,
  TicketIcon,
  TrainFrontIcon,
  PlaneIcon,
  WalletIcon,
} from "lucide-react";
import type { TicketTemplate, TripDetail, TripType } from "@/api/trips";
import {
  useTicketTemplates,
  useTripPassengerNames,
  useTrips,
  useTripSummary,
} from "@/hooks/queries/useTrips";
import { parseExtraData } from "@/lib/ticketRendererUtils";
import { formatCurrency } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Pagination } from "@/components/ui/pagination";
import {
  Select,
  SelectItem,
  SelectPopup,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import TicketCardRenderer from "@/components/trips/TicketCardRenderer";
import TripFormDialog from "@/components/trips/TripFormDialog";
import TripDetailDrawer from "@/components/trips/TripDetailDrawer";
import TicketTemplateManagerDialog from "@/components/trips/TicketTemplateManagerDialog";

const TripsPage = () => {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState("");
  const [tripType, setTripType] = useState<TripType | "ALL">("ALL");
  const [passengerName, setPassengerName] = useState<string>("ALL");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(12);
  const [viewMode, setViewMode] = useState<"card" | "list">("card");

  const [formOpen, setFormOpen] = useState(false);
  const [editingTrip, setEditingTrip] = useState<TripDetail | null>(null);
  const [detailTripId, setDetailTripId] = useState<number | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [templateManagerOpen, setTemplateManagerOpen] = useState(false);

  useEffect(() => {
    const paramId = searchParams.get("tripId");
    if (paramId) {
      const id = Number(paramId);
      if (!Number.isNaN(id) && id > 0) {
        setDetailTripId(id);
        setDetailOpen(true);
      }
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.delete("tripId");
          return next;
        },
        { replace: true },
      );
    }
  }, [searchParams, setSearchParams]);

  const filterParams = {
    search: search.trim() || undefined,
    tripType: tripType === "ALL" ? undefined : tripType,
    passengerName: passengerName === "ALL" ? undefined : passengerName,
  };

  const { data: templates = [] } = useTicketTemplates();
  const { data: passengerNames = [] } = useTripPassengerNames();
  const { data: summary } = useTripSummary(filterParams);
  const { data, isLoading } = useTrips({
    ...filterParams,
    page,
    size: pageSize,
  });

  const templateMap = useMemo(() => {
    const map = new Map<number, TicketTemplate>();
    for (const tpl of templates) {
      map.set(tpl.id, tpl);
    }
    return map;
  }, [templates]);

  const resolveTemplate = (templateId: number | null, type: TripType) => {
    if (templateId != null && templateMap.has(templateId)) {
      return templateMap.get(templateId)!;
    }
    return (
      templates.find((tpl) => tpl.tripType === type && tpl.isDefault) ??
      templates.find((tpl) => tpl.tripType === type) ??
      null
    );
  };

  const trips = data?.content ?? [];
  const totalPages = data?.totalPages ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {t("trips.title")}
          </h1>
          <p className="text-sm text-muted-foreground">{t("trips.subtitle")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            onClick={() => setTemplateManagerOpen(true)}
          >
            <PaletteIcon className="mr-1.5 size-4" />
            {t("trips.templates.manage")}
          </Button>
          <Button
            onClick={() => {
              setEditingTrip(null);
              setFormOpen(true);
            }}
          >
            <PlusIcon className="mr-1.5 size-4" />
            {t("trips.create")}
          </Button>
        </div>
      </div>

      {/* Summary bar */}
      {summary && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="flex items-center gap-3 rounded-lg border bg-card px-4 py-3">
            <div className="flex size-9 items-center justify-center rounded-md bg-primary/10 text-primary">
              <TicketIcon className="size-4" />
            </div>
            <div>
              <div className="text-xs text-muted-foreground">
                {t("trips.summary.totalCount")}
              </div>
              <div className="text-lg font-semibold leading-tight">
                {summary.totalCount}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-lg border bg-card px-4 py-3">
            <div className="flex size-9 items-center justify-center rounded-md bg-sky-500/10 text-sky-600 dark:text-sky-400">
              <TrainFrontIcon className="size-4" />
            </div>
            <div>
              <div className="text-xs text-muted-foreground">
                {t("trips.summary.trainCount")}
              </div>
              <div className="text-lg font-semibold leading-tight">
                {summary.trainCount}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-lg border bg-card px-4 py-3">
            <div className="flex size-9 items-center justify-center rounded-md bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
              <PlaneIcon className="size-4" />
            </div>
            <div>
              <div className="text-xs text-muted-foreground">
                {t("trips.summary.flightCount")}
              </div>
              <div className="text-lg font-semibold leading-tight">
                {summary.flightCount}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-lg border bg-card px-4 py-3">
            <div className="flex size-9 items-center justify-center rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <WalletIcon className="size-4" />
            </div>
            <div>
              <div className="text-xs text-muted-foreground">
                {t("trips.summary.totalPrice")}
              </div>
              <div className="text-lg font-semibold leading-tight">
                {formatCurrency(summary.totalPrice)}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[220px] flex-1 max-w-sm">
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-9"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
            placeholder={t("trips.searchPlaceholder")}
          />
        </div>

        <Select
          value={tripType}
          onValueChange={(v) => {
            setTripType(v as TripType | "ALL");
            setPage(0);
          }}
        >
          <SelectTrigger className="w-36">
            <SelectValue>
              {tripType === "ALL"
                ? t("trips.allTypes")
                : t(`trips.types.${tripType}`)}
            </SelectValue>
          </SelectTrigger>
          <SelectPopup>
            <SelectItem value="ALL">{t("trips.allTypes")}</SelectItem>
            <SelectItem value="TRAIN">{t("trips.types.TRAIN")}</SelectItem>
            <SelectItem value="FLIGHT">{t("trips.types.FLIGHT")}</SelectItem>
            <SelectItem value="OTHER">{t("trips.types.OTHER")}</SelectItem>
          </SelectPopup>
        </Select>

        {passengerNames.length > 0 && (
          <Select
            value={passengerName}
            onValueChange={(v) => {
              setPassengerName(v as string);
              setPage(0);
            }}
          >
            <SelectTrigger className="w-36">
              <SelectValue>
                {passengerName === "ALL"
                  ? t("trips.allPassengers")
                  : passengerName}
              </SelectValue>
            </SelectTrigger>
            <SelectPopup>
              <SelectItem value="ALL">{t("trips.allPassengers")}</SelectItem>
              {passengerNames.map((p) => (
                <SelectItem key={p} value={p}>
                  {p}
                </SelectItem>
              ))}
            </SelectPopup>
          </Select>
        )}

        <div className="ml-auto flex items-center rounded-md border p-0.5">
          <Button
            size="icon"
            variant={viewMode === "card" ? "secondary" : "ghost"}
            className="h-8 w-8"
            onClick={() => setViewMode("card")}
          >
            <LayoutGridIcon className="size-4" />
          </Button>
          <Button
            size="icon"
            variant={viewMode === "list" ? "secondary" : "ghost"}
            className="h-8 w-8"
            onClick={() => setViewMode("list")}
          >
            <ListIcon className="size-4" />
          </Button>
        </div>
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="py-16 text-center text-sm text-muted-foreground">
          {t("common.loading")}
        </div>
      ) : trips.length === 0 ? (
        <div className="rounded-lg border border-dashed py-16 text-center text-sm text-muted-foreground">
          {t("trips.empty")}
        </div>
      ) : viewMode === "card" ? (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {trips.map((trip) => {
            const tpl = resolveTemplate(trip.templateId, trip.tripType);
            return (
              <div
                key={trip.id}
                role="button"
                tabIndex={0}
                onClick={() => {
                  setDetailTripId(trip.id);
                  setDetailOpen(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    setDetailTripId(trip.id);
                    setDetailOpen(true);
                  }
                }}
                className="group flex cursor-pointer flex-col gap-3 rounded-xl border bg-card p-3 transition-shadow hover:shadow-md"
              >
                <div className="flex min-h-[168px] items-center justify-center rounded-lg bg-muted/30 p-2">
                  <TicketCardRenderer
                    template={tpl}
                    data={{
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
                    }}
                    maxWidth={(tpl?.aspectRatio ?? 1.5) < 0.8 ? 150 : 380}
                  />
                </div>

                <div className="flex items-center justify-between px-1 text-xs text-muted-foreground">
                  <div className="flex items-center gap-1.5">
                    <Badge variant="secondary" className="text-[10px]">
                      {t(`trips.types.${trip.tripType}`)}
                    </Badge>
                    <span className="font-medium text-foreground">
                      {trip.departurePlace} → {trip.arrivalPlace}
                    </span>
                  </div>
                  <span className="font-mono">
                    {trip.departureTime.replace("T", " ").slice(0, 16)}
                  </span>
                </div>

                <div className="flex items-center justify-between px-1 text-xs text-muted-foreground">
                  <div className="flex items-center gap-2">
                    {trip.carrierNumber && <span>{trip.carrierNumber}</span>}
                    {trip.passengerName && <span>{trip.passengerName}</span>}
                    {trip.price != null && (
                      <span className="font-medium text-foreground">
                        {formatCurrency(trip.price)}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {trip.pictureCount > 0 && (
                      <span className="inline-flex items-center gap-0.5">
                        <ImageIcon className="size-3" />
                        {trip.pictureCount}
                      </span>
                    )}
                    {trip.attachmentCount > 0 && (
                      <span className="inline-flex items-center gap-0.5">
                        <PaperclipIcon className="size-3" />
                        {trip.attachmentCount}
                      </span>
                    )}
                    {trip.invoiceCount > 0 && (
                      <span className="inline-flex items-center gap-0.5">
                        <ReceiptIcon className="size-3" />
                        {trip.invoiceCount}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("trips.fields.tripType")}</TableHead>
                <TableHead>{t("trips.route")}</TableHead>
                <TableHead>{t("trips.fields.carrierNumber")}</TableHead>
                <TableHead>{t("trips.fields.departureTime")}</TableHead>
                <TableHead>{t("trips.fields.seatNumber")}</TableHead>
                <TableHead>{t("trips.fields.passengerName")}</TableHead>
                <TableHead>{t("trips.fields.price")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {trips.map((trip) => (
                <TableRow
                  key={trip.id}
                  className="cursor-pointer"
                  onClick={() => {
                    setDetailTripId(trip.id);
                    setDetailOpen(true);
                  }}
                >
                  <TableCell>
                    <Badge variant="secondary">
                      {t(`trips.types.${trip.tripType}`)}
                    </Badge>
                  </TableCell>
                  <TableCell className="font-medium">
                    {trip.departurePlace} → {trip.arrivalPlace}
                  </TableCell>
                  <TableCell>{trip.carrierNumber || "-"}</TableCell>
                  <TableCell className="font-mono text-xs">
                    {trip.departureTime.replace("T", " ").slice(0, 16)}
                  </TableCell>
                  <TableCell>
                    {[trip.seatClass, trip.seatNumber]
                      .filter(Boolean)
                      .join(" ") || "-"}
                  </TableCell>
                  <TableCell>{trip.passengerName || "-"}</TableCell>
                  <TableCell>
                    {trip.price != null ? formatCurrency(trip.price) : "-"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {totalPages > 1 && (
        <Pagination
          currentPage={page}
          totalPages={totalPages}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={(nextSize) => {
            setPageSize(nextSize);
            setPage(0);
          }}
        />
      )}

      <TripFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        editTrip={editingTrip}
      />

      <TripDetailDrawer
        tripId={detailTripId}
        open={detailOpen}
        onOpenChange={setDetailOpen}
        onEdit={(trip) => {
          setDetailOpen(false);
          setEditingTrip(trip);
          setFormOpen(true);
        }}
      />

      <TicketTemplateManagerDialog
        open={templateManagerOpen}
        onOpenChange={setTemplateManagerOpen}
      />
    </div>
  );
};

export default TripsPage;
