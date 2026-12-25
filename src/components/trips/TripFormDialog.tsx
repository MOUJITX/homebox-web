import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { FileUpIcon, SparklesIcon, LoaderIcon, XIcon } from "lucide-react";
import {
  parseTripFile,
  parseTripText,
  type CreateTripPayload,
  type TicketTemplate,
  type TripDetail,
  type TripParseResult,
  type TripType,
} from "@/api/trips";
import {
  useCreateTrip,
  useTicketTemplates,
  useTripSuggestions,
  useUpdateTrip,
} from "@/hooks/queries/useTrips";
import { getErrorMessage } from "@/lib/error";
import {
  composeTrainSeatNumber,
  isTrainSleeperClass,
  parseExtraData,
  parseLayoutConfig,
  TRAIN_CAR_NUMBERS,
  TRAIN_SEAT_BEDS,
  TRAIN_SEAT_CLASSES,
  type TicketRenderData,
} from "@/lib/ticketRendererUtils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectItem,
  SelectPopup,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PresetSelect } from "@/components/ui/preset-select";
import TicketCardRenderer from "./TicketCardRenderer";

const TRAIN_MARKS = [
  "网",
  "惠",
  "学",
  "折",
  "孩",
  "现",
  "支",
  "微",
  "东",
  "银",
  "成",
] as const;

interface TripFormDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly editTrip?: TripDetail | null;
  readonly initialParseResult?: TripParseResult | null;
}

const toDateTimeLocal = (iso?: string | null) => {
  if (!iso) return "";
  return iso.slice(0, 16);
};

const toBackendDateTime = (local: string) => {
  if (!local) return "";
  return local.length === 16 ? `${local}:00` : local;
};

