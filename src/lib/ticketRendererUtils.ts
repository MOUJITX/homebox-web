import type { TicketLayoutConfig, TripType } from "@/api/trips";

export interface TicketRenderData {
  tripType: TripType;
  departurePlace?: string | null;
  departureCode?: string | null;
  arrivalPlace?: string | null;
  arrivalCode?: string | null;
  departureTime?: string | null;
  arrivalTime?: string | null;
  carrierNumber?: string | null;
  carrierName?: string | null;
  seatClass?: string | null;
  seatNumber?: string | null;
  passengerName?: string | null;
  passengerIdNo?: string | null;
  price?: number | string | null;
  ticketNumber?: string | null;
  remark?: string | null;
  extra?: Record<string, unknown>;
}

export const parseExtraData = (
  raw?: string | null,
): Record<string, unknown> => {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
};

export const parseLayoutConfig = (raw?: string | null): TicketLayoutConfig => {
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as TicketLayoutConfig;
      if (parsed && Array.isArray(parsed.elements)) {
        return {
          version: parsed.version ?? 1,
          baseWidth: parsed.baseWidth || 400,
          background: parsed.background ?? { type: "solid", color: "#ffffff" },
          customFields: parsed.customFields ?? [],
          elements: parsed.elements,
        };
      }
    } catch {
      // fallback below
    }
  }
  return {
    version: 1,
    baseWidth: 400,
    background: { type: "solid", color: "#ffffff", borderColor: "#d1d5db" },
    customFields: [],
    elements: [],
  };
};

const pad2 = (n: number) => String(n).padStart(2, "0");

const MONTHS_SHORT = [
  "JAN",
  "FEB",
  "MAR",
  "APR",
  "MAY",
  "JUN",
  "JUL",
  "AUG",
  "SEP",
  "OCT",
  "NOV",
  "DEC",
];

const formatDatePattern = (val: string, pattern: string): string => {
  const date = new Date(val);
  if (Number.isNaN(date.getTime())) return val;
  const yyyy = String(date.getFullYear());
  const MM = pad2(date.getMonth() + 1);
  const dd = pad2(date.getDate());
  const HH = pad2(date.getHours());
  const mm = pad2(date.getMinutes());
  const MMM = MONTHS_SHORT[date.getMonth()] ?? "";
  return pattern
    .replace("yyyy", yyyy)
    .replace("MMM", MMM)
    .replace("MM", MM)
    .replace("dd", dd)
    .replace("HH", HH)
    .replace("mm", mm);
};

export const maskIdNumber = (idNo: string): string => {
  if (!idNo) return "";
  if (idNo.includes("*")) return idNo;
  if (idNo.length >= 15) {
    return `${idNo.slice(0, 6)}********${idNo.slice(-4)}`;
  }
  if (idNo.length > 6) {
    return `${idNo.slice(0, 2)}****${idNo.slice(-2)}`;
  }
  return idNo;
};

const resolvePath = (data: TicketRenderData, path: string): unknown => {
  if (path.startsWith("extra.")) {
    return data.extra?.[path.slice(6)];
  }
  return (data as unknown as Record<string, unknown>)[path];
};

const applyFilter = (raw: unknown, filter: string): string => {
  if (raw === null || raw === undefined || raw === "") return "";
  const str = String(raw);
  switch (filter) {
    case "upper":
      return str.toUpperCase();
    case "lower":
      return str.toLowerCase();
    case "cap":
      return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
    case "mask":
      return maskIdNumber(str);
    case "money": {
      const num = Number(raw);
      return Number.isNaN(num) ? str : num.toFixed(2);
    }
    default:
      return formatDatePattern(str, filter);
  }
};

export const evaluateBinding = (
  binding: string | undefined,
  data: TicketRenderData,
): string => {
  if (!binding) return "";
  let hadToken = false;
  let allEmpty = true;
  const result = binding.replace(/\{\{([^}]+)\}\}/g, (_, expr: string) => {
    hadToken = true;
    const parts = expr.split(/(?<!\|)\|(?!\|)/).map((s) => s.trim());
    const candidates = parts[0]
      .split("||")
      .map((s) => s.trim())
      .filter(Boolean);
    let val: unknown = undefined;
    for (const candidate of candidates) {
      const resolved = resolvePath(data, candidate);
      if (resolved !== null && resolved !== undefined && resolved !== "") {
        val = resolved;
        break;
      }
    }
    if (val === null || val === undefined || val === "") {
      return "";
    }
    allEmpty = false;
    let out = Array.isArray(val) ? val.join(" ") : String(val);
    for (let i = 1; i < parts.length; i++) {
      out = applyFilter(out, parts[i]);
    }
    return out;
  });
  if (hadToken && allEmpty) {
    return "";
  }
  return result.replace(/\s{2,}/g, " ").trim();
};

