import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Rnd } from "react-rnd";
import { toast } from "sonner";
import {
  ImageIcon,
  PlusIcon,
  RotateCcwIcon,
  TrashIcon,
  XIcon,
  MoveUpIcon,
  MoveDownIcon,
} from "lucide-react";
import type {
  TicketCustomField,
  TicketElement,
  TicketElementType,
  TicketLayoutConfig,
  TicketTemplate,
  TripType,
} from "@/api/trips";
import {
  useCreateTicketTemplate,
  useUpdateTicketTemplate,
} from "@/hooks/queries/useTrips";
import { getErrorMessage } from "@/lib/error";
import {
  parseLayoutConfig,
  SAMPLE_TRIP_DATA,
  TEMPLATE_FIELD_PRESETS,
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
import { Popover, PopoverPopup, PopoverTrigger } from "@/components/ui/popover";
import FilePickerDialog from "@/components/shared/FilePickerDialog";
import TicketCardRenderer from "./TicketCardRenderer";

interface TicketTemplateEditorDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly template?: TicketTemplate | null;
}

const ASPECT_PRESETS = [
  { label: "横版车票 (1.50)", value: 1.498 },
  { label: "横版登机牌 (2.40)", value: 2.4 },
  { label: "竖版提示单 (0.52)", value: 0.52 },
  { label: "竖版电子票 (0.65)", value: 0.65 },
  { label: "卡片 (1.60)", value: 1.6 },
];

const round2 = (n: number) => Math.round(n * 100) / 100;
const MIN_ZOOM = 1;
const MAX_ZOOM = 5;

