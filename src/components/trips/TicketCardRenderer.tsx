import { useEffect, useMemo, useRef, useState } from "react";
import QRCode from "qrcode";
import axios from "@/api/axios";
import type {
  TicketElement,
  TicketLayoutConfig,
  TicketTemplate,
} from "@/api/trips";
import {
  encodeCode128Bars,
  evaluateBadges,
  evaluateBinding,
  parseLayoutConfig,
  type TicketRenderData,
} from "@/lib/ticketRendererUtils";
import blueTicketBg from "@/assets/tickets/blueTicket.webp";
import redTicketBg from "@/assets/tickets/redTicket.webp";
import { cn } from "@/lib/utils";

const BUILTIN_TICKET_BACKGROUNDS: Record<string, string> = {
  "train-blue": blueTicketBg,
  "train-red": redTicketBg,
};

interface QrCodeSvgProps {
  readonly value: string;
  readonly color?: string;
}

const QrCodeSvg = ({ value, color = "#111827" }: QrCodeSvgProps) => {
  const [svgMarkup, setSvgMarkup] = useState<string>("");

  useEffect(() => {
    let active = true;
    const text = value?.trim() || "12306";
    QRCode.toString(text, {
      type: "svg",
      margin: 0,
      color: { dark: color, light: "#00000000" },
    })
      .then((svg) => {
        if (active) setSvgMarkup(svg);
      })
      .catch(() => {
        if (active) setSvgMarkup("");
      });
    return () => {
      active = false;
    };
  }, [value, color]);

  if (!svgMarkup) return null;
  return (
    <div
      className="h-full w-full [&>svg]:h-full [&>svg]:w-full"
      dangerouslySetInnerHTML={{ __html: svgMarkup }}
    />
  );
};

interface BarcodeSvgProps {
  readonly value: string;
  readonly color?: string;
}

const BarcodeSvg = ({ value, color = "#0f172a" }: BarcodeSvgProps) => {
  const { bars, totalWidth } = useMemo(() => encodeCode128Bars(value), [value]);
  return (
    <svg
      viewBox={`0 0 ${totalWidth} 40`}
      preserveAspectRatio="none"
      className="h-full w-full"
    >
      {bars.map((bar, idx) => (
        <rect
          key={idx}
          x={bar.x}
          y={0}
          width={bar.w}
          height={40}
          fill={color}
        />
      ))}
    </svg>
  );
};