export const evaluateBadges = (
  binding: string | undefined,
  data: TicketRenderData,
): string[] => {
  if (!binding) return [];
  const match = /^\{\{([^}]+)\}\}$/.exec(binding.trim());
  if (match) {
    const val = resolvePath(data, match[1].trim());
    if (Array.isArray(val)) {
      return val.map(String).filter(Boolean);
    }
    if (typeof val === "string" && val.trim()) {
      return val
        .split(/[,，\s]+/)
        .map((s) => s.trim())
        .filter(Boolean);
    }
    return [];
  }
  return binding
    .split(/[,，\s]+/)
    .map((s) => s.trim())
    .filter(Boolean);
};

// Lightweight Code128B encoder for boarding pass barcodes (pure TypeScript -> SVG bars)
const CODE128_PATTERNS = [
  "212222",
  "222122",
  "222221",
  "121223",
  "121322",
  "131222",
  "122213",
  "122312",
  "132212",
  "221213",
  "221312",
  "231212",
  "112232",
  "122132",
  "122231",
  "113222",
  "123122",
  "123221",
  "223211",
  "221132",
  "221231",
  "213212",
  "223112",
  "312131",
  "311222",
  "321122",
  "321221",
  "312212",
  "322112",
  "322211",
  "212123",
  "212321",
  "232121",
  "111323",
  "131123",
  "131321",
  "112313",
  "132113",
  "132311",
  "211313",
  "231113",
  "231311",
  "112133",
  "112331",
  "132131",
  "113123",
  "113321",
  "133121",
  "313121",
  "211331",
  "231131",
  "213113",
  "213311",
  "213131",
  "311123",
  "311321",
  "331121",
  "312113",
  "312311",
  "332111",
  "314111",
  "221411",
  "431111",
  "111224",
  "111422",
  "121124",
  "121421",
  "141122",
  "141221",
  "112214",
  "112412",
  "122114",
  "122411",
  "142112",
  "142211",
  "241211",
  "221114",
  "413111",
  "241112",
  "134111",
  "111242",
  "121142",
  "121241",
  "114212",
  "124112",
  "124211",
  "411212",
  "421112",
  "421211",
  "212141",
  "214121",
  "412121",
  "111143",
  "111341",
  "131141",
  "114113",
  "114311",
  "411113",
  "411311",
  "113141",
  "114131",
  "311141",
  "411131",
  "211412",
  "211214",
  "211232",
  "2331112",
];

export const encodeCode128Bars = (
  input: string,
): { bars: { x: number; w: number }[]; totalWidth: number } => {
  const sanitized = (input || "HOMEBOX")
    .replace(/[^\x20-\x7e]/g, "")
    .slice(0, 48);
  const text = sanitized || "HOMEBOX";
  const codes: number[] = [104]; // Start Code B
  let checksum = 104;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i) - 32;
    codes.push(code);
    checksum += code * (i + 1);
  }
  codes.push(checksum % 103);
  codes.push(106); // Stop

  const bars: { x: number; w: number }[] = [];
  let cursor = 0;
  for (const code of codes) {
    const pattern = CODE128_PATTERNS[code] ?? CODE128_PATTERNS[0];
    for (let i = 0; i < pattern.length; i++) {
      const width = Number(pattern[i]);
      if (i % 2 === 0) {
        bars.push({ x: cursor, w: width });
      }
      cursor += width;
    }
  }
  return { bars, totalWidth: cursor };
};