export const TripFormDialog = ({
  open,
  onOpenChange,
  editTrip,
  initialParseResult,
}: TripFormDialogProps) => {
  const { t } = useTranslation();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [tripType, setTripType] = useState<TripType>("TRAIN");
  const [templateId, setTemplateId] = useState<number | null>(null);
  const [departurePlace, setDeparturePlace] = useState("");
  const [departureCode, setDepartureCode] = useState("");
  const [arrivalPlace, setArrivalPlace] = useState("");
  const [arrivalCode, setArrivalCode] = useState("");
  const [departureTime, setDepartureTime] = useState("");
  const [arrivalTime, setArrivalTime] = useState("");
  const [carrierNumber, setCarrierNumber] = useState("");
  const [carrierName, setCarrierName] = useState("");
  const [seatClass, setSeatClass] = useState("");
  const [seatNumber, setSeatNumber] = useState("");
  const [passengerName, setPassengerName] = useState("");
  const [passengerIdNo, setPassengerIdNo] = useState("");
  const [price, setPrice] = useState("");
  const [ticketNumber, setTicketNumber] = useState("");
  const [remark, setRemark] = useState("");
  const [extra, setExtra] = useState<Record<string, unknown>>({});
  const [sourceInvoiceId, setSourceInvoiceId] = useState<number | null>(null);
  const [pendingPictures, setPendingPictures] = useState<
    Array<{ fileId: number; url: string; filename: string }>
  >([]);

  const [parsing, setParsing] = useState(false);
  const [showTextImport, setShowTextImport] = useState(false);
  const [importText, setImportText] = useState("");

  const { data: allTemplates = [] } = useTicketTemplates();
  const { data: suggestions } = useTripSuggestions(tripType);
  const createMutation = useCreateTrip();
  const updateMutation = useUpdateTrip();

  const typeTemplates = useMemo(
    () => allTemplates.filter((tpl) => tpl.tripType === tripType),
    [allTemplates, tripType],
  );

  const selectedTemplate: TicketTemplate | null = useMemo(() => {
    if (templateId != null) {
      return allTemplates.find((tpl) => tpl.id === templateId) ?? null;
    }
    return (
      typeTemplates.find((tpl) => tpl.isDefault) ?? typeTemplates[0] ?? null
    );
  }, [allTemplates, templateId, typeTemplates]);

  const customFields = useMemo(
    () => parseLayoutConfig(selectedTemplate?.layoutConfig).customFields ?? [],
    [selectedTemplate?.layoutConfig],
  );

  const applyParseResult = (res: TripParseResult) => {
    if (res.tripType) setTripType(res.tripType);
    if (res.suggestedTemplateId) setTemplateId(res.suggestedTemplateId);
    if (res.departurePlace) setDeparturePlace(res.departurePlace);
    if (res.departureCode) setDepartureCode(res.departureCode);
    if (res.arrivalPlace) setArrivalPlace(res.arrivalPlace);
    if (res.arrivalCode) setArrivalCode(res.arrivalCode);
    if (res.departureTime) setDepartureTime(toDateTimeLocal(res.departureTime));
    if (res.arrivalTime) setArrivalTime(toDateTimeLocal(res.arrivalTime));
    if (res.carrierNumber) setCarrierNumber(res.carrierNumber);
    if (res.carrierName) setCarrierName(res.carrierName);
    if (res.seatClass) setSeatClass(res.seatClass);
    if (res.seatNumber) setSeatNumber(res.seatNumber);
    if (res.passengerName) setPassengerName(res.passengerName);
    if (res.passengerIdNo) setPassengerIdNo(res.passengerIdNo);
    if (res.price != null) setPrice(String(res.price));
    if (res.ticketNumber) setTicketNumber(res.ticketNumber);
    if (res.remark) setRemark(res.remark);
    if (res.extraData) {
      setExtra((prev) => ({ ...prev, ...parseExtraData(res.extraData) }));
    }
    if (res.sourceInvoiceId != null) {
      setSourceInvoiceId(res.sourceInvoiceId);
    }
    if (res.pictureFileId != null && res.pictureUrl) {
      setPendingPictures((prev) =>
        prev.some((p) => p.fileId === res.pictureFileId)
          ? prev
          : [
              ...prev,
              {
                fileId: res.pictureFileId!,
                url: res.pictureUrl!,
                filename: res.pictureOriginalFilename || "trip-image",
              },
            ],
      );
    }
  };

  useEffect(() => {
    if (!open) return;
    if (editTrip) {
      setTripType(editTrip.tripType);
      setTemplateId(editTrip.template?.id ?? null);
      setDeparturePlace(editTrip.departurePlace);
      setDepartureCode(editTrip.departureCode ?? "");
      setArrivalPlace(editTrip.arrivalPlace);
      setArrivalCode(editTrip.arrivalCode ?? "");
      setDepartureTime(toDateTimeLocal(editTrip.departureTime));
      setArrivalTime(toDateTimeLocal(editTrip.arrivalTime));
      setCarrierNumber(editTrip.carrierNumber ?? "");
      setCarrierName(editTrip.carrierName ?? "");
      setSeatClass(editTrip.seatClass ?? "");
      setSeatNumber(editTrip.seatNumber ?? "");
      setPassengerName(editTrip.passengerName ?? "");
      setPassengerIdNo(editTrip.passengerIdNo ?? "");
      setPrice(editTrip.price != null ? String(editTrip.price) : "");
      setTicketNumber(editTrip.ticketNumber ?? "");
      setRemark(editTrip.remark ?? "");
      setExtra(parseExtraData(editTrip.extraData));
      setSourceInvoiceId(null);
      setPendingPictures([]);
    } else {
      const now = new Date();
      const defaultDt = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}T09:00`;
      setTripType("TRAIN");
      setTemplateId(null);
      setDeparturePlace("");
      setDepartureCode("");
      setArrivalPlace("");
      setArrivalCode("");
      setDepartureTime(defaultDt);
      setArrivalTime("");
      setCarrierNumber("");
      setCarrierName("");
      setSeatClass("");
      setSeatNumber("");
      setPassengerName("");
      setPassengerIdNo("");
      setPrice("");
      setTicketNumber("");
      setRemark("");
      setExtra({
        cardTip: "买票请到12306 发货请到95306,中国铁路祝您旅途愉快",
      });
      setSourceInvoiceId(null);
      setPendingPictures([]);
      if (initialParseResult) {
        applyParseResult(initialParseResult);
      }
    }
    setShowTextImport(false);
    setImportText("");
  }, [open, editTrip, initialParseResult]);

  const handleTripTypeChange = (nextType: TripType) => {
    setTripType(nextType);
    const defaultTpl =
      allTemplates.find((tpl) => tpl.tripType === nextType && tpl.isDefault) ??
      allTemplates.find((tpl) => tpl.tripType === nextType) ??
      null;
    setTemplateId(defaultTpl?.id ?? null);
  };

  const setExtraField = (key: string, value: unknown) => {
    setExtra((prev) => ({ ...prev, [key]: value }));
  };

  const updateTrainSeatParts = (
    nextCar: string,
    nextSeatNo: string,
    nextBed: string,
    nextSeatClass = seatClass,
  ) => {
    const skipSeatNo = nextCar === "无座" || nextCar === "不对号入座";
    const cleanedSeatNo = skipSeatNo ? "" : nextSeatNo;
    const cleanedBed =
      !skipSeatNo && isTrainSleeperClass(nextSeatClass) ? nextBed : "";
    setExtra((prev) => ({
      ...prev,
      carNumber: nextCar,
      seatNo: cleanedSeatNo,
      seatBed: cleanedBed,
    }));
    const composed = composeTrainSeatNumber(
      nextCar,
      cleanedSeatNo,
      cleanedBed,
      nextSeatClass,
    );
    setSeatNumber(composed);
  };

  const toggleTrainMark = (mark: string) => {
    const current = Array.isArray(extra.marks) ? (extra.marks as string[]) : [];
    const next = current.includes(mark)
      ? current.filter((m) => m !== mark)
      : [...current, mark];
    setExtraField("marks", next);
  };

  const handleFileUploadParse = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 100 * 1024 * 1024) {
      toast.error(t("trips.fileTooLarge"));
      return;
    }
    setParsing(true);
    try {
      const { data } = await parseTripFile(file);
      applyParseResult(data);
      if (data.parseError) {
        toast.warning(data.parseError);
      } else {
        toast.success(t("trips.parseSuccess"));
      }
    } catch (err) {
      toast.error(getErrorMessage(err) ?? t("trips.parseFailed"));
    } finally {
      setParsing(false);
    }
  };

  const handleTextParse = async () => {
    if (!importText.trim()) return;
    setParsing(true);
    try {
      const { data } = await parseTripText(importText.trim());
      if (data.parseError) {
        toast.warning(data.parseError);
        return;
      }
      applyParseResult(data);
      setShowTextImport(false);
      toast.success(t("trips.parseSuccess"));
    } catch (err) {
      toast.error(getErrorMessage(err) ?? t("trips.parseFailed"));
    } finally {
      setParsing(false);
    }
  };

  const handlePlaceBlur = (
    value: string,
    setCode: (v: string) => void,
    currentCode: string,
  ) => {
    if (currentCode || !suggestions?.places) return;
    const match = suggestions.places.find((p) => p.name === value.trim());
    if (match?.code) setCode(match.code);
  };

  const handlePassengerBlur = (value: string) => {
    if (passengerIdNo || !suggestions?.passengers) return;
    const match = suggestions.passengers.find((p) => p.name === value.trim());
    if (match?.idNo) setPassengerIdNo(match.idNo);
  };

  const previewData: TicketRenderData = {
    tripType,
    departurePlace: departurePlace || "出发地",
    departureCode: departureCode || "",
    arrivalPlace: arrivalPlace || "目的地",
    arrivalCode: arrivalCode || "",
    departureTime: departureTime ? toBackendDateTime(departureTime) : null,
    arrivalTime: arrivalTime ? toBackendDateTime(arrivalTime) : null,
    carrierNumber,
    carrierName,
    seatClass,
    seatNumber,
    passengerName,
    passengerIdNo,
    price: price ? Number(price) : null,
    ticketNumber,
    remark,
    extra,
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!departurePlace.trim() || !arrivalPlace.trim() || !departureTime) {
      toast.error(t("trips.requiredFields"));
      return;
    }

    const payload: CreateTripPayload = {
      tripType,
      templateId: selectedTemplate?.id ?? null,
      departurePlace: departurePlace.trim(),
      departureCode: departureCode.trim() || null,
      arrivalPlace: arrivalPlace.trim(),
      arrivalCode: arrivalCode.trim() || null,
      departureTime: toBackendDateTime(departureTime),
      arrivalTime: arrivalTime ? toBackendDateTime(arrivalTime) : null,
      carrierNumber: carrierNumber.trim() || null,
      carrierName: carrierName.trim() || null,
      seatClass: seatClass.trim() || null,
      seatNumber: seatNumber.trim() || null,
      passengerName: passengerName.trim() || null,
      passengerIdNo: passengerIdNo.trim() || null,
      price: price ? Number(price) : null,
      ticketNumber: ticketNumber.trim() || null,
      remark: remark.trim() || null,
      extraData: JSON.stringify(extra),
      invoiceId: !editTrip ? sourceInvoiceId : undefined,
      pictureFileIds:
        !editTrip && pendingPictures.length > 0
          ? pendingPictures.map((p) => p.fileId)
          : undefined,
    };

    try {
      if (editTrip) {
        await updateMutation.mutateAsync({ id: editTrip.id, data: payload });
        toast.success(t("trips.updateSuccess"));
      } else {
        await createMutation.mutateAsync(payload);
        toast.success(t("trips.createSuccess"));
      }
      onOpenChange(false);
    } catch (err) {
      toast.error(getErrorMessage(err) ?? t("common.operationFailed"));
    }
  };

  const saving = createMutation.isPending || updateMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-5xl">
        <DialogHeader>
          <DialogTitle>
            {editTrip ? t("trips.edit") : t("trips.create")}
          </DialogTitle>
          <DialogDescription>{t("trips.formDescription")}</DialogDescription>
        </DialogHeader>

        {!editTrip && (
          <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/40 p-3">
            <input
              ref={fileInputRef}
              type="file"
              accept=".ofd,.pdf,.xml,image/jpeg,image/png,image/webp,image/bmp,image/gif"
              className="hidden"
              onChange={handleFileUploadParse}
            />
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={parsing}
              onClick={() => fileInputRef.current?.click()}
            >
              {parsing ? (
                <LoaderIcon className="mr-1.5 size-4 animate-spin" />
              ) : (
                <FileUpIcon className="mr-1.5 size-4" />
              )}
              {t("trips.importFile")}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={parsing}
              onClick={() => setShowTextImport((v) => !v)}
            >
              <SparklesIcon className="mr-1.5 size-4" />
              {t("trips.importText")}
            </Button>
            <span className="text-xs text-muted-foreground">
              {t("trips.importHint")}
            </span>
            {pendingPictures.length > 0 && (
              <div className="mt-1 flex w-full flex-wrap items-center gap-2 border-t pt-2">
                <span className="text-xs text-muted-foreground">
                  {t("trips.pendingPictures", {
                    count: pendingPictures.length,
                  })}
                </span>
                {pendingPictures.map((pic) => (
                  <div
                    key={pic.fileId}
                    className="relative flex items-center gap-1.5 rounded border bg-background p-1 pr-6"
                  >
                    <img
                      src={pic.url}
                      alt={pic.filename}
                      className="size-7 rounded object-cover"
                    />
                    <span className="max-w-32 truncate text-xs">
                      {pic.filename}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setPendingPictures((prev) =>
                          prev.filter((p) => p.fileId !== pic.fileId),
                        )
                      }
                      className="absolute right-1 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                      title={t("common.delete")}
                    >
                      <XIcon className="size-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
            {showTextImport && (
              <div className="mt-2 flex w-full flex-col gap-2">
                <textarea
                  rows={3}
                  value={importText}
                  onChange={(e) => setImportText(e.target.value)}
                  placeholder={t("trips.importTextPlaceholder")}
                  className="w-full rounded-md border bg-background px-3 py-2 text-sm"
                />
                <div className="flex justify-end">
                  <Button
                    type="button"
                    size="sm"
                    disabled={parsing || !importText.trim()}
                    onClick={handleTextParse}
                  >
                    {t("trips.parseNow")}
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-12">
          <div className="grid gap-4 lg:col-span-7">
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label>{t("trips.fields.tripType")}</Label>
                <Select
                  value={tripType}
                  onValueChange={(v) => handleTripTypeChange(v as TripType)}
                >
                  <SelectTrigger>
                    <SelectValue>{t(`trips.types.${tripType}`)}</SelectValue>
                  </SelectTrigger>
                  <SelectPopup>
                    <SelectItem value="TRAIN">
                      {t("trips.types.TRAIN")}
                    </SelectItem>
                    <SelectItem value="FLIGHT">
                      {t("trips.types.FLIGHT")}
                    </SelectItem>
                    <SelectItem value="OTHER">
                      {t("trips.types.OTHER")}
                    </SelectItem>
                  </SelectPopup>
                </Select>
              </div>

              <div className="grid gap-1.5">
                <Label>{t("trips.fields.template")}</Label>
                <Select
                  value={selectedTemplate ? String(selectedTemplate.id) : ""}
                  onValueChange={(v) => setTemplateId(Number(v))}
                >
                  <SelectTrigger>
                    <SelectValue>
                      {selectedTemplate?.name ?? t("trips.selectTemplate")}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectPopup>
                    {typeTemplates.map((tpl) => (
                      <SelectItem key={tpl.id} value={String(tpl.id)}>
                        {tpl.name}
                      </SelectItem>
                    ))}
                  </SelectPopup>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label>{t("trips.fields.departurePlace")} *</Label>
                <PresetSelect
                  value={departurePlace}
                  onChange={(nextVal) => {
                    setDeparturePlace(nextVal);
                    handlePlaceBlur(nextVal, setDepartureCode, departureCode);
                  }}
                  options={(suggestions?.places ?? []).map((p) => ({
                    value: p.name,
                    tag: p.code ?? undefined,
                  }))}
                  placeholder={t("trips.fields.departurePlace")}
                  allowCreate
                />
              </div>
              <div className="grid gap-1.5">
                <Label>{t("trips.fields.departureCode")}</Label>
                <Input
                  value={departureCode}
                  onChange={(e) => setDepartureCode(e.target.value)}
                  placeholder={tripType === "FLIGHT" ? "XIY / HGH" : "Wenling"}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label>{t("trips.fields.arrivalPlace")} *</Label>
                <PresetSelect
                  value={arrivalPlace}
                  onChange={(nextVal) => {
                    setArrivalPlace(nextVal);
                    handlePlaceBlur(nextVal, setArrivalCode, arrivalCode);
                  }}
                  options={(suggestions?.places ?? []).map((p) => ({
                    value: p.name,
                    tag: p.code ?? undefined,
                  }))}
                  placeholder={t("trips.fields.arrivalPlace")}
                  allowCreate
                />
              </div>
              <div className="grid gap-1.5">
                <Label>{t("trips.fields.arrivalCode")}</Label>
                <Input
                  value={arrivalCode}
                  onChange={(e) => setArrivalCode(e.target.value)}
                  placeholder={
                    tripType === "FLIGHT" ? "PEK / PVG" : "Hangzhoudong"
                  }
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label>{t("trips.fields.departureTime")} *</Label>
                <Input
                  type="datetime-local"
                  value={departureTime}
                  onChange={(e) => setDepartureTime(e.target.value)}
                  required
                />
              </div>
              <div className="grid gap-1.5">
                <Label>{t("trips.fields.arrivalTime")}</Label>
                <Input
                  type="datetime-local"
                  value={arrivalTime}
                  onChange={(e) => setArrivalTime(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label>{t("trips.fields.carrierNumber")}</Label>
                <Input
                  value={carrierNumber}
                  onChange={(e) => setCarrierNumber(e.target.value)}
                  placeholder={tripType === "FLIGHT" ? "MF8258" : "G9314"}
                />
              </div>
              <div className="grid gap-1.5">
                <Label>{t("trips.fields.carrierName")}</Label>
                <PresetSelect
                  value={carrierName}
                  onChange={setCarrierName}
                  options={suggestions?.carriers ?? []}
                  placeholder={tripType === "FLIGHT" ? "厦门航空" : "中国铁路"}
                  allowCreate
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="grid gap-1.5">
                <Label>{t("trips.fields.seatClass")}</Label>
                <PresetSelect
                  value={seatClass}
                  onChange={(nextVal) => {
                    setSeatClass(nextVal);
                    if (
                      tripType === "TRAIN" &&
                      (extra.carNumber || extra.seatNo)
                    ) {
                      updateTrainSeatParts(
                        String(extra.carNumber ?? ""),
                        String(extra.seatNo ?? ""),
                        String(extra.seatBed ?? ""),
                        nextVal,
                      );
                    }
                  }}
                  options={
                    tripType === "TRAIN"
                      ? [
                          ...TRAIN_SEAT_CLASSES,
                          ...(suggestions?.seatClasses ?? []),
                        ]
                      : (suggestions?.seatClasses ?? [])
                  }
                  placeholder={tripType === "FLIGHT" ? "经济舱" : "二等座"}
                  allowCreate
                />
              </div>
              <div className="grid gap-1.5">
                <Label>{t("trips.fields.seatNumber")}</Label>
                <Input
                  value={seatNumber}
                  onChange={(e) => setSeatNumber(e.target.value)}
                  placeholder={tripType === "FLIGHT" ? "18A" : "02车16F号"}
                />
              </div>
              <div className="grid gap-1.5">
                <Label>{t("trips.fields.price")}</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                />
              </div>
            </div>

            {tripType === "TRAIN" && (
              <div className="grid grid-cols-3 gap-3 rounded-md border bg-muted/30 p-3">
                <div className="grid gap-1.5">
                  <Label>{t("trips.fields.carNumber")}</Label>
                  <PresetSelect
                    value={String(extra.carNumber ?? "")}
                    onChange={(v) =>
                      updateTrainSeatParts(
                        v,
                        String(extra.seatNo ?? ""),
                        String(extra.seatBed ?? ""),
                      )
                    }
                    options={TRAIN_CAR_NUMBERS.map((car) => ({
                      value: car,
                      label:
                        car === "无座" || car === "不对号入座"
                          ? car
                          : `${car}车`,
                    }))}
                    placeholder={t("trips.selectCarNumber")}
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label>{t("trips.fields.seatNo")}</Label>
                  <Input
                    disabled={
                      String(extra.carNumber ?? "") === "无座" ||
                      String(extra.carNumber ?? "") === "不对号入座"
                    }
                    value={String(extra.seatNo ?? "")}
                    onChange={(e) =>
                      updateTrainSeatParts(
                        String(extra.carNumber ?? ""),
                        e.target.value,
                        String(extra.seatBed ?? ""),
                      )
                    }
                    placeholder="16F"
                  />
                </div>
                {isTrainSleeperClass(seatClass) && (
                  <div className="grid gap-1.5">
                    <Label>{t("trips.fields.seatBed")}</Label>
                    <PresetSelect
                      value={String(extra.seatBed ?? "")}
                      onChange={(v) =>
                        updateTrainSeatParts(
                          String(extra.carNumber ?? ""),
                          String(extra.seatNo ?? ""),
                          v,
                        )
                      }
                      options={TRAIN_SEAT_BEDS}
                      placeholder={t("trips.selectSeatBed")}
                    />
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label>{t("trips.fields.passengerName")}</Label>
                <PresetSelect
                  value={passengerName}
                  onChange={(nextVal) => {
                    setPassengerName(nextVal);
                    handlePassengerBlur(nextVal);
                  }}
                  options={(suggestions?.passengers ?? []).map((p) => ({
                    value: p.name,
                  }))}
                  placeholder={t("trips.fields.passengerName")}
                  allowCreate
                />
              </div>
              <div className="grid gap-1.5">
                <Label>{t("trips.fields.passengerIdNo")}</Label>
                <Input
                  value={passengerIdNo}
                  onChange={(e) => setPassengerIdNo(e.target.value)}
                />
              </div>
            </div>

            <div className="grid gap-1.5">
              <Label>{t("trips.fields.ticketNumber")}</Label>
              <Input
                value={ticketNumber}
                onChange={(e) => setTicketNumber(e.target.value)}
              />
            </div>

            {tripType === "TRAIN" && (
              <div className="grid gap-3 rounded-md border p-3">
                <div className="text-xs font-semibold text-muted-foreground">
                  {t("trips.trainExtraTitle")}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="grid gap-1.5">
                    <Label>{t("trips.fields.checking")}</Label>
                    <PresetSelect
                      value={String(extra.checking ?? "")}
                      onChange={(v) => setExtraField("checking", v)}
                      options={suggestions?.checkings ?? []}
                      placeholder="A12"
                      allowCreate
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label>{t("trips.fields.ticketRedNumber")}</Label>
                    <Input
                      value={String(extra.ticketRedNumber ?? "")}
                      onChange={(e) =>
                        setExtraField("ticketRedNumber", e.target.value)
                      }
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="grid gap-1.5">
                    <Label>{t("trips.fields.ticketBlackNumber")}</Label>
                    <Input
                      value={String(extra.ticketBlackNumber ?? "")}
                      onChange={(e) =>
                        setExtraField("ticketBlackNumber", e.target.value)
                      }
                      placeholder={ticketNumber || undefined}
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label>{t("trips.fields.orderNo")}</Label>
                    <Input
                      value={String(extra.orderNo ?? "")}
                      onChange={(e) => setExtraField("orderNo", e.target.value)}
                      placeholder="E1W5923425"
                    />
                  </div>
                  <div className="grid gap-1.5 col-span-2">
                    <Label>{t("trips.fields.qrCode")}</Label>
                    <Input
                      value={String(extra.qrCode ?? "")}
                      onChange={(e) => setExtraField("qrCode", e.target.value)}
                      placeholder={t("trips.qrCodePlaceholder")}
                    />
                  </div>
                </div>
                <div className="grid gap-1.5">
                  <Label>{t("trips.fields.marks")}</Label>
                  <div className="flex flex-wrap gap-1.5">
                    {TRAIN_MARKS.map((m) => {
                      const active =
                        Array.isArray(extra.marks) &&
                        (extra.marks as string[]).includes(m);
                      return (
                        <Button
                          key={m}
                          type="button"
                          size="sm"
                          variant={active ? "default" : "outline"}
                          className="h-7 w-7 rounded-full p-0 text-xs"
                          onClick={() => toggleTrainMark(m)}
                        >
                          {m}
                        </Button>
                      );
                    })}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="grid gap-1.5">
                    <Label>{t("trips.fields.cardInfo")}</Label>
                    <PresetSelect
                      value={String(extra.cardInfo ?? "")}
                      onChange={(v) => setExtraField("cardInfo", v)}
                      options={suggestions?.extraFields?.cardInfo ?? []}
                      placeholder="限乘当日当次车,"
                      allowCreate
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label>{t("trips.fields.cardTip")}</Label>
                    <PresetSelect
                      value={String(extra.cardTip ?? "")}
                      onChange={(v) => setExtraField("cardTip", v)}
                      options={suggestions?.extraFields?.cardTip ?? []}
                      placeholder={t("trips.fields.cardTip")}
                      allowCreate
                    />
                  </div>
                </div>
              </div>
            )}

            {tripType === "FLIGHT" && (
              <div className="grid gap-3 rounded-md border p-3">
                <div className="text-xs font-semibold text-muted-foreground">
                  {t("trips.flightExtraTitle")}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="grid gap-1.5">
                    <Label>{t("trips.fields.terminal")}</Label>
                    <Input
                      value={String(extra.terminal ?? "")}
                      onChange={(e) =>
                        setExtraField("terminal", e.target.value)
                      }
                      placeholder="T3"
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label>{t("trips.fields.boardingGate")}</Label>
                    <Input
                      value={String(extra.boardingGate ?? "")}
                      onChange={(e) =>
                        setExtraField("boardingGate", e.target.value)
                      }
                      placeholder="B16"
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label>{t("trips.fields.boardingTime")}</Label>
                    <Input
                      value={String(extra.boardingTime ?? "")}
                      onChange={(e) =>
                        setExtraField("boardingTime", e.target.value)
                      }
                      placeholder="19:05"
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label>{t("trips.fields.boardingSeq")}</Label>
                    <Input
                      value={String(extra.boardingSeq ?? "")}
                      onChange={(e) =>
                        setExtraField("boardingSeq", e.target.value)
                      }
                      placeholder="042"
                    />
                  </div>
                  <div className="grid gap-1.5 col-span-2">
                    <Label>{t("trips.fields.barcode")}</Label>
                    <Input
                      value={String(extra.barcode ?? "")}
                      onChange={(e) => setExtraField("barcode", e.target.value)}
                      placeholder="M1ZHANG/SAN ..."
                    />
                  </div>
                </div>
              </div>
            )}

            {customFields.length > 0 && (
              <div className="grid gap-3 rounded-md border p-3">
                <div className="text-xs font-semibold text-muted-foreground">
                  {t("trips.customExtraTitle")}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {customFields.map((field) => {
                    const usePreset =
                      field.inputType === "preset" ||
                      (field.options != null && field.options.length > 0);
                    const mergedOptions = usePreset
                      ? [
                          ...(field.options ?? []),
                          ...(suggestions?.extraFields?.[field.key] ?? []),
                        ]
                      : [];
                    return (
                      <div key={field.key} className="grid gap-1.5">
                        <Label>{field.label}</Label>
                        {usePreset ? (
                          <PresetSelect
                            value={String(extra[field.key] ?? "")}
                            onChange={(v) => setExtraField(field.key, v)}
                            options={mergedOptions}
                            placeholder={field.placeholder || field.label}
                            allowCreate
                          />
                        ) : (
                          <Input
                            value={String(extra[field.key] ?? "")}
                            onChange={(e) =>
                              setExtraField(field.key, e.target.value)
                            }
                            placeholder={field.placeholder}
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="grid gap-1.5">
              <Label>{t("trips.fields.remark")}</Label>
              <Input
                value={remark}
                onChange={(e) => setRemark(e.target.value)}
              />
            </div>
          </div>

          <div className="flex flex-col gap-3 lg:sticky lg:top-0 lg:col-span-5 lg:self-start">
            <Label>{t("trips.livePreview")}</Label>
            <div className="flex items-center justify-center rounded-lg border bg-muted/30 p-4">
              <TicketCardRenderer
                template={selectedTemplate}
                data={previewData}
                maxWidth={
                  (selectedTemplate?.aspectRatio ?? 1.5) < 0.8 ? 240 : 420
                }
              />
            </div>
          </div>

          <DialogFooter className="lg:col-span-12">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              {t("common.cancel")}
            </Button>
            <Button type="submit" loading={saving}>
              {saving ? t("common.saving") : t("common.save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default TripFormDialog;