const TicketImageElement = ({
  el,
  baseStyle,
  scale,
}: {
  el: TicketElement;
  baseStyle: React.CSSProperties;
  scale: number;
}) => {
  const [resolvedUrl, setResolvedUrl] = useState<string | null>(null);
  const src = el.imageUrl?.trim() || "";

  useEffect(() => {
    if (!src) {
      setResolvedUrl(null);
      return;
    }
    if (
      src.startsWith("/oss/") ||
      src.startsWith("http://") ||
      src.startsWith("https://") ||
      src.startsWith("data:") ||
      src.startsWith("blob:")
    ) {
      setResolvedUrl(src);
      return;
    }
    let revoked = false;
    let objectUrl: string | null = null;
    const path = src.startsWith("/api/") ? src.slice(4) : src;
    axios
      .get(path, { responseType: "blob" })
      .then((res) => {
        if (revoked) return;
        objectUrl = URL.createObjectURL(res.data);
        setResolvedUrl(objectUrl);
      })
      .catch(() => {
        if (!revoked) setResolvedUrl(null);
      });
    return () => {
      revoked = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [src]);

  const radius = el.borderRadius ? `${el.borderRadius * scale}px` : undefined;

  return (
    <div
      style={{
        ...baseStyle,
        overflow: "hidden",
        borderRadius: radius,
        opacity: el.opacity != null ? Math.min(1, Math.max(0, el.opacity)) : 1,
      }}
      className="flex items-center justify-center"
    >
      {resolvedUrl ? (
        <img
          src={resolvedUrl}
          alt={el.label || "image"}
          draggable={false}
          className="h-full w-full select-none"
          style={{ objectFit: el.objectFit ?? "contain" }}
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center border border-dashed border-slate-400/60 bg-slate-100/60 text-slate-400">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            className="h-1/2 max-h-6 w-1/2 max-w-6"
          >
            <rect x="3" y="3" width="18" height="18" rx="2" />
            <circle cx="8.5" cy="8.5" r="1.5" />
            <path d="m21 15-5-5L5 21" />
          </svg>
        </div>
      )}
    </div>
  );
};

interface TicketCardRendererProps {
  readonly template?: TicketTemplate | null;
  readonly layoutOverride?: TicketLayoutConfig;
  readonly aspectRatioOverride?: number;
  readonly backgroundUrlOverride?: string | null;
  readonly data: TicketRenderData;
  readonly className?: string;
  readonly maxWidth?: number;
}

export const TicketCardRenderer = ({
  template,
  layoutOverride,
  aspectRatioOverride,
  backgroundUrlOverride,
  data,
  className,
  maxWidth,
}: TicketCardRendererProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(400);
  const [bgBlobUrl, setBgBlobUrl] = useState<string | null>(null);

  const layout = useMemo(
    () => layoutOverride ?? parseLayoutConfig(template?.layoutConfig),
    [layoutOverride, template?.layoutConfig],
  );
  const aspectRatio = aspectRatioOverride ?? template?.aspectRatio ?? 1.5;
  const bgUrl =
    backgroundUrlOverride !== undefined
      ? backgroundUrlOverride
      : (template?.backgroundUrl ?? null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0) setWidth(rect.width);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!bgUrl) {
      setBgBlobUrl(null);
      return;
    }
    if (
      bgUrl.startsWith("/oss/") ||
      bgUrl.startsWith("http://") ||
      bgUrl.startsWith("https://") ||
      bgUrl.startsWith("data:") ||
      bgUrl.startsWith("blob:")
    ) {
      setBgBlobUrl(bgUrl);
      return;
    }
    let revoked = false;
    let objectUrl: string | null = null;
    const path = bgUrl.startsWith("/api/") ? bgUrl.slice(4) : bgUrl;
    axios
      .get(path, { responseType: "blob" })
      .then((res) => {
        if (revoked) return;
        objectUrl = URL.createObjectURL(res.data);
        setBgBlobUrl(objectUrl);
      })
      .catch(() => {
        if (!revoked) setBgBlobUrl(null);
      });
    return () => {
      revoked = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [bgUrl]);

  const scale = width / (layout.baseWidth || 400);
  const bg = layout.background ?? { type: "solid", color: "#ffffff" };
  const builtinBg = template?.templateKey
    ? BUILTIN_TICKET_BACKGROUNDS[template.templateKey]
    : undefined;
  const resolvedBgImage = bgBlobUrl ?? (!bgUrl ? builtinBg : undefined);

  const containerStyle: React.CSSProperties = {
    aspectRatio: String(aspectRatio),
    maxWidth: maxWidth ? `${maxWidth}px` : undefined,
    borderRadius: `${(bg.borderRadius ?? 10) * scale}px`,
    borderColor: bg.borderColor ?? "#d1d5db",
    backgroundColor: bg.color ?? template?.backgroundColor ?? "#ffffff",
    backgroundImage: resolvedBgImage
      ? `url(${resolvedBgImage})`
      : bg.type === "gradient"
        ? `linear-gradient(${bg.gradientAngle ?? 180}deg, ${bg.gradientFrom ?? "#cce6f8"}, ${bg.gradientTo ?? "#f8fafc"})`
        : undefined,
    backgroundSize: "cover",
    backgroundPosition: "center",
  };

  const renderElement = (el: TicketElement) => {
    const baseStyle: React.CSSProperties = {
      position: "absolute",
      left: `${el.x}%`,
      top: `${el.y}%`,
      width: `${el.w}%`,
      height: `${el.h}%`,
      isolation: "isolate",
      transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined,
    };

    if (el.type === "rect") {
      return (
        <div
          key={el.id}
          style={{
            ...baseStyle,
            backgroundColor: el.backgroundColor || "#1e3a8a",
            borderRadius: el.borderRadius
              ? `${el.borderRadius * scale}px`
              : undefined,
          }}
        />
      );
    }

    if (el.type === "image") {
      return (
        <TicketImageElement
          key={el.id}
          el={el}
          baseStyle={baseStyle}
          scale={scale}
        />
      );
    }

    if (el.type === "divider") {
      const isVertical = el.orientation === "vertical";
      return (
        <div
          key={el.id}
          style={{
            ...baseStyle,
            borderTop: isVertical
              ? undefined
              : `${Math.max(1, 1.2 * scale)}px ${el.dashed !== false ? "dashed" : "solid"} ${el.color || "#9ca3af"}`,
            borderLeft: isVertical
              ? `${Math.max(1, 1.2 * scale)}px ${el.dashed !== false ? "dashed" : "solid"} ${el.color || "#9ca3af"}`
              : undefined,
          }}
        />
      );
    }

    if (el.type === "arrow") {
      return (
        <div
          key={el.id}
          style={baseStyle}
          className="flex items-center justify-center"
        >
          <svg
            viewBox="0 0 100 14"
            preserveAspectRatio="none"
            className="h-full w-full"
          >
            <path
              d="M0 10 L96 10 L82 2 L85 8 L0 8 Z"
              fill={el.color || "#111827"}
            />
          </svg>
        </div>
      );
    }

    if (el.type === "qrcode") {
      const val = evaluateBinding(el.binding, data) || data.ticketNumber || "";
      return (
        <div
          key={el.id}
          style={baseStyle}
          className="flex items-center justify-center"
        >
          <QrCodeSvg value={val} color={el.color || "#111827"} />
        </div>
      );
    }

    if (el.type === "barcode") {
      const val =
        evaluateBinding(el.binding, data) ||
        data.ticketNumber ||
        data.carrierNumber ||
        "HOMEBOX";
      return (
        <div key={el.id} style={baseStyle}>
          <BarcodeSvg value={val} color={el.color || "#0f172a"} />
        </div>
      );
    }

    if (el.type === "badges") {
      const items = evaluateBadges(el.binding, data);
      if (items.length === 0) return null;
      const badgeSize = Math.max(10, (el.fontSize ?? 10) * scale * 1.45);
      return (
        <div
          key={el.id}
          style={baseStyle}
          className="flex items-center justify-center gap-1"
        >
          {items.map((item, idx) => (
            <span
              key={idx}
              style={{
                width: `${badgeSize}px`,
                height: `${badgeSize}px`,
                fontSize: `${Math.max(7, (el.fontSize ?? 10) * scale)}px`,
                color: el.color || "#1d4ed8",
                borderColor: el.borderColor || el.color || "#1d4ed8",
                borderWidth: `${Math.max(1, scale)}px`,
              }}
              className="inline-flex items-center justify-center rounded-full border font-semibold leading-none"
            >
              {item}
            </span>
          ))}
        </div>
      );
    }

    // default: text
    const text = evaluateBinding(el.binding, data);
    const fontWeight =
      el.fontWeight === "bold" ? 700 : el.fontWeight === "semibold" ? 600 : 400;
    const justify =
      el.align === "center"
        ? "center"
        : el.align === "right"
          ? "flex-end"
          : "flex-start";

    const maxLines = el.maxLines ?? 1;
    const multiLines =
      maxLines > 1 && text.includes(",")
        ? text.split(",").slice(0, maxLines)
        : null;
    const hasBorder = Boolean(el.borderStyle && el.borderStyle !== "none");
    const hasBg = Boolean(el.backgroundColor);
    const baseW = layout.baseWidth || 400;
    const baseH = baseW / aspectRatio;
    const elBaseW = Math.max(1, (el.w / 100) * baseW);
    const elBaseH = Math.max(1, (el.h / 100) * baseH);
    const sw = Math.max(0.5, el.borderWidth ?? 1);
    const dashArray =
      el.borderStyle === "dashed"
        ? el.borderDashArray?.trim() || "6 4"
        : el.borderStyle === "dotted"
          ? `${sw} ${sw * 2}`
          : undefined;
    const padPx = (el.padding ?? (hasBorder ? 4 : 0)) * scale;

    const fontFamilyCss =
      el.fontFamily === "serif"
        ? 'SimSun, "Songti SC", "STSong", "Noto Serif CJK SC", "Source Han Serif SC", "Times New Roman", Georgia, serif'
        : el.fontFamily === "mono"
          ? 'Consolas, "SF Mono", "Noto Sans Mono CJK SC", "Courier New", SimSun, monospace'
          : undefined;

    return (
      <div
        key={el.id}
        style={{
          ...baseStyle,
          display: "flex",
          alignItems: "center",
          justifyContent: justify,
          textAlign: el.align ?? "left",
          color: el.color || "#111827",
          fontSize: `${Math.max(7, (el.fontSize ?? 12) * scale)}px`,
          fontWeight,
          fontFamily: fontFamilyCss,
          fontVariantNumeric: el.fontFamily ? "tabular-nums" : undefined,
          lineHeight: el.lineHeight ?? 1.25,
          padding: padPx > 0 ? `${padPx}px` : undefined,
          overflow: "hidden",
        }}
      >
        {(hasBorder || hasBg) && (
          <svg
            viewBox={`0 0 ${elBaseW} ${elBaseH}`}
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            <rect
              x={hasBorder ? sw / 2 : 0}
              y={hasBorder ? sw / 2 : 0}
              width={Math.max(0, elBaseW - (hasBorder ? sw : 0))}
              height={Math.max(0, elBaseH - (hasBorder ? sw : 0))}
              rx={el.borderRadius ?? 0}
              ry={el.borderRadius ?? 0}
              fill={el.backgroundColor || "none"}
              stroke={
                hasBorder ? el.borderColor || el.color || "#111827" : "none"
              }
              strokeWidth={hasBorder ? sw : 0}
              strokeDasharray={dashArray}
            />
          </svg>
        )}
        {multiLines ? (
          <div className="relative z-10 flex w-full flex-col">
            {multiLines.map((line, idx) => (
              <span key={idx} className="block truncate">
                {line || "\u00A0"}
              </span>
            ))}
          </div>
        ) : (
          <span
            className="relative z-10"
            style={{
              display: "-webkit-box",
              WebkitLineClamp: maxLines,
              WebkitBoxOrient: "vertical",
              overflow: "hidden",
              whiteSpace: "pre-line",
              width: "100%",
            }}
          >
            {text}
          </span>
        )}
      </div>
    );
  };

  return (
    <div
      ref={containerRef}
      style={containerStyle}
      className={cn(
        "relative w-full select-none overflow-hidden border shadow-sm",
        className,
      )}
    >
      {layout.elements.map(renderElement)}
    </div>
  );
};

export default TicketCardRenderer;