export const SAMPLE_TRIP_DATA: Record<TripType, TicketRenderData> = {
  TRAIN: {
    tripType: "TRAIN",
    departurePlace: "温岭",
    departureCode: "Wenling",
    arrivalPlace: "杭州东",
    arrivalCode: "Hangzhoudong",
    departureTime: "2026-10-07T21:04:00",
    carrierNumber: "G9314",
    carrierName: "中国铁路",
    seatClass: "二等座",
    seatNumber: "02车16F号",
    passengerName: "张三",
    passengerIdNo: "33108119980101801X",
    price: 145,
    ticketNumber: "3398056086092493764092026",
    extra: {
      checking: "A12",
      ticketRedNumber: "26939133980000399924",
      orderNo: "E1W5923425",
      marks: ["网", "惠"],
      cardInfo: "限乘当日当次车,仅供报销使用",
      cardTip: "买票请到12306 发货请到95306,中国铁路祝您旅途愉快",
      qrCode: "26939133980000399924",
    },
  },
  FLIGHT: {
    tripType: "FLIGHT",
    departurePlace: "西安 咸阳",
    departureCode: "XIY",
    arrivalPlace: "杭州 萧山",
    arrivalCode: "HGH",
    departureTime: "2026-12-14T19:45:00",
    carrierNumber: "MF8258",
    carrierName: "厦门航空 XIAMEN AIR",
    seatClass: "经济舱 Z",
    seatNumber: "18A",
    passengerName: "ZHANG SAN",
    passengerIdNo: "33108119980101801X",
    price: 500,
    ticketNumber: "7312325382617",
    extra: {
      terminal: "T3",
      boardingGate: "B16",
      boardingTime: "19:05",
      boardingSeq: "042",
      barcode: "MF8258 XIYHGH 18A 7312325382617",
    },
  },
  OTHER: {
    tripType: "OTHER",
    departurePlace: "出发地",
    departureCode: "DEP",
    arrivalPlace: "目的地",
    arrivalCode: "ARR",
    departureTime: "2026-10-01T09:30:00",
    carrierNumber: "NO.001",
    carrierName: "客运/轮渡/景区",
    seatClass: "普通席",
    seatNumber: "A-08",
    passengerName: "张三",
    price: 88,
    ticketNumber: "TK20261001001",
    extra: {},
  },
};

export const TEMPLATE_FIELD_PRESETS: Record<
  TripType,
  {
    label: string;
    binding: string;
    type?: "text" | "qrcode" | "barcode" | "badges";
  }[]
> = {
  TRAIN: [
    { label: "出发站", binding: "{{departurePlace}}站" },
    { label: "到达站", binding: "{{arrivalPlace}}站" },
    { label: "出发站拼音", binding: "{{departureCode|cap}}" },
    { label: "到达站拼音", binding: "{{arrivalCode|cap}}" },
    { label: "车次", binding: "{{carrierNumber|upper}}" },
    { label: "出发时间", binding: "{{departureTime|yyyy年MM月dd日 HH:mm}}开" },
    { label: "车厢座位", binding: "{{seatNumber}}" },
    { label: "席别", binding: "{{seatClass}}" },
    { label: "票价", binding: "￥{{price|money}}元" },
    { label: "检票口", binding: "检票:{{extra.checking}}" },
    {
      label: "乘车人+证件号",
      binding: "{{passengerIdNo|mask}} {{passengerName}}",
    },
    { label: "票面红码", binding: "{{extra.ticketRedNumber}}" },
    { label: "票面黑码", binding: "{{extra.ticketBlackNumber||ticketNumber}}" },
    { label: "订单号", binding: "{{extra.orderNo||extra.ticketRedNumber}}" },
    { label: "电子客票号", binding: "{{ticketNumber}}" },
    { label: "票面标识", binding: "{{extra.marks}}", type: "badges" },
    { label: "乘车提示", binding: "{{extra.cardInfo}}" },
    { label: "底部提示", binding: "{{extra.cardTip}}" },
    {
      label: "二维码",
      binding: "{{extra.qrCode||extra.ticketRedNumber||ticketNumber}}",
      type: "qrcode",
    },
  ],
  FLIGHT: [
    { label: "航空公司", binding: "{{carrierName}}" },
    { label: "航班号", binding: "{{carrierNumber|upper}}" },
    { label: "出发三字码", binding: "{{departureCode|upper}}" },
    { label: "到达三字码", binding: "{{arrivalCode|upper}}" },
    { label: "出发城市/机场", binding: "{{departurePlace}}" },
    { label: "到达城市/机场", binding: "{{arrivalPlace}}" },
    { label: "日期", binding: "{{departureTime|yyyy-MM-dd}}" },
    { label: "起飞时间", binding: "{{departureTime|HH:mm}}" },
    { label: "登机时间", binding: "{{extra.boardingTime}}" },
    { label: "航站楼", binding: "{{extra.terminal}}" },
    { label: "登机口", binding: "{{extra.boardingGate}}" },
    { label: "座位号", binding: "{{seatNumber}}" },
    { label: "舱位", binding: "{{seatClass}}" },
    { label: "登机序号 SEQ", binding: "SEQ {{extra.boardingSeq}}" },
    { label: "旅客姓名", binding: "{{passengerName}}" },
    { label: "电子客票号", binding: "{{ticketNumber}}" },
    { label: "条形码", binding: "{{extra.barcode}}", type: "barcode" },
    { label: "二维码", binding: "{{extra.barcode}}", type: "qrcode" },
  ],
  OTHER: [
    { label: "出发地", binding: "{{departurePlace}}" },
    { label: "目的地", binding: "{{arrivalPlace}}" },
    { label: "班次/编号", binding: "{{carrierNumber}}" },
    { label: "承运方/机构", binding: "{{carrierName}}" },
    { label: "出发时间", binding: "{{departureTime|yyyy-MM-dd HH:mm}}" },
    { label: "座位/区域", binding: "{{seatNumber}}" },
    { label: "等级/类型", binding: "{{seatClass}}" },
    { label: "乘车人/持票人", binding: "{{passengerName}}" },
    { label: "价格", binding: "￥{{price|money}}" },
    { label: "票号", binding: "{{ticketNumber}}" },
    { label: "二维码", binding: "{{ticketNumber}}", type: "qrcode" },
    { label: "条形码", binding: "{{ticketNumber}}", type: "barcode" },
  ],
};