export const TicketTemplateEditorDialog = ({
  open,
  onOpenChange,
  template,
}: TicketTemplateEditorDialogProps) => {
  const { t } = useTranslation();
  const [viewportEl, setViewportEl] = useState<HTMLDivElement | null>(null);
  const [overlayEl, setOverlayEl] = useState<HTMLDivElement | null>(null);

  const [name, setName] = useState("");
  const [tripType, setTripType] = useState<TripType>("FLIGHT");
  const [aspectRatio, setAspectRatio] = useState(2.4);
  const [description, setDescription] = useState("");
  const [backgroundFileId, setBackgroundFileId] = useState<number | null>(null);
  const [backgroundUrl, setBackgroundUrl] = useState<string | null>(null);
  const [clearBgFile, setClearBgFile] = useState(false);
  const [layout, setLayout] = useState<TicketLayoutConfig>(() =>
    parseLayoutConfig(null),
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [canvasSize, setCanvasSize] = useState<{
    width: number;
    height: number;
  } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const zoomRef = useRef(zoom);
  const panRef = useRef(pan);
  const canvasSizeRef = useRef(canvasSize);
  const lastTrackpadPanRef = useRef(0);
  const panDragRef = useRef<{
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    button: number;
    moved: boolean;
  } | null>(null);
  zoomRef.current = zoom;
  panRef.current = pan;
  canvasSizeRef.current = canvasSize;

  const [bgPickerOpen, setBgPickerOpen] = useState(false);
  const [imagePickerElementId, setImagePickerElementId] = useState<
    string | null
  >(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);

  const resetZoomAndPan = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  useEffect(() => {
    setDeleteConfirmOpen(false);
  }, [selectedId]);

  const [newCustomKey, setNewCustomKey] = useState("");
  const [newCustomLabel, setNewCustomLabel] = useState("");
  const [newCustomInputType, setNewCustomInputType] = useState<
    "input" | "preset"
  >("input");
  const [customOptionDrafts, setCustomOptionDrafts] = useState<
    Record<string, string>
  >({});

  const createMutation = useCreateTicketTemplate();
  const updateMutation = useUpdateTicketTemplate();

  useEffect(() => {
    if (!open) {
      setCanvasSize(null);
      resetZoomAndPan();
      return;
    }
    resetZoomAndPan();
    if (template) {
      setName(template.name);
      setTripType(template.tripType);
      setAspectRatio(template.aspectRatio || 1.5);
      setDescription(template.description ?? "");
      setBackgroundFileId(template.backgroundFileId ?? null);
      setBackgroundUrl(template.backgroundUrl ?? null);
      setClearBgFile(false);
      setLayout(parseLayoutConfig(template.layoutConfig));
    } else {
      setName("");
      setTripType("FLIGHT");
      setAspectRatio(2.4);
      setDescription("");
      setBackgroundFileId(null);
      setBackgroundUrl(null);
      setClearBgFile(false);
      setLayout({
        version: 1,
        baseWidth: 560,
        background: {
          type: "solid",
          color: "#ffffff",
          borderColor: "#cbd5e1",
          borderRadius: 12,
        },
        customFields: [],
        elements: [
          {
            id: "header",
            type: "rect",
            label: "顶部色带",
            x: 0,
            y: 0,
            w: 100,
            h: 20,
            backgroundColor: "#0f766e",
          },
          {
            id: "carrier",
            type: "text",
            label: "承运人",
            x: 4,
            y: 4,
            w: 50,
            h: 12,
            binding: "{{carrierName}}",
            fontSize: 16,
            fontWeight: "bold",
            color: "#ffffff",
            align: "left",
          },
          {
            id: "route",
            type: "text",
            label: "出发-到达",
            x: 4,
            y: 28,
            w: 60,
            h: 18,
            binding: "{{departurePlace}} → {{arrivalPlace}}",
            fontSize: 22,
            fontWeight: "bold",
            color: "#0f172a",
            align: "left",
          },
          {
            id: "barcode",
            type: "barcode",
            label: "条形码",
            x: 4,
            y: 78,
            w: 64,
            h: 16,
            binding: "{{extra.barcode}}",
            color: "#0f172a",
          },
        ],
      });
    }
    setSelectedId(null);
    setNewCustomKey("");
    setNewCustomLabel("");
    setNewCustomInputType("input");
    setCustomOptionDrafts({});
  }, [open, template]);

  useEffect(() => {
    resetZoomAndPan();
  }, [aspectRatio, resetZoomAndPan]);

  useEffect(() => {
    if (!overlayEl || !open) return;
    let rafId = 0;
    const syncSize = () => {
      const width = overlayEl.clientWidth;
      const height = overlayEl.clientHeight;
      if (width <= 0 || height <= 0) return;
      const rect = overlayEl.getBoundingClientRect();
      const expectedScale = zoomRef.current;
      // Wait for any CSS transform scale animation to finish so react-rnd
      // measures offsetFromParent accurately on mount.
      if (
        Math.abs(rect.width - width * expectedScale) > 1.5 ||
        Math.abs(rect.height - height * expectedScale) > 1.5
      ) {
        rafId = requestAnimationFrame(syncSize);
        return;
      }
      setCanvasSize((prev) =>
        prev && prev.width === width && prev.height === height
          ? prev
          : { width, height },
      );
    };
    syncSize();
    rafId = requestAnimationFrame(syncSize);
    const obs = new ResizeObserver(syncSize);
    obs.observe(overlayEl);
    return () => {
      cancelAnimationFrame(rafId);
      obs.disconnect();
    };
  }, [overlayEl, aspectRatio, open]);

  const clampPan = useCallback(
    (x: number, y: number, targetZoom: number) => {
      if (targetZoom <= MIN_ZOOM) return { x: 0, y: 0 };
      const baseW = canvasSizeRef.current?.width ?? viewportEl?.clientWidth ?? 560;
      const baseH = canvasSizeRef.current?.height ?? viewportEl?.clientHeight ?? 280;
      const maxX = (baseW * targetZoom) / 2;
      const maxY = (baseH * targetZoom) / 2;
      return {
        x: Math.min(maxX, Math.max(-maxX, x)),
        y: Math.min(maxY, Math.max(-maxY, y)),
      };
    },
    [viewportEl],
  );

  useEffect(() => {
    if (!viewportEl || !open) return;

    const handleWheel = (e: WheelEvent) => {
      const currentZoom = zoomRef.current;
      const currentPan = panRef.current;
      const now = Date.now();

      // Trackpad pinch-to-zoom (ctrlKey/metaKey) always zooms.
      // Otherwise: at MIN_ZOOM only zoom-in (deltaY < 0); when zoomed in,
      // distinguish trackpad two-finger pan from discrete mouse wheel zoom.
      const isPinchOrCtrlWheel = e.ctrlKey || e.metaKey;
      const isTrackpadPan =
        !isPinchOrCtrlWheel &&
        currentZoom > MIN_ZOOM &&
        (Math.abs(e.deltaX) > 0 ||
          (e.deltaMode === 0 &&
            (Math.abs(e.deltaY) < 40 || now - lastTrackpadPanRef.current < 200)));

      if (isTrackpadPan) {
        e.preventDefault();
        lastTrackpadPanRef.current = now;
        const nextPan = clampPan(
          currentPan.x - e.deltaX,
          currentPan.y - e.deltaY,
          currentZoom,
        );
        panRef.current = nextPan;
        setPan(nextPan);
        return;
      }

      // Zoom gesture
      e.preventDefault();
      // Normalize wheel delta across mouse notches and trackpad pinch
      const rawDelta =
        e.deltaMode === 1
          ? e.deltaY * 32
          : e.deltaMode === 2
            ? e.deltaY * 400
            : e.deltaY;
      const sensitivity = isPinchOrCtrlWheel ? 0.01 : 0.0018;
      const factor = Math.exp(-rawDelta * sensitivity);
      const nextZoom = Math.min(
        MAX_ZOOM,
        Math.max(MIN_ZOOM, Math.round(currentZoom * factor * 1000) / 1000),
      );

      if (Math.abs(nextZoom - currentZoom) < 0.001) return;

      if (nextZoom <= MIN_ZOOM) {
        zoomRef.current = MIN_ZOOM;
        panRef.current = { x: 0, y: 0 };
        setZoom(MIN_ZOOM);
        setPan({ x: 0, y: 0 });
        return;
      }

      const rect = viewportEl.getBoundingClientRect();
      const cx = e.clientX - rect.left - rect.width / 2;
      const cy = e.clientY - rect.top - rect.height / 2;
      const ratio = nextZoom / currentZoom;
      const nextPan = clampPan(
        cx - (cx - currentPan.x) * ratio,
        cy - (cy - currentPan.y) * ratio,
        nextZoom,
      );

      zoomRef.current = nextZoom;
      panRef.current = nextPan;
      setZoom(nextZoom);
      setPan(nextPan);
    };

    viewportEl.addEventListener("wheel", handleWheel, { passive: false });
    return () => viewportEl.removeEventListener("wheel", handleWheel);
  }, [viewportEl, open, clampPan]);

  useEffect(() => {
    if (!isPanning) return;

    const handleMouseMove = (e: MouseEvent) => {
      const drag = panDragRef.current;
      if (!drag) return;
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      if (!drag.moved && Math.hypot(dx, dy) > 3) {
        drag.moved = true;
      }
      if (!drag.moved) return;
      const nextPan = clampPan(
        drag.originX + dx,
        drag.originY + dy,
        zoomRef.current,
      );
      panRef.current = nextPan;
      setPan(nextPan);
    };

    const handleMouseUp = () => {
      const drag = panDragRef.current;
      if (drag && !drag.moved && drag.button === 0) {
        setSelectedId(null);
      }
      panDragRef.current = null;
      setIsPanning(false);
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [isPanning, clampPan]);

  const handleViewportMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (zoomRef.current <= MIN_ZOOM) {
      if (e.button === 0) {
        setSelectedId(null);
      }
      return;
    }
    if (e.button !== 0 && e.button !== 1) return;
    e.preventDefault();
    panDragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      originX: panRef.current.x,
      originY: panRef.current.y,
      button: e.button,
      moved: false,
    };
    setIsPanning(true);
  };

  const selectedElement = useMemo(
    () => layout.elements.find((e) => e.id === selectedId) ?? null,
    [layout.elements, selectedId],
  );

  useEffect(() => {
    if (
      !open ||
      !selectedId ||
      bgPickerOpen ||
      !!imagePickerElementId ||
      deleteConfirmOpen
    )
      return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.key !== "ArrowUp" &&
        e.key !== "ArrowDown" &&
        e.key !== "ArrowLeft" &&
        e.key !== "ArrowRight"
      ) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable ||
          target.closest('[role="combobox"], [role="listbox"], [role="menu"]'))
      ) {
        return;
      }

      e.preventDefault();
      const pxStep = e.shiftKey ? 5 : 1;
      const stepX = canvasSize?.width
        ? (pxStep / canvasSize.width) * 100
        : e.shiftKey
          ? 1
          : 0.2;
      const stepY = canvasSize?.height
        ? (pxStep / canvasSize.height) * 100
        : e.shiftKey
          ? 1
          : 0.2;

      const dx =
        e.key === "ArrowLeft" ? -stepX : e.key === "ArrowRight" ? stepX : 0;
      const dy =
        e.key === "ArrowUp" ? -stepY : e.key === "ArrowDown" ? stepY : 0;

      setLayout((prev) => ({
        ...prev,
        elements: prev.elements.map((el) => {
          if (el.id !== selectedId) return el;
          const maxX = Math.max(0, 100 - el.w);
          const maxY = Math.max(0, 100 - el.h);
          return {
            ...el,
            x: round2(Math.min(maxX, Math.max(0, el.x + dx))),
            y: round2(Math.min(maxY, Math.max(0, el.y + dy))),
          };
        }),
      }));
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    open,
    selectedId,
    canvasSize,
    bgPickerOpen,
    imagePickerElementId,
    deleteConfirmOpen,
  ]);

  const updateElement = (id: string, patch: Partial<TicketElement>) => {
    setLayout((prev) => ({
      ...prev,
      elements: prev.elements.map((el) =>
        el.id === id ? { ...el, ...patch } : el,
      ),
    }));
  };

  const removeElement = (id: string) => {
    setLayout((prev) => ({
      ...prev,
      elements: prev.elements.filter((el) => el.id !== id),
    }));
    if (selectedId === id) setSelectedId(null);
  };

  const moveElementOrder = (id: string, delta: -1 | 1) => {
    setLayout((prev) => {
      const idx = prev.elements.findIndex((e) => e.id === id);
      const nextIdx = idx + delta;
      if (idx < 0 || nextIdx < 0 || nextIdx >= prev.elements.length)
        return prev;
      const copy = [...prev.elements];
      const [item] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, item);
      return { ...prev, elements: copy };
    });
  };

  const addElement = (
    type: TicketElementType,
    label: string,
    binding?: string,
  ) => {
    const id = `el-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const defaults: TicketElement = {
      id,
      type,
      label,
      x: 10,
      y: 35,
      w:
        type === "qrcode"
          ? 18
          : type === "image"
            ? 18
            : type === "barcode"
              ? 50
              : type === "divider"
                ? 80
                : 32,
      h:
        type === "qrcode"
          ? 28
          : type === "image"
            ? 24
            : type === "barcode"
              ? 15
              : type === "divider"
                ? 1
                : type === "rect"
                  ? 14
                  : 10,
      binding: binding ?? (type === "text" ? label : undefined),
      fontSize: 13,
      fontWeight: "semibold",
      color: "#111827",
      align: "left",
      backgroundColor: type === "rect" ? "#1e3a8a" : undefined,
      dashed: type === "divider" ? true : undefined,
      orientation: type === "divider" ? "horizontal" : undefined,
      objectFit: type === "image" ? "contain" : undefined,
      opacity: type === "image" ? 1 : undefined,
    };
    setLayout((prev) => ({ ...prev, elements: [...prev.elements, defaults] }));
    setSelectedId(id);
    if (type === "image") {
      setImagePickerElementId(id);
    }
  };

  const addCustomField = () => {
    const key = newCustomKey.trim().replace(/[^a-zA-Z0-9_]/g, "");
    const label = newCustomLabel.trim();
    if (!key || !label) return;
    const existing = layout.customFields ?? [];
    if (existing.some((f) => f.key === key)) {
      toast.error(t("trips.designer.duplicateFieldKey"));
      return;
    }
    const nextFields: TicketCustomField[] = [
      ...existing,
      {
        key,
        label,
        inputType: newCustomInputType,
      },
    ];
    setLayout((prev) => ({ ...prev, customFields: nextFields }));
    addElement("text", label, `{{extra.${key}}}`);
    setNewCustomKey("");
    setNewCustomLabel("");
    setNewCustomInputType("input");
  };

  const updateCustomField = (
    key: string,
    patch: Partial<TicketCustomField>,
  ) => {
    setLayout((prev) => ({
      ...prev,
      customFields: (prev.customFields ?? []).map((f) =>
        f.key === key ? { ...f, ...patch } : f,
      ),
    }));
  };

  const removeCustomField = (key: string) => {
    setLayout((prev) => ({
      ...prev,
      customFields: (prev.customFields ?? []).filter((f) => f.key !== key),
    }));
    setCustomOptionDrafts((prev) => {
      if (!(key in prev)) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const sampleData = useMemo(() => {
    const base = SAMPLE_TRIP_DATA[tripType];
    const customExtras: Record<string, unknown> = {};
    for (const f of layout.customFields ?? []) {
      customExtras[f.key] = f.placeholder || f.label;
    }
    return {
      ...base,
      extra: { ...(base.extra ?? {}), ...customExtras },
    };
  }, [tripType, layout.customFields]);

  const handleSave = async () => {
    if (!name.trim()) {
      toast.error(t("trips.designer.nameRequired"));
      return;
    }
    const serialized = JSON.stringify(layout);
    try {
      if (template) {
        await updateMutation.mutateAsync({
          id: template.id,
          data: {
            name: name.trim(),
            tripType,
            aspectRatio,
            backgroundColor: layout.background.color ?? "#ffffff",
            backgroundFileId: clearBgFile ? null : backgroundFileId,
            clearBackgroundFile: clearBgFile,
            layoutConfig: serialized,
            description: description.trim() || null,
          },
        });
        toast.success(t("trips.designer.updateSuccess"));
      } else {
        await createMutation.mutateAsync({
          name: name.trim(),
          tripType,
          aspectRatio,
          backgroundColor: layout.background.color ?? "#ffffff",
          backgroundFileId,
          layoutConfig: serialized,
          description: description.trim() || null,
        });
        toast.success(t("trips.designer.createSuccess"));
      }
      onOpenChange(false);
    } catch (err) {
      toast.error(getErrorMessage(err) ?? t("common.operationFailed"));
    }
  };

  const saving = createMutation.isPending || updateMutation.isPending;

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="flex h-[90vh] max-h-[90vh] flex-col overflow-hidden sm:max-w-6xl data-open:zoom-in-100 data-closed:zoom-out-100">
          <DialogHeader className="shrink-0">
            <DialogTitle>
              {template
                ? t("trips.designer.editTitle")
                : t("trips.designer.createTitle")}
            </DialogTitle>
            <DialogDescription>
              {t("trips.designer.subtitle")}
            </DialogDescription>
          </DialogHeader>

          <div className="grid min-h-0 flex-1 gap-6 overflow-y-auto lg:grid-cols-12 lg:overflow-hidden">
            {/* Left: Visual Drag-and-Drop Canvas */}
            <div className="flex min-h-0 flex-col gap-4 lg:col-span-7 lg:overflow-y-auto lg:pr-1">
              <div className="grid grid-cols-3 gap-3">
                <div className="grid gap-1">
                  <Label>{t("trips.designer.templateName")} *</Label>
                  <Input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={t("trips.designer.templateNamePlaceholder")}
                  />
                </div>
                <div className="grid gap-1">
                  <Label>{t("trips.fields.tripType")}</Label>
                  <Select
                    disabled={Boolean(template?.builtIn)}
                    value={tripType}
                    onValueChange={(v) => setTripType(v as TripType)}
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
                <div className="grid gap-1">
                  <Label>{t("trips.designer.aspectRatio")}</Label>
                  <Input
                    type="number"
                    step="0.05"
                    min="0.3"
                    max="4"
                    value={aspectRatio}
                    onChange={(e) =>
                      setAspectRatio(
                        Math.max(0.3, Number(e.target.value) || 1.5),
                      )
                    }
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {ASPECT_PRESETS.map((p) => (
                  <Button
                    key={p.label}
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs"
                    onClick={() => setAspectRatio(p.value)}
                  >
                    {p.label}
                  </Button>
                ))}
              </div>

              {/* Interactive Canvas */}
              <div
                ref={setViewportEl}
                className={`relative flex min-h-[280px] select-none items-center justify-center overflow-hidden rounded-lg border bg-muted/40 p-6 ${
                  isPanning
                    ? "cursor-grabbing"
                    : zoom > MIN_ZOOM
                      ? "cursor-grab"
                      : ""
                }`}
                onMouseDown={handleViewportMouseDown}
              >
                <div
                  className="relative w-full"
                  style={{
                    maxWidth: aspectRatio < 0.8 ? "270px" : "560px",
                    aspectRatio: String(aspectRatio),
                    transform:
                      zoom > MIN_ZOOM
                        ? `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`
                        : undefined,
                    transformOrigin: "center center",
                  }}
                >
                  <TicketCardRenderer
                    template={template}
                    layoutOverride={layout}
                    aspectRatioOverride={aspectRatio}
                    backgroundUrlOverride={clearBgFile ? null : backgroundUrl}
                    data={sampleData}
                  />
                  {/* Interactive react-rnd drag/resize overlay aligned to TicketCardRenderer inner padding box */}
                  <div ref={setOverlayEl} className="absolute inset-px">
                    {canvasSize &&
                      layout.elements.map((el) => {
                        const pxX = (el.x / 100) * canvasSize.width;
                        const pxY = (el.y / 100) * canvasSize.height;
                        const pxW = Math.max(
                          12,
                          (el.w / 100) * canvasSize.width,
                        );
                        const pxH = Math.max(
                          8,
                          (el.h / 100) * canvasSize.height,
                        );
                        const isSelected = selectedId === el.id;

                        return (
                          <Rnd
                            key={el.id}
                            bounds="parent"
                            scale={zoom}
                            size={{ width: pxW, height: pxH }}
                            position={{ x: pxX, y: pxY }}
                            onMouseDown={(e) => {
                              if (e.button === 1 && zoom > MIN_ZOOM) return;
                              e.stopPropagation();
                              if (document.activeElement instanceof HTMLElement) {
                                document.activeElement.blur();
                              }
                              setSelectedId(el.id);
                            }}
                            onDragStop={(_, d) => {
                              updateElement(el.id, {
                                x: round2((d.x / canvasSize.width) * 100),
                                y: round2((d.y / canvasSize.height) * 100),
                              });
                            }}
                            onResizeStop={(_, __, ref, ___, pos) => {
                              updateElement(el.id, {
                                w: round2(
                                  (ref.offsetWidth / canvasSize.width) * 100,
                                ),
                                h: round2(
                                  (ref.offsetHeight / canvasSize.height) * 100,
                                ),
                                x: round2((pos.x / canvasSize.width) * 100),
                                y: round2((pos.y / canvasSize.height) * 100),
                              });
                            }}
                            className={
                              isSelected
                                ? "z-20 cursor-move border-2 border-primary bg-primary/10"
                                : "z-10 cursor-move border border-transparent hover:border-primary/50"
                            }
                          >
                            <div
                              className="h-full w-full"
                              onClick={(e) => e.stopPropagation()}
                            />
                          </Rnd>
                        );
                      })}
                  </div>
                </div>

                {zoom > MIN_ZOOM && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="absolute right-2.5 bottom-2.5 z-30 h-7 gap-1.5 bg-background/90 px-2.5 text-xs shadow-sm backdrop-blur-sm"
                    onMouseDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      resetZoomAndPan();
                    }}
                  >
                    <RotateCcwIcon className="size-3.5" />
                    <span>
                      {Math.round(zoom * 100)}% · {t("trips.designer.resetZoom")}
                    </span>
                  </Button>
                )}
              </div>

              {/* Quick Insert Elements */}
              <div className="grid gap-2 rounded-lg border p-3">
                <div className="text-xs font-semibold text-muted-foreground">
                  {t("trips.designer.addElement")}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {TEMPLATE_FIELD_PRESETS[tripType].map((preset) => (
                    <Button
                      key={preset.label}
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs"
                      onClick={() =>
                        addElement(
                          preset.type ?? "text",
                          preset.label,
                          preset.binding,
                        )
                      }
                    >
                      <PlusIcon className="mr-1 size-3" />
                      {preset.label}
                    </Button>
                  ))}
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    className="h-7 text-xs"
                    onClick={() => addElement("text", "自定义文本", "固定文案")}
                  >
                    + {t("trips.designer.quickElements.text")}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    className="h-7 text-xs"
                    onClick={() => addElement("rect", "装饰色块")}
                  >
                    + {t("trips.designer.quickElements.rect")}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    className="h-7 text-xs"
                    onClick={() => addElement("divider", "虚线分隔")}
                  >
                    + {t("trips.designer.quickElements.divider")}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    className="h-7 text-xs"
                    onClick={() => addElement("arrow", "方向箭头")}
                  >
                    + {t("trips.designer.quickElements.arrow")}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    className="h-7 text-xs"
                    onClick={() =>
                      addElement("image", t("trips.designer.quickElements.image"))
                    }
                  >
                    + {t("trips.designer.quickElements.image")}
                  </Button>
                </div>
              </div>
            </div>

            {/* Right: Element Inspector & Custom Fields */}
            <div className="flex min-h-0 flex-col gap-4 lg:col-span-5 lg:overflow-y-auto lg:pr-1">
              {selectedElement ? (
                <div className="grid gap-3 rounded-lg border p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold">
                      {t("trips.designer.elementInspector")}:{" "}
                      {selectedElement.label || selectedElement.type}
                    </span>
                    <div className="flex gap-1">
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7"
                        title={t("trips.designer.layerUp")}
                        disabled={
                          layout.elements.findIndex(
                            (e) => e.id === selectedElement.id,
                          ) >=
                          layout.elements.length - 1
                        }
                        onClick={() => moveElementOrder(selectedElement.id, 1)}
                      >
                        <MoveUpIcon className="size-3.5" />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7"
                        title={t("trips.designer.layerDown")}
                        disabled={
                          layout.elements.findIndex(
                            (e) => e.id === selectedElement.id,
                          ) <= 0
                        }
                        onClick={() => moveElementOrder(selectedElement.id, -1)}
                      >
                        <MoveDownIcon className="size-3.5" />
                      </Button>
                      <Popover
                        open={deleteConfirmOpen}
                        onOpenChange={setDeleteConfirmOpen}
                      >
                        <PopoverTrigger
                          render={
                            <Button
                              type="button"
                              size="icon"
                              variant="destructive"
                              className="h-7 w-7"
                              title={t("common.delete")}
                            />
                          }
                        >
                          <TrashIcon className="size-3.5" />
                        </PopoverTrigger>
                        <PopoverPopup
                          side="top"
                          align="end"
                          className="w-56 p-3"
                        >
                          <p className="mb-3 text-xs leading-relaxed">
                            {t("trips.designer.deleteElementConfirm", {
                              name:
                                selectedElement.label || selectedElement.type,
                            })}
                          </p>
                          <div className="flex justify-end gap-1.5">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="h-7 px-2.5 text-xs"
                              onClick={() => setDeleteConfirmOpen(false)}
                            >
                              {t("common.cancel")}
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="destructive"
                              className="h-7 px-2.5 text-xs"
                              onClick={() => {
                                setDeleteConfirmOpen(false);
                                removeElement(selectedElement.id);
                              }}
                            >
                              {t("common.delete")}
                            </Button>
                          </div>
                        </PopoverPopup>
                      </Popover>
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-2">
                    {(["x", "y", "w", "h"] as const).map((axis) => (
                      <div key={axis} className="grid gap-1">
                        <Label className="text-xs uppercase">{axis}%</Label>
                        <Input
                          type="number"
                          step="0.5"
                          className="h-8 text-xs"
                          value={selectedElement[axis]}
                          onChange={(e) =>
                            updateElement(selectedElement.id, {
                              [axis]: Number(e.target.value) || 0,
                            })
                          }
                        />
                      </div>
                    ))}
                  </div>

                  {selectedElement.type !== "rect" &&
                    selectedElement.type !== "divider" &&
                    selectedElement.type !== "arrow" &&
                    selectedElement.type !== "image" && (
                      <div className="grid gap-1">
                        <Label className="text-xs">
                          {t("trips.designer.binding")}
                        </Label>
                        <Input
                          className="h-8 font-mono text-xs"
                          value={selectedElement.binding ?? ""}
                          onChange={(e) =>
                            updateElement(selectedElement.id, {
                              binding: e.target.value,
                            })
                          }
                        />
                      </div>
                    )}

                  {selectedElement.type === "image" && (
                    <div className="grid gap-2">
                      <Label className="text-xs">
                        {t("trips.designer.imageSource")}
                      </Label>
                      <div className="flex items-center gap-2">
                        {selectedElement.imageUrl && (
                          <img
                            src={selectedElement.imageUrl}
                            alt={selectedElement.label || "image"}
                            className="size-10 shrink-0 rounded border bg-muted object-contain p-0.5"
                          />
                        )}
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-8 text-xs"
                          onClick={() =>
                            setImagePickerElementId(selectedElement.id)
                          }
                        >
                          <ImageIcon className="mr-1.5 size-3.5" />
                          {selectedElement.imageUrl
                            ? t("trips.designer.replaceImage")
                            : t("trips.designer.selectImage")}
                        </Button>
                        {selectedElement.imageUrl && (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="h-8 text-xs text-muted-foreground"
                            onClick={() =>
                              updateElement(selectedElement.id, {
                                imageUrl: undefined,
                                imageFileId: undefined,
                              })
                            }
                          >
                            {t("trips.designer.clearImage")}
                          </Button>
                        )}
                      </div>
                      <Input
                        className="h-8 font-mono text-xs"
                        placeholder={t("trips.designer.imageUrlPlaceholder")}
                        value={selectedElement.imageUrl ?? ""}
                        onChange={(e) =>
                          updateElement(selectedElement.id, {
                            imageUrl: e.target.value || undefined,
                            imageFileId: undefined,
                          })
                        }
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-3 gap-2">
                    {selectedElement.type === "text" && (
                      <>
                        <div className="grid gap-1">
                          <Label className="text-xs">
                            {t("trips.designer.fontSize")}
                          </Label>
                          <Input
                            type="number"
                            className="h-8 text-xs"
                            value={selectedElement.fontSize ?? 12}
                            onChange={(e) =>
                              updateElement(selectedElement.id, {
                                fontSize: Number(e.target.value) || 12,
                              })
                            }
                          />
                        </div>
                        <div className="grid gap-1">
                          <Label className="text-xs">
                            {t("trips.designer.fontWeight")}
                          </Label>
                          <Select
                            value={selectedElement.fontWeight ?? "normal"}
                            onValueChange={(v) =>
                              updateElement(selectedElement.id, {
                                fontWeight: v as "normal" | "semibold" | "bold",
                              })
                            }
                          >
                            <SelectTrigger className="h-8 text-xs">
                              <SelectValue>
                                {t(
                                  `trips.designer.fontWeights.${selectedElement.fontWeight ?? "normal"}`,
                                )}
                              </SelectValue>
                            </SelectTrigger>
                            <SelectPopup>
                              <SelectItem value="normal">
                                {t("trips.designer.fontWeights.normal")}
                              </SelectItem>
                              <SelectItem value="semibold">
                                {t("trips.designer.fontWeights.semibold")}
                              </SelectItem>
                              <SelectItem value="bold">
                                {t("trips.designer.fontWeights.bold")}
                              </SelectItem>
                            </SelectPopup>
                          </Select>
                        </div>
                        <div className="grid gap-1">
                          <Label className="text-xs">
                            {t("trips.designer.align")}
                          </Label>
                          <Select
                            value={selectedElement.align ?? "left"}
                            onValueChange={(v) =>
                              updateElement(selectedElement.id, {
                                align: v as "left" | "center" | "right",
                              })
                            }
                          >
                            <SelectTrigger className="h-8 text-xs">
                              <SelectValue>
                                {t(
                                  `trips.designer.aligns.${selectedElement.align ?? "left"}`,
                                )}
                              </SelectValue>
                            </SelectTrigger>
                            <SelectPopup>
                              <SelectItem value="left">
                                {t("trips.designer.aligns.left")}
                              </SelectItem>
                              <SelectItem value="center">
                                {t("trips.designer.aligns.center")}
                              </SelectItem>
                              <SelectItem value="right">
                                {t("trips.designer.aligns.right")}
                              </SelectItem>
                            </SelectPopup>
                          </Select>
                        </div>
                        <div className="grid gap-1">
                          <Label className="text-xs">
                            {t("trips.designer.fontFamily")}
                          </Label>
                          <Select
                            value={selectedElement.fontFamily ?? "sans"}
                            onValueChange={(v) =>
                              updateElement(selectedElement.id, {
                                fontFamily: v as "sans" | "serif" | "mono",
                              })
                            }
                          >
                            <SelectTrigger className="h-8 text-xs">
                              <SelectValue>
                                {t(
                                  `trips.designer.fontFamilies.${selectedElement.fontFamily ?? "sans"}`,
                                )}
                              </SelectValue>
                            </SelectTrigger>
                            <SelectPopup>
                              <SelectItem value="sans">
                                {t("trips.designer.fontFamilies.sans")}
                              </SelectItem>
                              <SelectItem value="serif">
                                {t("trips.designer.fontFamilies.serif")}
                              </SelectItem>
                              <SelectItem value="mono">
                                {t("trips.designer.fontFamilies.mono")}
                              </SelectItem>
                            </SelectPopup>
                          </Select>
                        </div>
                        <div className="grid gap-1">
                          <Label className="text-xs">
                            {t("trips.designer.maxLines")}
                          </Label>
                          <Input
                            type="number"
                            min="1"
                            max="20"
                            className="h-8 text-xs"
                            value={selectedElement.maxLines ?? 1}
                            onChange={(e) =>
                              updateElement(selectedElement.id, {
                                maxLines: Math.max(
                                  1,
                                  Number(e.target.value) || 1,
                                ),
                              })
                            }
                          />
                        </div>
                        <div className="grid gap-1">
                          <Label className="text-xs">
                            {t("trips.designer.lineHeight")}
                          </Label>
                          <Input
                            type="number"
                            min="0.8"
                            max="3"
                            step="0.05"
                            className="h-8 text-xs"
                            value={selectedElement.lineHeight ?? 1.25}
                            onChange={(e) =>
                              updateElement(selectedElement.id, {
                                lineHeight: Math.max(
                                  0.8,
                                  Math.min(3, Number(e.target.value) || 1.25),
                                ),
                              })
                            }
                          />
                        </div>
                        <div className="grid gap-1">
                          <Label className="text-xs">
                            {t("trips.designer.textBgColor")}
                          </Label>
                          <div className="flex gap-1">
                            <Input
                              type="color"
                              className="h-8 p-1"
                              value={
                                selectedElement.backgroundColor ?? "#ffffff"
                              }
                              onChange={(e) =>
                                updateElement(selectedElement.id, {
                                  backgroundColor: e.target.value,
                                })
                              }
                            />
                            {selectedElement.backgroundColor && (
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                className="h-8 w-8 shrink-0"
                                onClick={() =>
                                  updateElement(selectedElement.id, {
                                    backgroundColor: undefined,
                                  })
                                }
                              >
                                <XIcon className="size-3.5" />
                              </Button>
                            )}
                          </div>
                        </div>
                      </>
                    )}

                    {selectedElement.type === "badges" && (
                      <div className="grid gap-1">
                        <Label className="text-xs">
                          {t("trips.designer.fontSize")}
                        </Label>
                        <Input
                          type="number"
                          min="6"
                          max="48"
                          className="h-8 text-xs"
                          value={selectedElement.fontSize ?? 10}
                          onChange={(e) =>
                            updateElement(selectedElement.id, {
                              fontSize: Math.max(
                                6,
                                Number(e.target.value) || 10,
                              ),
                            })
                          }
                        />
                      </div>
                    )}

                    {selectedElement.type === "rect" && (
                      <div className="grid gap-1">
                        <Label className="text-xs">
                          {t("trips.designer.borderRadius")}
                        </Label>
                        <Input
                          type="number"
                          min="0"
                          max="40"
                          step="1"
                          className="h-8 text-xs"
                          value={selectedElement.borderRadius ?? 0}
                          onChange={(e) =>
                            updateElement(selectedElement.id, {
                              borderRadius: Math.max(
                                0,
                                Number(e.target.value) || 0,
                              ),
                            })
                          }
                        />
                      </div>
                    )}

                    {selectedElement.type === "divider" && (
                      <>
                        <div className="grid gap-1">
                          <Label className="text-xs">
                            {t("trips.designer.dividerStyle")}
                          </Label>
                          <Select
                            value={
                              selectedElement.dashed !== false
                                ? "dashed"
                                : "solid"
                            }
                            onValueChange={(v) =>
                              updateElement(selectedElement.id, {
                                dashed: v === "dashed",
                              })
                            }
                          >
                            <SelectTrigger className="h-8 text-xs">
                              <SelectValue>
                                {t(
                                  `trips.designer.borderStyles.${selectedElement.dashed !== false ? "dashed" : "solid"}`,
                                )}
                              </SelectValue>
                            </SelectTrigger>
                            <SelectPopup>
                              <SelectItem value="dashed">
                                {t("trips.designer.borderStyles.dashed")}
                              </SelectItem>
                              <SelectItem value="solid">
                                {t("trips.designer.borderStyles.solid")}
                              </SelectItem>
                            </SelectPopup>
                          </Select>
                        </div>
                        <div className="grid gap-1">
                          <Label className="text-xs">
                            {t("trips.designer.dividerOrientation")}
                          </Label>
                          <Select
                            value={selectedElement.orientation ?? "horizontal"}
                            onValueChange={(v) =>
                              updateElement(selectedElement.id, {
                                orientation: v as "horizontal" | "vertical",
                              })
                            }
                          >
                            <SelectTrigger className="h-8 text-xs">
                              <SelectValue>
                                {t(
                                  `trips.designer.orientations.${selectedElement.orientation ?? "horizontal"}`,
                                )}
                              </SelectValue>
                            </SelectTrigger>
                            <SelectPopup>
                              <SelectItem value="horizontal">
                                {t("trips.designer.orientations.horizontal")}
                              </SelectItem>
                              <SelectItem value="vertical">
                                {t("trips.designer.orientations.vertical")}
                              </SelectItem>
                            </SelectPopup>
                          </Select>
                        </div>
                      </>
                    )}

                    {selectedElement.type === "image" && (
                      <>
                        <div className="grid gap-1">
                          <Label className="text-xs">
                            {t("trips.designer.objectFit")}
                          </Label>
                          <Select
                            value={selectedElement.objectFit ?? "contain"}
                            onValueChange={(v) =>
                              updateElement(selectedElement.id, {
                                objectFit: v as "contain" | "cover" | "fill",
                              })
                            }
                          >
                            <SelectTrigger className="h-8 text-xs">
                              <SelectValue>
                                {t(
                                  `trips.designer.objectFits.${selectedElement.objectFit ?? "contain"}`,
                                )}
                              </SelectValue>
                            </SelectTrigger>
                            <SelectPopup>
                              <SelectItem value="contain">
                                {t("trips.designer.objectFits.contain")}
                              </SelectItem>
                              <SelectItem value="cover">
                                {t("trips.designer.objectFits.cover")}
                              </SelectItem>
                              <SelectItem value="fill">
                                {t("trips.designer.objectFits.fill")}
                              </SelectItem>
                            </SelectPopup>
                          </Select>
                        </div>
                        <div className="grid gap-1">
                          <Label className="text-xs">
                            {t("trips.designer.opacity")} (%)
                          </Label>
                          <Input
                            type="number"
                            min={0}
                            max={100}
                            className="h-8 text-xs"
                            value={Math.round(
                              (selectedElement.opacity ?? 1) * 100,
                            )}
                            onChange={(e) => {
                              const pct = Math.min(
                                100,
                                Math.max(0, Number(e.target.value) || 0),
                              );
                              updateElement(selectedElement.id, {
                                opacity: Math.round(pct) / 100,
                              });
                            }}
                          />
                        </div>
                        <div className="grid gap-1">
                          <Label className="text-xs">
                            {t("trips.designer.borderRadius")}
                          </Label>
                          <Input
                            type="number"
                            min={0}
                            className="h-8 text-xs"
                            value={selectedElement.borderRadius ?? 0}
                            onChange={(e) =>
                              updateElement(selectedElement.id, {
                                borderRadius: Math.max(
                                  0,
                                  Number(e.target.value) || 0,
                                ),
                              })
                            }
                          />
                        </div>
                      </>
                    )}

                    {selectedElement.type !== "image" && (
                      <div className="grid gap-1">
                        <Label className="text-xs">
                          {t("trips.designer.color")}
                        </Label>
                        <Input
                          type="color"
                          className="h-8 p-1"
                          value={
                            selectedElement.type === "rect"
                              ? (selectedElement.backgroundColor ?? "#1e3a8a")
                              : (selectedElement.color ?? "#111827")
                          }
                          onChange={(e) =>
                            updateElement(
                              selectedElement.id,
                              selectedElement.type === "rect"
                                ? { backgroundColor: e.target.value }
                                : selectedElement.type === "badges"
                                  ? {
                                      color: e.target.value,
                                      borderColor: e.target.value,
                                    }
                                  : { color: e.target.value },
                            )
                          }
                        />
                      </div>
                    )}

                    <div className="grid gap-1">
                      <Label className="text-xs">
                        {t("trips.designer.rotation")}
                      </Label>
                      <Input
                        type="number"
                        className="h-8 text-xs"
                        value={selectedElement.rotation ?? 0}
                        onChange={(e) =>
                          updateElement(selectedElement.id, {
                            rotation: Number(e.target.value) || 0,
                          })
                        }
                      />
                    </div>
                  </div>

                  {selectedElement.type === "text" && (
                    <div className="grid gap-2.5 border-t pt-3">
                      <div className="text-xs font-medium text-muted-foreground">
                        {t("trips.designer.borderTitle")}
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <div className="grid gap-1">
                          <Label className="text-xs">
                            {t("trips.designer.borderStyle")}
                          </Label>
                          <Select
                            value={selectedElement.borderStyle ?? "none"}
                            onValueChange={(v) => {
                              const nextStyle = v as
                                | "none"
                                | "solid"
                                | "dashed"
                                | "dotted";
                              updateElement(selectedElement.id, {
                                borderStyle: nextStyle,
                                borderWidth:
                                  nextStyle !== "none"
                                    ? (selectedElement.borderWidth ?? 1)
                                    : selectedElement.borderWidth,
                                borderColor:
                                  nextStyle !== "none"
                                    ? (selectedElement.borderColor ??
                                      selectedElement.color ??
                                      "#111827")
                                    : selectedElement.borderColor,
                                borderDashArray:
                                  nextStyle === "dashed"
                                    ? (selectedElement.borderDashArray ?? "6 4")
                                    : selectedElement.borderDashArray,
                              });
                            }}
                          >
                            <SelectTrigger className="h-8 text-xs">
                              <SelectValue>
                                {t(
                                  `trips.designer.borderStyles.${selectedElement.borderStyle ?? "none"}`,
                                )}
                              </SelectValue>
                            </SelectTrigger>
                            <SelectPopup>
                              <SelectItem value="none">
                                {t("trips.designer.borderStyles.none")}
                              </SelectItem>
                              <SelectItem value="solid">
                                {t("trips.designer.borderStyles.solid")}
                              </SelectItem>
                              <SelectItem value="dashed">
                                {t("trips.designer.borderStyles.dashed")}
                              </SelectItem>
                              <SelectItem value="dotted">
                                {t("trips.designer.borderStyles.dotted")}
                              </SelectItem>
                            </SelectPopup>
                          </Select>
                        </div>

                        {selectedElement.borderStyle &&
                          selectedElement.borderStyle !== "none" && (
                            <>
                              <div className="grid gap-1">
                                <Label className="text-xs">
                                  {t("trips.designer.borderColor")}
                                </Label>
                                <Input
                                  type="color"
                                  className="h-8 p-1"
                                  value={
                                    selectedElement.borderColor ??
                                    selectedElement.color ??
                                    "#111827"
                                  }
                                  onChange={(e) =>
                                    updateElement(selectedElement.id, {
                                      borderColor: e.target.value,
                                    })
                                  }
                                />
                              </div>
                              <div className="grid gap-1">
                                <Label className="text-xs">
                                  {t("trips.designer.borderWidth")}
                                </Label>
                                <Input
                                  type="number"
                                  step="0.5"
                                  min="0.5"
                                  max="10"
                                  className="h-8 text-xs"
                                  value={selectedElement.borderWidth ?? 1}
                                  onChange={(e) =>
                                    updateElement(selectedElement.id, {
                                      borderWidth: Math.max(
                                        0.5,
                                        Number(e.target.value) || 1,
                                      ),
                                    })
                                  }
                                />
                              </div>
                            </>
                          )}
                      </div>

                      {selectedElement.borderStyle &&
                        selectedElement.borderStyle !== "none" && (
                          <>
                            <div className="grid grid-cols-2 gap-2">
                              <div className="grid gap-1">
                                <Label className="text-xs">
                                  {t("trips.designer.borderRadius")}
                                </Label>
                                <Input
                                  type="number"
                                  step="1"
                                  min="0"
                                  max="30"
                                  className="h-8 text-xs"
                                  value={selectedElement.borderRadius ?? 0}
                                  onChange={(e) =>
                                    updateElement(selectedElement.id, {
                                      borderRadius: Math.max(
                                        0,
                                        Number(e.target.value) || 0,
                                      ),
                                    })
                                  }
                                />
                              </div>
                              <div className="grid gap-1">
                                <Label className="text-xs">
                                  {t("trips.designer.padding")}
                                </Label>
                                <Input
                                  type="number"
                                  step="1"
                                  min="0"
                                  max="24"
                                  className="h-8 text-xs"
                                  value={selectedElement.padding ?? 4}
                                  onChange={(e) =>
                                    updateElement(selectedElement.id, {
                                      padding: Math.max(
                                        0,
                                        Number(e.target.value) || 0,
                                      ),
                                    })
                                  }
                                />
                              </div>
                            </div>

                            {selectedElement.borderStyle === "dashed" && (
                              <div className="grid gap-1.5">
                                <Label className="text-xs">
                                  {t("trips.designer.borderDashArray")}
                                </Label>
                                <div className="flex flex-wrap gap-1">
                                  {[
                                    { key: "short", val: "3 2" },
                                    { key: "medium", val: "6 4" },
                                    { key: "long", val: "12 6" },
                                    { key: "sparse", val: "6 8" },
                                    { key: "dashDot", val: "8 3 2 3" },
                                  ].map((preset) => (
                                    <Button
                                      key={preset.key}
                                      type="button"
                                      size="sm"
                                      variant={
                                        (selectedElement.borderDashArray ??
                                          "6 4") === preset.val
                                          ? "default"
                                          : "outline"
                                      }
                                      className="h-6 px-2 text-[11px]"
                                      onClick={() =>
                                        updateElement(selectedElement.id, {
                                          borderDashArray: preset.val,
                                        })
                                      }
                                    >
                                      {t(
                                        `trips.designer.dashPresets.${preset.key}`,
                                      )}
                                    </Button>
                                  ))}
                                </div>
                                <Input
                                  className="h-8 font-mono text-xs"
                                  value={
                                    selectedElement.borderDashArray ?? "6 4"
                                  }
                                  onChange={(e) =>
                                    updateElement(selectedElement.id, {
                                      borderDashArray: e.target.value,
                                    })
                                  }
                                  placeholder="6 4"
                                />
                              </div>
                            )}
                          </>
                        )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="grid gap-3 rounded-lg border p-4">
                  <div className="text-sm font-semibold">
                    {t("trips.designer.bgSettings")}
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="grid gap-1">
                      <Label className="text-xs">
                        {t("trips.designer.bgType")}
                      </Label>
                      <Select
                        value={layout.background.type}
                        onValueChange={(v) => {
                          const nextType = v as "solid" | "gradient" | "image";
                          setLayout((prev) => ({
                            ...prev,
                            background:
                              nextType === "gradient"
                                ? {
                                    ...prev.background,
                                    type: "gradient",
                                    gradientFrom:
                                      prev.background.gradientFrom ?? "#cce6f8",
                                    gradientTo:
                                      prev.background.gradientTo ?? "#f8fafc",
                                  }
                                : {
                                    ...prev.background,
                                    type: nextType,
                                    color:
                                      prev.background.color ??
                                      prev.background.gradientFrom ??
                                      "#ffffff",
                                  },
                          }));
                        }}
                      >
                        <SelectTrigger className="h-8 text-xs">
                          <SelectValue>
                            {t(
                              `trips.designer.bgTypes.${layout.background.type}`,
                            )}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectPopup>
                          <SelectItem value="solid">
                            {t("trips.designer.bgTypes.solid")}
                          </SelectItem>
                          <SelectItem value="gradient">
                            {t("trips.designer.bgTypes.gradient")}
                          </SelectItem>
                        </SelectPopup>
                      </Select>
                    </div>

                    <div className="grid gap-1">
                      <Label className="text-xs">
                        {layout.background.type === "gradient"
                          ? t("trips.designer.gradientFrom")
                          : t("trips.designer.bgColor")}
                      </Label>
                      <Input
                        type="color"
                        className="h-8 p-1"
                        value={
                          layout.background.type === "gradient"
                            ? (layout.background.gradientFrom ?? "#cce6f8")
                            : (layout.background.color ?? "#ffffff")
                        }
                        onChange={(e) =>
                          setLayout((prev) => ({
                            ...prev,
                            background:
                              prev.background.type === "gradient"
                                ? {
                                    ...prev.background,
                                    gradientFrom: e.target.value,
                                    color: e.target.value,
                                  }
                                : { ...prev.background, color: e.target.value },
                          }))
                        }
                      />
                    </div>
                  </div>

                  {layout.background.type === "gradient" && (
                    <div className="grid grid-cols-2 gap-3">
                      <div className="grid gap-1">
                        <Label className="text-xs">
                          {t("trips.designer.gradientTo")}
                        </Label>
                        <Input
                          type="color"
                          className="h-8 p-1"
                          value={layout.background.gradientTo ?? "#f8fafc"}
                          onChange={(e) =>
                            setLayout((prev) => ({
                              ...prev,
                              background: {
                                ...prev.background,
                                gradientTo: e.target.value,
                              },
                            }))
                          }
                        />
                      </div>
                      <div className="grid gap-1">
                        <Label className="text-xs">
                          {t("trips.designer.gradientAngle")} (°)
                        </Label>
                        <Input
                          type="number"
                          min="0"
                          max="360"
                          step="15"
                          className="h-8 text-xs"
                          value={layout.background.gradientAngle ?? 180}
                          onChange={(e) =>
                            setLayout((prev) => ({
                              ...prev,
                              background: {
                                ...prev.background,
                                gradientAngle: Number(e.target.value) || 0,
                              },
                            }))
                          }
                        />
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-3">
                    <div className="grid gap-1">
                      <Label className="text-xs">
                        {t("trips.designer.cardBorderColor")}
                      </Label>
                      <Input
                        type="color"
                        className="h-8 p-1"
                        value={layout.background.borderColor ?? "#cbd5e1"}
                        onChange={(e) =>
                          setLayout((prev) => ({
                            ...prev,
                            background: {
                              ...prev.background,
                              borderColor: e.target.value,
                            },
                          }))
                        }
                      />
                    </div>
                    <div className="grid gap-1">
                      <Label className="text-xs">
                        {t("trips.designer.cardBorderRadius")}
                      </Label>
                      <Input
                        type="number"
                        min="0"
                        max="40"
                        step="1"
                        className="h-8 text-xs"
                        value={layout.background.borderRadius ?? 12}
                        onChange={(e) =>
                          setLayout((prev) => ({
                            ...prev,
                            background: {
                              ...prev.background,
                              borderRadius: Math.max(
                                0,
                                Number(e.target.value) || 0,
                              ),
                            },
                          }))
                        }
                      />
                    </div>
                  </div>

                  <div className="grid gap-1">
                    <Label className="text-xs">
                      {t("trips.designer.bgImage")}
                    </Label>
                    <div className="flex gap-1">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-8 flex-1 text-xs"
                        onClick={() => setBgPickerOpen(true)}
                      >
                        <ImageIcon className="mr-1 size-3.5" />
                        {backgroundFileId && !clearBgFile
                          ? t("trips.designer.changeBg")
                          : t("trips.designer.pickBg")}
                      </Button>
                      {backgroundFileId && !clearBgFile && (
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8"
                          onClick={() => {
                            setClearBgFile(true);
                            setBackgroundUrl(null);
                          }}
                        >
                          <XIcon className="size-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>

                  <p className="border-t pt-2 text-xs text-muted-foreground">
                    {t("trips.designer.selectHint")}
                  </p>
                </div>
              )}

              {/* Custom Fields for Extensibility */}
              <div className="grid gap-2 rounded-lg border p-3">
                <div className="text-xs font-semibold text-muted-foreground">
                  {t("trips.designer.customFieldsTitle")}
                </div>
                <div className="flex gap-2">
                  <Input
                    className="h-8 text-xs"
                    placeholder={t("trips.designer.customFieldKeyPlaceholder")}
                    value={newCustomKey}
                    onChange={(e) => setNewCustomKey(e.target.value)}
                  />
                  <Input
                    className="h-8 text-xs"
                    placeholder={t(
                      "trips.designer.customFieldLabelPlaceholder",
                    )}
                    value={newCustomLabel}
                    onChange={(e) => setNewCustomLabel(e.target.value)}
                  />
                  <Select
                    value={newCustomInputType}
                    onValueChange={(v) =>
                      setNewCustomInputType(v as "input" | "preset")
                    }
                  >
                    <SelectTrigger className="h-8 w-28 shrink-0 text-xs">
                      <SelectValue>
                        {t(
                          `trips.designer.customFieldTypes.${newCustomInputType}`,
                        )}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectPopup>
                      <SelectItem value="input">
                        {t("trips.designer.customFieldTypes.input")}
                      </SelectItem>
                      <SelectItem value="preset">
                        {t("trips.designer.customFieldTypes.preset")}
                      </SelectItem>
                    </SelectPopup>
                  </Select>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-8 shrink-0"
                    onClick={addCustomField}
                  >
                    <PlusIcon className="size-3.5" />
                  </Button>
                </div>
                {(layout.customFields ?? []).length > 0 && (
                  <div className="grid gap-2 pt-1">
                    {(layout.customFields ?? []).map((f) => {
                      const fieldType: "input" | "preset" =
                        f.inputType === "preset" ||
                        (f.options != null && f.options.length > 0)
                          ? "preset"
                          : "input";
                      const rawOptions =
                        customOptionDrafts[f.key] ?? (f.options ?? []).join(", ");
                      return (
                        <div
                          key={f.key}
                          className="grid gap-1.5 rounded-md border bg-muted/40 p-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-xs font-medium">
                              {f.label}{" "}
                              <span className="font-mono text-muted-foreground">
                                ({f.key})
                              </span>
                            </span>
                            <div className="flex items-center gap-1.5">
                              <Select
                                value={fieldType}
                                onValueChange={(v) => {
                                  const nextType = v as "input" | "preset";
                                  updateCustomField(f.key, {
                                    inputType: nextType,
                                    ...(nextType === "input"
                                      ? { options: undefined }
                                      : {}),
                                  });
                                }}
                              >
                                <SelectTrigger className="h-7 w-24 text-xs">
                                  <SelectValue>
                                    {t(
                                      `trips.designer.customFieldTypes.${fieldType}`,
                                    )}
                                  </SelectValue>
                                </SelectTrigger>
                                <SelectPopup>
                                  <SelectItem value="input">
                                    {t("trips.designer.customFieldTypes.input")}
                                  </SelectItem>
                                  <SelectItem value="preset">
                                    {t(
                                      "trips.designer.customFieldTypes.preset",
                                    )}
                                  </SelectItem>
                                </SelectPopup>
                              </Select>
                              <button
                                type="button"
                                className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                                onClick={() => removeCustomField(f.key)}
                                title={t("common.delete")}
                              >
                                <XIcon className="size-3.5" />
                              </button>
                            </div>
                          </div>
                          {fieldType === "preset" && (
                            <Input
                              className="h-7 bg-background text-xs"
                              placeholder={t(
                                "trips.designer.customFieldOptionsPlaceholder",
                              )}
                              value={rawOptions}
                              onChange={(e) => {
                                const val = e.target.value;
                                setCustomOptionDrafts((prev) => ({
                                  ...prev,
                                  [f.key]: val,
                                }));
                                const parsed = val
                                  .split(/[,，]/)
                                  .map((s) => s.trim())
                                  .filter(Boolean);
                                updateCustomField(f.key, {
                                  inputType: "preset",
                                  options:
                                    parsed.length > 0 ? parsed : undefined,
                                });
                              }}
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="grid gap-1">
                <Label className="text-xs">
                  {t("trips.designer.description")}
                </Label>
                <Input
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
            </div>
          </div>

          <DialogFooter className="shrink-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              {t("common.cancel")}
            </Button>
            <Button type="button" onClick={handleSave} loading={saving}>
              {saving ? t("common.saving") : t("common.save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <FilePickerDialog
        open={bgPickerOpen}
        onClose={() => setBgPickerOpen(false)}
        onSelect={(files) => {
          const picked = files[0];
          if (picked) {
            setBackgroundFileId(picked.id);
            setBackgroundUrl(picked.url);
            setClearBgFile(false);
          }
          setBgPickerOpen(false);
        }}
        accept="image/*"
        multiple={false}
      />

      <FilePickerDialog
        open={!!imagePickerElementId}
        onClose={() => setImagePickerElementId(null)}
        onSelect={(files) => {
          const picked = files[0];
          if (picked && imagePickerElementId) {
            updateElement(imagePickerElementId, {
              imageFileId: picked.id,
              imageUrl: picked.url,
              label: picked.originalFilename || t("trips.designer.quickElements.image"),
            });
          }
          setImagePickerElementId(null);
        }}
        accept="image/*"
        multiple={false}
      />
    </>
  );
};

export default TicketTemplateEditorDialog;