export const TRAIN_SLEEPER_CLASSES = [
  "高级动卧",
  "动卧",
  "新空调硬卧",
  "新空调软卧",
  "新空调高级软卧",
  "硬卧",
  "软卧",
  "高级软卧",
  "一等卧",
  "二等卧",
  "一人软包",
] as const;

export const TRAIN_SEAT_CLASSES = [
  "无座",
  "商务座",
  "特等座",
  "优选一等座",
  "一等座",
  "二等座",
  "新空调硬座",
  "新空调软座",
  "硬座",
  "软座",
  "一等软座",
  "二等软座",
  "硬卧代硬座",
  "卧代一等座",
  "卧代二等座",
  ...TRAIN_SLEEPER_CLASSES,
] as const;

export const TRAIN_CAR_NUMBERS = [
  "不对号入座",
  "无座",
  ...Array.from({ length: 20 }, (_, i) => String(i + 1).padStart(2, "0")),
  ...Array.from({ length: 8 }, (_, i) => `加${i + 1}`),
] as const;

export const TRAIN_SEAT_BEDS = ["上铺", "中铺", "下铺"] as const;

export const TRAIN_CARD_INFOS = [
  "",
  ",已检",
  "限乘当日当次车,",
  ",始发改签 仅供报销使用",
  "退票费,仅供报销使用",
  ",仅供报销使用",
  "仅供报销使用,加收0.0元",
] as const;

export const TRAIN_CARD_TIPS = [
  "买票请到12306 发货请到95306,中国铁路祝您旅途愉快",
  "报销凭证 遗失不补,退票改签时须交回车站",
  "欢度国庆 祝福祖国,中国铁路祝您旅途愉快",
] as const;

export const isTrainSleeperClass = (seatClass?: string | null): boolean => {
  if (!seatClass) return false;
  return (TRAIN_SLEEPER_CLASSES as readonly string[]).includes(
    seatClass.trim(),
  );
};

export const composeTrainSeatNumber = (
  carNumber?: string | null,
  seatNo?: string | null,
  seatBed?: string | null,
  seatClass?: string | null,
): string => {
  const car = (carNumber ?? "").trim();
  const seat = (seatNo ?? "").trim();
  const bed = isTrainSleeperClass(seatClass) ? (seatBed ?? "").trim() : "";

  if (car === "不对号入座" || car === "无座") {
    return car;
  }
  const carPart = car ? (car.endsWith("车") ? car : `${car}车`) : "";
  const seatPart = seat ? (seat.endsWith("号") ? seat : `${seat}号`) : "";
  return `${carPart}${seatPart}${bed}`;
};
