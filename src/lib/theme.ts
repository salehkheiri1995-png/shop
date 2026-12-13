function pickSetting(s: Record<string, string>, key: string, fallback = ""): string {
  const v = s[key];
  return v !== undefined && v !== "" ? v : fallback;
}

function clampInt(raw: string, fallback: number, min: number, max: number): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

export type ThemePresetId =
  | "minimal"
  | "luxury"
  | "fashion"
  | "rose"
  | "espresso"
  | "tech"
  | "botanical"
  | "ocean"
  | "nordic"
  | "royal"
  | "midnight"
  | "obsidian";

export type StoreLayoutMode = "multi" | "fashion" | "jewelry" | "single" | "catalog" | "brand";
export type CardAspectMode = "square" | "portrait" | "landscape";
export type RadiusStyle = "sharp" | "soft" | "rounded";
export type ImageRadiusMode = "none" | "subtle" | "soft" | "rounded" | "extra";
export type CardStyleMode = "bordered" | "elevated" | "minimal";
export type HeaderStyleMode = "classic" | "centered";
export type GridColumnsMode = "3" | "4" | "5";
export type GridGapMode = "compact" | "normal" | "airy";

export type FontFamilyId =
  | "vazirmatn"
  | "ibm_plex"
  | "rubik"
  | "readex"
  | "noto_naskh"
  | "amiri"
  | "baloo"
  | "lalezar"
  | "custom";

export type HeadingFontId = "same" | FontFamilyId;
export type HeadingWeightMode = "600" | "700" | "800" | "900";
export type LineHeightMode = "tight" | "normal" | "relaxed";
export type ContainerWidthMode = "narrow" | "standard" | "wide" | "full";
export type SectionSpacingMode = "compact" | "normal" | "airy";
export type HeaderNavAlignMode = "start" | "center";
export type HeroSplitMode = "50-50" | "60-40" | "40-60" | "35-65";
export type HeroImagePosMode = "left" | "right" | "top";
export type ImageFitMode = "cover" | "contain";
export type ImageFocusMode = "center" | "top" | "bottom";
export type BottomBannerImgPosMode = "right" | "left";
export type ButtonSizeMode = "sm" | "md" | "lg" | "xl";
export type ButtonStyleMode = "solid" | "outline" | "shadow";
export type TextAlignMode = "right" | "center" | "left";
export type ButtonAlignMode = "start" | "center" | "end" | "stretch";
export type HeroBtnOrderMode = "primary-first" | "secondary-first";
export type CardBtnPosMode = "inline" | "full-bottom" | "overlay" | "centered";
export type CardBtnSizeMode = "sm" | "md" | "lg";
export type CardBadgePosMode = "default" | "swapped";
export type HomeSectionKey = "hero" | "perks" | "categories" | "featured" | "latest" | "bottom";

export const DEFAULT_SECTION_ORDER: HomeSectionKey[] = [
  "hero",
  "perks",
  "categories",
  "featured",
  "latest",
  "bottom",
];

export const HOME_SECTION_LABELS: Record<HomeSectionKey, string> = {
  hero: "بنر اصلی (هیرو)",
  perks: "نوار مزایا و اعتماد",
  categories: "دسته‌بندی‌های فروشگاه",
  featured: "محصولات ویژه / منتخب",
  latest: "جدیدترین محصولات",
  bottom: "بنر تبلیغاتی پایین صفحه",
};

export type FontOption = {
  id: FontFamilyId;
  name: string;
  tag: string;
  desc: string;
  stack: string;
  sample: string;
};

const VAZIRMATN_STACK = 'var(--font-vazirmatn-fa), var(--font-vazirmatn-latin), system-ui, sans-serif';

export const FONT_OPTIONS: Record<FontFamilyId, FontOption> = {
  vazirmatn: {
    id: "vazirmatn",
    name: "وزیرمتن (Vazirmatn)",
    tag: "استاندارد مدرن",
    desc: "خوانا، تمیز و مناسب انواع فروشگاه‌های مدرن",
    stack: VAZIRMATN_STACK,
    sample: "خرید آنلاین با اصالت و ارسال سریع ۱۲۳۴",
  },
  ibm_plex: {
    id: "ibm_plex",
    name: "آی‌بی‌ام پلکس (IBM Plex)",
    tag: "رسمی و دیجیتال",
    desc: "تایپوگرافی دقیق و حرفه‌ای برای برندهای تکنولوژی و رسمی",
    stack: `"IBM Plex Sans Arabic", ${VAZIRMATN_STACK}`,
    sample: "خرید آنلاین با اصالت و ارسال سریع ۱۲۳۴",
  },
  rubik: {
    id: "rubik",
    name: "روبیک (Rubik)",
    tag: "نرم و دوستانه",
    desc: "حروف کمی گرد با حس جوان‌پسند و پرانرژی",
    stack: `"Rubik", ${VAZIRMATN_STACK}`,
    sample: "خرید آنلاین با اصالت و ارسال سریع ۱۲۳۴",
  },
  readex: {
    id: "readex",
    name: "ریدکس پرو (Readex Pro)",
    tag: "بوتیک و مد",
    desc: "هندسی، مدرن و بسیار شیک برای پوشاک، کیف و کفش",
    stack: `"Readex Pro", ${VAZIRMATN_STACK}`,
    sample: "خرید آنلاین با اصالت و ارسال سریع ۱۲۳۴",
  },
  noto_naskh: {
    id: "noto_naskh",
    name: "نوتو نسخ (Noto Naskh)",
    tag: "کلاسیک و لوکس",
    desc: "فرم کلاسیک و اصیل، عالی برای گالری، بدلیجات و کتاب",
    stack: `"Noto Naskh Arabic", ${VAZIRMATN_STACK}`,
    sample: "خرید آنلاین با اصالت و ارسال سریع ۱۲۳۴",
  },
  amiri: {
    id: "amiri",
    name: "امیری (Amiri)",
    tag: "سنتی و هنری",
    desc: "حس اصیل و خوشنویسی برای عطر، صنایع دستی و هدایای خاص",
    stack: `"Amiri", ${VAZIRMATN_STACK}`,
    sample: "خرید آنلاین با اصالت و ارسال سریع ۱۲۳۴",
  },
  baloo: {
    id: "baloo",
    name: "بالو (Baloo Bhaijaan)",
    tag: "فانتزی و گرد",
    desc: "فونت گرد و صمیمی مناسب فروشگاه کودک، آرایشی و کادویی",
    stack: `"Baloo Bhaijaan 2", ${VAZIRMATN_STACK}`,
    sample: "خرید آنلاین با اصالت و ارسال سریع ۱۲۳۴",
  },
  lalezar: {
    id: "lalezar",
    name: "لاله‌زار (Lalezar)",
    tag: "تیتر تبلیغاتی",
    desc: "فونت بولد و چشم‌گیر — فوق‌العاده برای تیترها و بنرها",
    stack: `"Lalezar", ${VAZIRMATN_STACK}`,
    sample: "فروش ویژه فصل جدید ۱۲۳۴",
  },
  custom: {
    id: "custom",
    name: "فونت اختصاصی آپلودی",
    tag: "دلخواه شما",
    desc: "آپلود فایل فونت دلخواه (ایران‌سنس، یکان‌بخ، دانا، پیدا و...)",
    stack: `"CustomStoreFont", ${VAZIRMATN_STACK}`,
    sample: "فونت اختصاصی بارگذاری‌شده شما ۱۲۳۴",
  },
};

export const CONTAINER_WIDTH_MAP: Record<ContainerWidthMode, { px: string; label: string }> = {
  narrow: { px: "1120px", label: "فشرده (۱۱۲۰px)" },
  standard: { px: "1280px", label: "استاندارد (۱۲۸۰px)" },
  wide: { px: "1440px", label: "عریض (۱۴۴۰px)" },
  full: { px: "1600px", label: "خیلی عریض (۱۶۰۰px)" },
};

export const SECTION_SPACING_MAP: Record<SectionSpacingMode, { py: string; label: string }> = {
  compact: { py: "16px", label: "فشرده" },
  normal: { py: "32px", label: "متعادل" },
  airy: { py: "52px", label: "باز و لوکس" },
};

export const BTN_SIZE_MAP: Record<
  ButtonSizeMode,
  { py: string; px: string; font: string; minH: string; label: string }
> = {
  sm: { py: "8px", px: "16px", font: "12px", minH: "36px", label: "کوچک" },
  md: { py: "12px", px: "24px", font: "14px", minH: "44px", label: "متوسط" },
  lg: { py: "15px", px: "32px", font: "15px", minH: "52px", label: "بزرگ" },
  xl: { py: "18px", px: "40px", font: "17px", minH: "58px", label: "خیلی بزرگ" },
};

export const HERO_SPLIT_MAP: Record<HeroSplitMode, { cols: string; label: string }> = {
  "60-40": { cols: "minmax(0, 1.5fr) minmax(0, 1fr)", label: "متن بزرگ‌تر (۶۰ / ۴۰)" },
  "50-50": { cols: "minmax(0, 1fr) minmax(0, 1fr)", label: "مساوی (۵۰ / ۵۰)" },
  "40-60": { cols: "minmax(0, 1fr) minmax(0, 1.5fr)", label: "عکس بزرگ‌تر (۴۰ / ۶۰)" },
  "35-65": { cols: "minmax(0, 0.85fr) minmax(0, 1.65fr)", label: "عکس خیلی بزرگ (۳۵ / ۶۵)" },
};

export const LINE_HEIGHT_MAP: Record<LineHeightMode, { val: string; label: string }> = {
  tight: { val: "1.45", label: "فشرده" },
  normal: { val: "1.7", label: "متعادل" },
  relaxed: { val: "1.95", label: "باز و راحت" },
};

export type ThemePreset = {
  id: ThemePresetId;
  name: string;
  tag: string;
  subtitle: string;
  idealFor: string;
  dark: boolean;
  vars: {
    bg: string;
    surface: string;
    surfaceAlt: string;
    ink: string;
    muted: string;
    border: string;
    brand: string;
    brandHover: string;
    brandFg: string;
    accentSoft: string;
    accentText: string;
    footerBg: string;
    footerInk: string;
  };
};

export const THEME_PRESETS: Record<ThemePresetId, ThemePreset> = {
  minimal: {
    id: "minimal",
    name: "مینیمال مدرن",
    tag: "پرطرفدار",
    subtitle: "ساده، خلوت و تمرکز کامل روی محصول",
    idealFor: "فروشگاه‌های مدرن، دکوراسیون، اکسسوری و برندهای مینیمال",
    dark: false,
    vars: {
      bg: "#fafaf9",
      surface: "#ffffff",
      surfaceAlt: "#f4f4f2",
      ink: "#18181b",
      muted: "#52525b",
      border: "#e5e5e2",
      brand: "#18181b",
      brandHover: "#27272a",
      brandFg: "#ffffff",
      accentSoft: "#f4f4f5",
      accentText: "#18181b",
      footerBg: "#141416",
      footerInk: "#e4e4e7",
    },
  },
  luxury: {
    id: "luxury",
    name: "لوکس و طلایی",
    tag: "بدلیجات و طلا",
    subtitle: "عاجی گرم با جزئیات طلایی شامپاینی",
    idealFor: "بدلیجات، طلا و نقره، ساعت، عطر و هدایای لوکس",
    dark: false,
    vars: {
      bg: "#fbf9f5",
      surface: "#ffffff",
      surfaceAlt: "#f3ede2",
      ink: "#1c1917",
      muted: "#57534e",
      border: "#e7dfd1",
      brand: "#7a5c32",
      brandHover: "#634926",
      brandFg: "#ffffff",
      accentSoft: "#f6efe3",
      accentText: "#6e512a",
      footerBg: "#171412",
      footerInk: "#e6dfd5",
    },
  },
  fashion: {
    id: "fashion",
    name: "فشن و بوتیک",
    tag: "پوشاک و کفش",
    subtitle: "کرم کتانی با رنگ مکمل آجری گرم",
    idealFor: "کیف و کفش، پوشاک زنانه و مردانه، مانتو و استایل",
    dark: false,
    vars: {
      bg: "#f8f6f2",
      surface: "#ffffff",
      surfaceAlt: "#efebe4",
      ink: "#231f20",
      muted: "#57504c",
      border: "#e5dfd5",
      brand: "#9c3f2a",
      brandHover: "#803220",
      brandFg: "#ffffff",
      accentSoft: "#faece8",
      accentText: "#8f3724",
      footerBg: "#1e1a19",
      footerInk: "#e5dfd9",
    },
  },
  rose: {
    id: "rose",
    name: "رزگلد و آرایشی",
    tag: "زیبایی و عطر",
    subtitle: "پودری لطیف با رز چرک و شیک",
    idealFor: "لوازم آرایشی، مراقبت پوست، عطر زنانه، شال و بدلیجات",
    dark: false,
    vars: {
      bg: "#fdf8f7",
      surface: "#ffffff",
      surfaceAlt: "#f7ecea",
      ink: "#2a1d1f",
      muted: "#5e494c",
      border: "#eeddd9",
      brand: "#8d3c4b",
      brandHover: "#732e3c",
      brandFg: "#ffffff",
      accentSoft: "#fbefef",
      accentText: "#853645",
      footerBg: "#211618",
      footerInk: "#eadce0",
    },
  },
  espresso: {
    id: "espresso",
    name: "چرم و اسپرسو",
    tag: "چرم و کیف",
    subtitle: "کتان گرم با قهوه‌ای شکلاتی دست‌دوز",
    idealFor: "کیف و کفش چرم، کمربند، قهوه، عینک و هدایای مردانه",
    dark: false,
    vars: {
      bg: "#f7f4ef",
      surface: "#ffffff",
      surfaceAlt: "#ede6dc",
      ink: "#261c15",
      muted: "#574a40",
      border: "#e2d8cb",
      brand: "#5c3a21",
      brandHover: "#462b18",
      brandFg: "#ffffff",
      accentSoft: "#f3ebe2",
      accentText: "#5c3a21",
      footerBg: "#1b140f",
      footerInk: "#e4dbd1",
    },
  },
  tech: {
    id: "tech",
    name: "دیجیتال و تکنولوژی",
    tag: "کالای دیجیتال",
    subtitle: "شفاف، تمیز و مدرن با آبی کبالت",
    idealFor: "موبایل، لپ‌تاپ، لوازم جانبی، هدفون و گجت هوشمند",
    dark: false,
    vars: {
      bg: "#f5f7fa",
      surface: "#ffffff",
      surfaceAlt: "#edf1f7",
      ink: "#0f172a",
      muted: "#475569",
      border: "#e2e8f0",
      brand: "#1d4ed8",
      brandHover: "#1e40af",
      brandFg: "#ffffff",
      accentSoft: "#eff6ff",
      accentText: "#1d4ed8",
      footerBg: "#0f172a",
      footerInk: "#e2e8f0",
    },
  },
  botanical: {
    id: "botanical",
    name: "طبیعی و ارگانیک",
    tag: "ارگانیک و گیاه",
    subtitle: "سبز کاج آرام‌بخش روی پس‌زمینه کتان",
    idealFor: "محصولات ارگانیک، گل و گیاه، دمنوش، شمع و صنایع دستی",
    dark: false,
    vars: {
      bg: "#f6f8f5",
      surface: "#ffffff",
      surfaceAlt: "#ebf0ea",
      ink: "#182820",
      muted: "#46574d",
      border: "#dce4db",
      brand: "#1f4d3a",
      brandHover: "#163b2c",
      brandFg: "#ffffff",
      accentSoft: "#e9f3ee",
      accentText: "#1f4d3a",
      footerBg: "#13241d",
      footerInk: "#dce6e0",
    },
  },
  ocean: {
    id: "ocean",
    name: "اقیانوس و اسپرت",
    tag: "ورزشی و کتونی",
    subtitle: "سفید یخی با آبی دریایی پرانرژی",
    idealFor: "کتونی، پوشاک ورزشی، لوازم کوهنوردی و سفر",
    dark: false,
    vars: {
      bg: "#f4f8fb",
      surface: "#ffffff",
      surfaceAlt: "#e8f1f7",
      ink: "#0c2233",
      muted: "#3e5769",
      border: "#d7e5ef",
      brand: "#0369a1",
      brandHover: "#075985",
      brandFg: "#ffffff",
      accentSoft: "#e0f2fe",
      accentText: "#0369a1",
      footerBg: "#081c2b",
      footerInk: "#d5e6f2",
    },
  },
  nordic: {
    id: "nordic",
    name: "نوردیک و خانگی",
    tag: "خانه و دکور",
    subtitle: "سنگ گرم اسکاندیناوی با زیتونی دودی",
    idealFor: "لوازم خانه، ظروف سرامیکی، اکسسوری منزل و مبلمان",
    dark: false,
    vars: {
      bg: "#f5f5f0",
      surface: "#ffffff",
      surfaceAlt: "#eaeae2",
      ink: "#22241e",
      muted: "#52554b",
      border: "#deded3",
      brand: "#4d5d42",
      brandHover: "#3c4a33",
      brandFg: "#ffffff",
      accentSoft: "#edf1ea",
      accentText: "#3f4f36",
      footerBg: "#1a1c17",
      footerInk: "#e0e3da",
    },
  },
  royal: {
    id: "royal",
    name: "سرمه‌ای سلطنتی",
    tag: "رسمی و کلاسیک",
    subtitle: "عاجی شفاف با سرمه‌ای لاجوردی اصیل",
    idealFor: "کت‌وشلوار، پوشاک رسمی، ساعت کلاسیک و برندهای سازمانی",
    dark: false,
    vars: {
      bg: "#f8f9fc",
      surface: "#ffffff",
      surfaceAlt: "#edf0f7",
      ink: "#101935",
      muted: "#46516d",
      border: "#dce2f0",
      brand: "#1e3a5f",
      brandHover: "#152b48",
      brandFg: "#ffffff",
      accentSoft: "#ebf0f8",
      accentText: "#1e3a5f",
      footerBg: "#0b1326",
      footerInk: "#d8dfed",
    },
  },
  midnight: {
    id: "midnight",
    name: "تیره پرمیوم",
    tag: "حالت شب",
    subtitle: "مشکی مات مدرن با کنتراست طلایی کهربایی",
    idealFor: "ساعت، گیمینگ، گجت‌های خاص و برندهای پرمیوم تیره",
    dark: true,
    vars: {
      bg: "#0b0d11",
      surface: "#141821",
      surfaceAlt: "#1c2230",
      ink: "#f8fafc",
      muted: "#a8b8cc",
      border: "#252c3d",
      brand: "#b45309",
      brandHover: "#92400e",
      brandFg: "#ffffff",
      accentSoft: "#261f16",
      accentText: "#fbbf24",
      footerBg: "#07090d",
      footerInk: "#cbd5e1",
    },
  },
  obsidian: {
    id: "obsidian",
    name: "تیره زمردی",
    tag: "حالت شب",
    subtitle: "ذغالی عمیق با رنگ شاخص زمردی",
    idealFor: "تجهیزات حرفه‌ای، کلکسیون خاص، ساعت و تکنولوژی",
    dark: true,
    vars: {
      bg: "#090d0c",
      surface: "#111917",
      surfaceAlt: "#182421",
      ink: "#f1f5f3",
      muted: "#a3bab1",
      border: "#22332e",
      brand: "#10b981",
      brandHover: "#059669",
      brandFg: "#062018",
      accentSoft: "#112b23",
      accentText: "#34d399",
      footerBg: "#050807",
      footerInk: "#c2d6ce",
    },
  },
};

export const LAYOUT_MODES: { id: StoreLayoutMode; name: string; tag: string; desc: string }[] = [
  {
    id: "multi",
    name: "فروشگاه چندمحصولی (ادیتوریال)",
    tag: "همه‌کاره",
    desc: "چیدمان متعادل با هیروی دوتکه عکاسی، دسته‌بندی‌ها، منتخب‌ها و تازه‌ترین کالاها",
  },
  {
    id: "fashion",
    name: "بوتیک پوشاک، کیف و کفش",
    tag: "Lookbook",
    desc: "کارت‌های قدی (۳:۴)، تمرکز کامل روی عکاسی استایل و نمایش شیک کالکشن‌ها",
  },
  {
    id: "jewelry",
    name: "گالری بدلیجات، طلا و اکسسوری",
    tag: "لوکس و خلوت",
    desc: "فضای آرام و گالری‌محور با قاب‌های ظریف، تایپوگرافی شاخص و ویترین گزینشی",
  },
  {
    id: "single",
    name: "فروشگاه تک‌محصولی (لندینگ اختصاصی)",
    tag: "تک‌محصول",
    desc: "صفحه اول تبدیل به صفحه معرفی کامل، مشخصات، نظرات و خرید مستقیم محصول شاخص شما می‌شود",
  },
  {
    id: "catalog",
    name: "کاتالوگ سریع و پرمحصول",
    tag: "پرفروش",
    desc: "هدر جمع‌وجور با نوار دسترسی سریع دسته‌بندی‌ها و نمایش متراکم کالاها برای خرید سریع",
  },
  {
    id: "brand",
    name: "برند اختصاصی و استوری‌محور",
    tag: "داستان برند",
    desc: "هیروی تمام‌عرض سینمایی همراه با بخش معرفی اصالت برند — عالی برای تولیدی‌ها و صنایع دستی",
  },
];

export const RADIUS_MAP: Record<RadiusStyle, { card: string; btn: string; badge: string }> = {
  sharp: { card: "4px", btn: "4px", badge: "4px" },
  soft: { card: "14px", btn: "10px", badge: "8px" },
  rounded: { card: "24px", btn: "16px", badge: "999px" },
};

export const IMAGE_RADIUS_MAP: Record<ImageRadiusMode, { px: string; label: string }> = {
  none: { px: "0px", label: "تیز (۰px)" },
  subtle: { px: "8px", label: "ظریف (۸px)" },
  soft: { px: "16px", label: "متعادل (۱۶px)" },
  rounded: { px: "24px", label: "نرم (۲۴px)" },
  extra: { px: "32px", label: "فوق‌نرم (۳۲px)" },
};

export function isValidHexColor(val: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(val.trim());
}

export function isSafeFontUrl(val: string): boolean {
  const clean = val.trim();
  if (!clean) return false;
  return /^\/uploads\/fonts\/[a-zA-Z0-9._-]+\.(woff2|woff|ttf|otf)$/i.test(clean);
}

export function fontFormatFromUrl(url: string): string {
  const lower = url.toLowerCase();
  if (lower.endsWith(".woff2")) return "woff2";
  if (lower.endsWith(".woff")) return "woff";
  if (lower.endsWith(".otf")) return "opentype";
  return "truetype";
}

function darkenHex(hex: string, amount = 22): string {
  const clean = hex.replace("#", "");
  const r = Math.max(0, parseInt(clean.slice(0, 2), 16) - amount);
  const g = Math.max(0, parseInt(clean.slice(2, 4), 16) - amount);
  const b = Math.max(0, parseInt(clean.slice(4, 6), 16) - amount);
  return `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`;
}

function contrastFg(hex: string): string {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? "#111827" : "#ffffff";
}

export function parseSectionOrder(raw: string): HomeSectionKey[] {
  const valid = new Set<HomeSectionKey>(DEFAULT_SECTION_ORDER);
  const items = raw
    .split(",")
    .map((x) => x.trim() as HomeSectionKey)
    .filter((x) => valid.has(x));
  const deduped: HomeSectionKey[] = [];
  for (const item of items) {
    if (!deduped.includes(item)) deduped.push(item);
  }
  for (const fallback of DEFAULT_SECTION_ORDER) {
    if (!deduped.includes(fallback)) deduped.push(fallback);
  }
  return deduped;
}

export type StoreThemeConfig = {
  preset: ThemePreset;
  layoutMode: StoreLayoutMode;
  cardAspect: CardAspectMode;
  radiusStyle: RadiusStyle;
  radius: { card: string; btn: string; badge: string };
  imageRadius: ImageRadiusMode;
  imageRadiusPx: string;
  cardImageRadiusCustom: number | null;
  cardStyle: CardStyleMode;
  headerStyle: HeaderStyleMode;
  gridColumns: GridColumnsMode;
  gridGap: GridGapMode;
  // فونت و تایپوگرافی
  fontBody: FontFamilyId;
  fontHeading: HeadingFontId;
  customFontUrl: string;
  customFontName: string;
  fontScale: number;
  heroTitleSize: number;
  sectionTitleSize: number;
  headingWeight: HeadingWeightMode;
  lineHeightMode: LineHeightMode;
  // ابعاد هدر، لوگو و صفحه
  headerHeight: number;
  logoSize: number;
  storeNameSize: number;
  headerSticky: boolean;
  headerNavAlign: HeaderNavAlignMode;
  showHeaderSearch: boolean;
  showHeaderNav: boolean;
  containerWidth: ContainerWidthMode;
  sectionSpacing: SectionSpacingMode;
  // اندازه و جایگاه تصاویر
  heroHeight: number;
  heroSplit: HeroSplitMode;
  heroImagePos: HeroImagePosMode;
  heroImageScale: number;
  heroImageFit: ImageFitMode;
  heroImageFocus: ImageFocusMode;
  bottomBannerHeight: number;
  bottomBannerImgPos: BottomBannerImgPosMode;
  bottomBannerImgScale: number;
  cardImageFit: ImageFitMode;
  cardImageScale: number;
  // اندازه، استایل و جایگاه دکمه‌ها
  btnSize: ButtonSizeMode;
  btnRadiusCustom: number | null;
  btnStyle: ButtonStyleMode;
  heroTextAlign: TextAlignMode;
  heroBtnAlign: ButtonAlignMode;
  heroBtnOrder: HeroBtnOrderMode;
  showHeroSecondary: boolean;
  bottomTextAlign: TextAlignMode;
  cardBtnPos: CardBtnPosMode;
  cardBtnSize: CardBtnSizeMode;
  cardBadgePos: CardBadgePosMode;
  // ترتیب بخش‌های صفحه اصلی
  sectionOrder: HomeSectionKey[];
  // رنگ‌های قابل سفارشی‌سازی برای هر بخش سایت
  customBrandColor: string;
  customBgColor: string;
  customSurfaceColor: string;
  customInkColor: string;
  announcementBgColor: string;
  headerBgColor: string;
  headerTextColor: string;
  footerBgColor: string;
  footerTextColor: string;
  // تصاویر و متن‌های قابل ویرایش هدر، هیرو و کل صفحه
  headerBgImage: string;
  headerBgOverlay: number;
  heroImageUrl: string;
  heroEyebrow: string;
  heroTitle: string;
  heroSubtitle: string;
  heroButtonText: string;
  heroButtonLink: string;
  heroSecondaryText: string;
  bottomBannerImage: string;
  bottomBannerTitle: string;
  bottomBannerSubtitle: string;
  bottomBannerButton: string;
  categoriesTitle: string;
  featuredTitle: string;
  latestTitle: string;
  perks: { title: string; desc: string }[];
  footerCopyright: string;
  brandStory: string;
  featuredProductId: string;
  announcementText: string;
  showAnnouncement: boolean;
  showCategories: boolean;
  showPerks: boolean;
  showFeatured: boolean;
  showLatest: boolean;
  showBottomBanner: boolean;
  showCardBrand: boolean;
  showQuickAdd: boolean;
};

function pickHex(s: Record<string, string>, key: string): string {
  const val = pickSetting(s, key, "").trim();
  return isValidHexColor(val) ? val : "";
}

const VALID_FONTS = Object.keys(FONT_OPTIONS) as FontFamilyId[];

export function resolveThemeConfig(s: Record<string, string>): StoreThemeConfig {
  const rawPreset = pickSetting(s, "theme_preset", "minimal") as ThemePresetId;
  const preset = THEME_PRESETS[rawPreset] ?? THEME_PRESETS.minimal;

  const rawLayout = pickSetting(s, "store_layout", "multi") as StoreLayoutMode;
  const layoutMode: StoreLayoutMode = ["multi", "fashion", "jewelry", "single", "catalog", "brand"].includes(rawLayout)
    ? rawLayout
    : "multi";

  const defaultAspect: CardAspectMode = layoutMode === "fashion" ? "portrait" : "square";
  const rawAspect = pickSetting(s, "card_aspect", defaultAspect) as CardAspectMode;
  const cardAspect: CardAspectMode = ["square", "portrait", "landscape"].includes(rawAspect)
    ? rawAspect
    : defaultAspect;

  const defaultRadius: RadiusStyle = layoutMode === "jewelry" ? "sharp" : "soft";
  const rawRadius = pickSetting(s, "radius_style", defaultRadius) as RadiusStyle;
  const radiusStyle: RadiusStyle = ["sharp", "soft", "rounded"].includes(rawRadius)
    ? rawRadius
    : defaultRadius;

  const rawImageRadius = pickSetting(s, "image_radius", "none") as ImageRadiusMode;
  const imageRadius: ImageRadiusMode = ["none", "subtle", "soft", "rounded", "extra"].includes(rawImageRadius)
    ? rawImageRadius
    : "none";

  const rawCardImgRadius = pickSetting(s, "card_image_radius_px", "");
  const cardImageRadiusCustom =
    rawCardImgRadius !== "" && Number.isFinite(Number(rawCardImgRadius))
      ? Math.max(0, Math.min(40, Math.round(Number(rawCardImgRadius))))
      : null;

  const rawCardStyle = pickSetting(s, "card_style", "bordered") as CardStyleMode;
  const cardStyle: CardStyleMode = ["bordered", "elevated", "minimal"].includes(rawCardStyle)
    ? rawCardStyle
    : "bordered";

  const defaultHeader: HeaderStyleMode = layoutMode === "jewelry" ? "centered" : "classic";
  const rawHeaderStyle = pickSetting(s, "header_style", defaultHeader) as HeaderStyleMode;
  const headerStyle: HeaderStyleMode = ["classic", "centered"].includes(rawHeaderStyle)
    ? rawHeaderStyle
    : defaultHeader;

  const defaultCols: GridColumnsMode = layoutMode === "catalog" ? "5" : layoutMode === "jewelry" ? "3" : "4";
  const rawCols = pickSetting(s, "grid_columns", defaultCols) as GridColumnsMode;
  const gridColumns: GridColumnsMode = ["3", "4", "5"].includes(rawCols) ? rawCols : defaultCols;

  const defaultGap: GridGapMode = layoutMode === "jewelry" ? "airy" : layoutMode === "catalog" ? "compact" : "normal";
  const rawGap = pickSetting(s, "grid_gap", defaultGap) as GridGapMode;
  const gridGap: GridGapMode = ["compact", "normal", "airy"].includes(rawGap) ? rawGap : defaultGap;

  // فونت و تایپوگرافی
  const rawFontBody = pickSetting(s, "font_body", "vazirmatn") as FontFamilyId;
  const fontBody: FontFamilyId = VALID_FONTS.includes(rawFontBody) ? rawFontBody : "vazirmatn";

  const rawFontHeading = pickSetting(s, "font_heading", "same") as HeadingFontId;
  const fontHeading: HeadingFontId =
    rawFontHeading === "same" || VALID_FONTS.includes(rawFontHeading as FontFamilyId) ? rawFontHeading : "same";

  const rawCustomFontUrl = pickSetting(s, "custom_font_url", "");
  const customFontUrl = isSafeFontUrl(rawCustomFontUrl) ? rawCustomFontUrl : "";
  const customFontName = pickSetting(s, "custom_font_name", "");

  const fontScale = clampInt(pickSetting(s, "font_scale", "100"), 100, 85, 120);
  const heroTitleSize = clampInt(pickSetting(s, "hero_title_size", "40"), 40, 24, 64);
  const sectionTitleSize = clampInt(pickSetting(s, "section_title_size", "24"), 24, 18, 38);

  const rawWeight = pickSetting(s, "heading_weight", "900") as HeadingWeightMode;
  const headingWeight: HeadingWeightMode = ["600", "700", "800", "900"].includes(rawWeight) ? rawWeight : "900";

  const rawLineHeight = pickSetting(s, "line_height_mode", "normal") as LineHeightMode;
  const lineHeightMode: LineHeightMode = ["tight", "normal", "relaxed"].includes(rawLineHeight)
    ? rawLineHeight
    : "normal";

  // هدر و ابعاد کانتینر
  const headerHeight = clampInt(pickSetting(s, "header_height", "70"), 70, 54, 128);
  const logoSize = clampInt(pickSetting(s, "logo_size", "40"), 40, 26, 84);
  const storeNameSize = clampInt(pickSetting(s, "store_name_size", "17"), 17, 13, 30);
  const headerSticky = pickSetting(s, "header_sticky", "true") !== "false";

  const rawNavAlign = pickSetting(s, "header_nav_align", "start") as HeaderNavAlignMode;
  const headerNavAlign: HeaderNavAlignMode = ["start", "center"].includes(rawNavAlign) ? rawNavAlign : "start";

  const showHeaderSearch = pickSetting(s, "show_header_search", "true") !== "false";
  const showHeaderNav = pickSetting(s, "show_header_nav", "true") !== "false";

  const rawContainerWidth = pickSetting(s, "container_width", "standard") as ContainerWidthMode;
  const containerWidth: ContainerWidthMode = ["narrow", "standard", "wide", "full"].includes(rawContainerWidth)
    ? rawContainerWidth
    : "standard";

  const rawSectionSpacing = pickSetting(s, "section_spacing", "normal") as SectionSpacingMode;
  const sectionSpacing: SectionSpacingMode = ["compact", "normal", "airy"].includes(rawSectionSpacing)
    ? rawSectionSpacing
    : "normal";

  // تصاویر و ابعاد هیرو / بنر / کارت
  const heroHeight = clampInt(pickSetting(s, "hero_height", "440"), 440, 260, 720);
  const rawHeroSplit = pickSetting(s, "hero_split", "50-50") as HeroSplitMode;
  const heroSplit: HeroSplitMode = ["60-40", "50-50", "40-60", "35-65"].includes(rawHeroSplit)
    ? rawHeroSplit
    : "50-50";

  const rawHeroImagePos = pickSetting(s, "hero_image_pos", "left") as HeroImagePosMode;
  const heroImagePos: HeroImagePosMode = ["left", "right", "top"].includes(rawHeroImagePos)
    ? rawHeroImagePos
    : "left";

  const heroImageScale = clampInt(pickSetting(s, "hero_image_scale", "100"), 100, 100, 145);
  const rawHeroImageFit = pickSetting(s, "hero_image_fit", "cover") as ImageFitMode;
  const heroImageFit: ImageFitMode = ["cover", "contain"].includes(rawHeroImageFit) ? rawHeroImageFit : "cover";

  const rawHeroImageFocus = pickSetting(s, "hero_image_focus", "center") as ImageFocusMode;
  const heroImageFocus: ImageFocusMode = ["center", "top", "bottom"].includes(rawHeroImageFocus)
    ? rawHeroImageFocus
    : "center";

  const bottomBannerHeight = clampInt(pickSetting(s, "bottom_banner_height", "300"), 300, 180, 540);
  const rawBottomPos = pickSetting(s, "bottom_banner_img_pos", "right") as BottomBannerImgPosMode;
  const bottomBannerImgPos: BottomBannerImgPosMode = ["right", "left"].includes(rawBottomPos)
    ? rawBottomPos
    : "right";
  const bottomBannerImgScale = clampInt(pickSetting(s, "bottom_banner_img_scale", "100"), 100, 100, 145);

  const rawCardImageFit = pickSetting(s, "card_image_fit", "cover") as ImageFitMode;
  const cardImageFit: ImageFitMode = ["cover", "contain"].includes(rawCardImageFit) ? rawCardImageFit : "cover";
  const cardImageScale = clampInt(pickSetting(s, "card_image_scale", "100"), 100, 80, 130);

  // دکمه‌ها و موقعیت آن‌ها
  const rawBtnSize = pickSetting(s, "btn_size", "md") as ButtonSizeMode;
  const btnSize: ButtonSizeMode = ["sm", "md", "lg", "xl"].includes(rawBtnSize) ? rawBtnSize : "md";

  const rawBtnRadiusCustom = pickSetting(s, "btn_radius_px", "");
  const btnRadiusCustom =
    rawBtnRadiusCustom !== "" && Number.isFinite(Number(rawBtnRadiusCustom))
      ? Math.max(0, Math.min(999, Math.round(Number(rawBtnRadiusCustom))))
      : null;

  const rawBtnStyle = pickSetting(s, "btn_style", "solid") as ButtonStyleMode;
  const btnStyle: ButtonStyleMode = ["solid", "outline", "shadow"].includes(rawBtnStyle) ? rawBtnStyle : "solid";

  const rawHeroTextAlign = pickSetting(s, "hero_text_align", "right") as TextAlignMode;
  const heroTextAlign: TextAlignMode = ["right", "center", "left"].includes(rawHeroTextAlign)
    ? rawHeroTextAlign
    : "right";

  const rawHeroBtnAlign = pickSetting(s, "hero_btn_align", "start") as ButtonAlignMode;
  const heroBtnAlign: ButtonAlignMode = ["start", "center", "end", "stretch"].includes(rawHeroBtnAlign)
    ? rawHeroBtnAlign
    : "start";

  const rawHeroBtnOrder = pickSetting(s, "hero_btn_order", "primary-first") as HeroBtnOrderMode;
  const heroBtnOrder: HeroBtnOrderMode = ["primary-first", "secondary-first"].includes(rawHeroBtnOrder)
    ? rawHeroBtnOrder
    : "primary-first";

  const showHeroSecondary = pickSetting(s, "show_hero_secondary", "true") !== "false";

  const rawBottomTextAlign = pickSetting(s, "bottom_text_align", "right") as TextAlignMode;
  const bottomTextAlign: TextAlignMode = ["right", "center", "left"].includes(rawBottomTextAlign)
    ? rawBottomTextAlign
    : "right";

  const rawCardBtnPos = pickSetting(s, "card_btn_pos", "inline") as CardBtnPosMode;
  const cardBtnPos: CardBtnPosMode = ["inline", "full-bottom", "overlay", "centered"].includes(rawCardBtnPos)
    ? rawCardBtnPos
    : "inline";

  const rawCardBtnSize = pickSetting(s, "card_btn_size", "md") as CardBtnSizeMode;
  const cardBtnSize: CardBtnSizeMode = ["sm", "md", "lg"].includes(rawCardBtnSize) ? rawCardBtnSize : "md";

  const rawCardBadgePos = pickSetting(s, "card_badge_pos", "default") as CardBadgePosMode;
  const cardBadgePos: CardBadgePosMode = ["default", "swapped"].includes(rawCardBadgePos)
    ? rawCardBadgePos
    : "default";

  const sectionOrder = parseSectionOrder(pickSetting(s, "section_order", DEFAULT_SECTION_ORDER.join(",")));

  const overlayRaw = Number(pickSetting(s, "header_bg_overlay", "55"));
  const headerBgOverlay = Number.isFinite(overlayRaw) ? Math.max(0, Math.min(85, Math.round(overlayRaw))) : 55;

  const baseRadius = RADIUS_MAP[radiusStyle];
  const resolvedBtnRadius = btnRadiusCustom !== null ? `${btnRadiusCustom}px` : baseRadius.btn;
  const resolvedImgRadius =
    cardImageRadiusCustom !== null ? `${cardImageRadiusCustom}px` : IMAGE_RADIUS_MAP[imageRadius].px;

  return {
    preset,
    layoutMode,
    cardAspect,
    radiusStyle,
    radius: { ...baseRadius, btn: resolvedBtnRadius },
    imageRadius,
    imageRadiusPx: resolvedImgRadius,
    cardImageRadiusCustom,
    cardStyle,
    headerStyle,
    gridColumns,
    gridGap,
    fontBody,
    fontHeading,
    customFontUrl,
    customFontName,
    fontScale,
    heroTitleSize,
    sectionTitleSize,
    headingWeight,
    lineHeightMode,
    headerHeight,
    logoSize,
    storeNameSize,
    headerSticky,
    headerNavAlign,
    showHeaderSearch,
    showHeaderNav,
    containerWidth,
    sectionSpacing,
    heroHeight,
    heroSplit,
    heroImagePos,
    heroImageScale,
    heroImageFit,
    heroImageFocus,
    bottomBannerHeight,
    bottomBannerImgPos,
    bottomBannerImgScale,
    cardImageFit,
    cardImageScale,
    btnSize,
    btnRadiusCustom,
    btnStyle,
    heroTextAlign,
    heroBtnAlign,
    heroBtnOrder,
    showHeroSecondary,
    bottomTextAlign,
    cardBtnPos,
    cardBtnSize,
    cardBadgePos,
    sectionOrder,
    customBrandColor: pickHex(s, "custom_brand_color"),
    customBgColor: pickHex(s, "custom_bg_color"),
    customSurfaceColor: pickHex(s, "custom_surface_color"),
    customInkColor: pickHex(s, "custom_ink_color"),
    announcementBgColor: pickHex(s, "announcement_bg_color"),
    headerBgColor: pickHex(s, "header_bg_color"),
    headerTextColor: pickHex(s, "header_text_color"),
    footerBgColor: pickHex(s, "footer_bg_color"),
    footerTextColor: pickHex(s, "footer_text_color"),
    headerBgImage: pickSetting(s, "header_bg_image", ""),
    headerBgOverlay,
    heroImageUrl: pickSetting(s, "hero_image_url", ""),
    heroEyebrow: pickSetting(s, "hero_eyebrow", ""),
    heroTitle: pickSetting(s, "hero_title", ""),
    heroSubtitle: pickSetting(s, "hero_subtitle", ""),
    heroButtonText: pickSetting(s, "hero_button_text", ""),
    heroButtonLink: pickSetting(s, "hero_button_link", ""),
    heroSecondaryText: pickSetting(s, "hero_secondary_text", ""),
    bottomBannerImage: pickSetting(s, "bottom_banner_image", ""),
    bottomBannerTitle: pickSetting(s, "bottom_banner_title", ""),
    bottomBannerSubtitle: pickSetting(s, "bottom_banner_subtitle", ""),
    bottomBannerButton: pickSetting(s, "bottom_banner_button", ""),
    categoriesTitle: pickSetting(s, "categories_title", ""),
    featuredTitle: pickSetting(s, "featured_title", ""),
    latestTitle: pickSetting(s, "latest_title", ""),
    perks: [
      { title: pickSetting(s, "perk_1_title", "ارسال سریع و ایمن"), desc: pickSetting(s, "perk_1_desc", "تحویل به سراسر کشور") },
      { title: pickSetting(s, "perk_2_title", "ضمانت اصالت کالا"), desc: pickSetting(s, "perk_2_desc", "بررسی کیفی پیش از ارسال") },
      { title: pickSetting(s, "perk_3_title", "پرداخت مطمئن"), desc: pickSetting(s, "perk_3_desc", "درگاه شاپرک و تایید امن") },
      { title: pickSetting(s, "perk_4_title", "پشتیبانی پاسخگو"), desc: pickSetting(s, "perk_4_desc", "همراه شما در تمام مراحل خرید") },
    ],
    footerCopyright: pickSetting(s, "footer_copyright", ""),
    brandStory: pickSetting(
      s,
      "brand_story",
      "ما هر محصول را با وسواس در کیفیت ساخت، اصالت مواد اولیه و جزئیات طراحی انتخاب می‌کنیم تا تجربه‌ای ماندگار از خرید آنلاین بسازیم."
    ),
    featuredProductId: pickSetting(s, "featured_product_id", ""),
    announcementText: pickSetting(
      s,
      "announcement_text",
      "ارسال رایگان برای سفارش‌های بالای ۳ میلیون تومان — ضمانت اصالت و ۷ روز بازگشت کالا"
    ),
    showAnnouncement: pickSetting(s, "show_announcement", "true") !== "false",
    showCategories: pickSetting(s, "show_categories", "true") !== "false",
    showPerks: pickSetting(s, "show_perks", "true") !== "false",
    showFeatured: pickSetting(s, "show_featured", "true") !== "false",
    showLatest: pickSetting(s, "show_latest", "true") !== "false",
    showBottomBanner: pickSetting(s, "show_bottom_banner", "true") !== "false",
    showCardBrand: pickSetting(s, "show_card_brand", "true") !== "false",
    showQuickAdd: pickSetting(s, "show_quick_add", "true") !== "false",
  };
}

export function gridClasses(cfg: StoreThemeConfig): string {
  const cols =
    cfg.gridColumns === "3"
      ? "grid-cols-2 sm:grid-cols-2 lg:grid-cols-3"
      : cfg.gridColumns === "5"
      ? "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5"
      : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4";
  const gap =
    cfg.gridGap === "compact"
      ? "gap-3"
      : cfg.gridGap === "airy"
      ? "gap-5 sm:gap-7"
      : "gap-4 sm:gap-5";
  return `grid ${cols} ${gap}`;
}

export function resolveFontStack(fontId: FontFamilyId, hasCustomFont: boolean): string {
  if (fontId === "custom" && !hasCustomFont) return FONT_OPTIONS.vazirmatn.stack;
  return FONT_OPTIONS[fontId]?.stack ?? FONT_OPTIONS.vazirmatn.stack;
}

export function themeCssVariables(cfg: StoreThemeConfig): Record<string, string> {
  const v = cfg.preset.vars;
  const bg = cfg.customBgColor || v.bg;
  const surface = cfg.customSurfaceColor || v.surface;
  const ink = cfg.customInkColor || v.ink;
  const brand = cfg.customBrandColor || v.brand;
  const brandHover = cfg.customBrandColor ? darkenHex(cfg.customBrandColor, 20) : v.brandHover;
  const brandFg = cfg.customBrandColor ? contrastFg(cfg.customBrandColor) : v.brandFg;
  const accentText = cfg.customBrandColor || v.accentText;
  const announcementBg = cfg.announcementBgColor || brand;
  const announcementFg = cfg.announcementBgColor ? contrastFg(cfg.announcementBgColor) : brandFg;
  const headerBg = cfg.headerBgColor || surface;
  const headerInk = cfg.headerTextColor || (cfg.headerBgColor ? contrastFg(cfg.headerBgColor) : ink);
  const footerBg = cfg.footerBgColor || v.footerBg;
  const footerInk = cfg.footerTextColor || (cfg.footerBgColor ? contrastFg(cfg.footerBgColor) : v.footerInk);

  const hasCustomFont = Boolean(cfg.customFontUrl);
  const bodyFont = resolveFontStack(cfg.fontBody, hasCustomFont);
  const headingFont =
    cfg.fontHeading === "same" ? bodyFont : resolveFontStack(cfg.fontHeading, hasCustomFont);

  const btnSpec = BTN_SIZE_MAP[cfg.btnSize];
  const heroBtnJustify =
    cfg.heroBtnAlign === "center"
      ? "center"
      : cfg.heroBtnAlign === "end"
      ? "flex-end"
      : "flex-start";
  const bottomBtnJustify =
    cfg.bottomTextAlign === "center"
      ? "center"
      : cfg.bottomTextAlign === "left"
      ? "flex-end"
      : "flex-start";

  const orderMap: Record<HomeSectionKey, string> = {
    hero: "1",
    perks: "2",
    categories: "3",
    featured: "4",
    latest: "5",
    bottom: "6",
  };
  cfg.sectionOrder.forEach((sec, idx) => {
    orderMap[sec] = String(idx + 1);
  });

  const cardBtnDim =
    cfg.cardBtnSize === "sm" ? "32px" : cfg.cardBtnSize === "lg" ? "44px" : "38px";

  return {
    "--background": bg,
    "--foreground": ink,
    "--surface": surface,
    "--surface-alt": v.surfaceAlt,
    "--ink": ink,
    "--muted": v.muted,
    "--border-color": v.border,
    "--brand": brand,
    "--brand-hover": brandHover,
    "--brand-fg": brandFg,
    "--accent-soft": cfg.customBrandColor ? `color-mix(in srgb, ${brand} 11%, ${surface})` : v.accentSoft,
    "--accent-text": accentText,
    "--announcement-bg": announcementBg,
    "--announcement-fg": announcementFg,
    "--header-bg": headerBg,
    "--header-ink": headerInk,
    "--footer-bg": footerBg,
    "--footer-ink": footerInk,
    "--radius-card": cfg.radius.card,
    "--radius-btn": cfg.radius.btn,
    "--radius-badge": cfg.radius.badge,
    "--radius-img": cfg.imageRadiusPx,
    // Typography
    "--font-body": bodyFont,
    "--font-heading": headingFont,
    "--font-scale": `${cfg.fontScale}%`,
    "--hero-title-size": `${cfg.heroTitleSize}px`,
    "--section-title-size": `${cfg.sectionTitleSize}px`,
    "--heading-weight": cfg.headingWeight,
    "--body-line-height": LINE_HEIGHT_MAP[cfg.lineHeightMode].val,
    // Header & Layout Dimensions
    "--header-height": `${cfg.headerHeight}px`,
    "--logo-size": `${cfg.logoSize}px`,
    "--store-name-size": `${cfg.storeNameSize}px`,
    "--container-max": CONTAINER_WIDTH_MAP[cfg.containerWidth].px,
    "--section-py": SECTION_SPACING_MAP[cfg.sectionSpacing].py,
    // Images & Media
    "--hero-height": `${cfg.heroHeight}px`,
    "--hero-cols": HERO_SPLIT_MAP[cfg.heroSplit].cols,
    "--hero-img-scale": String(cfg.heroImageScale / 100),
    "--hero-img-fit": cfg.heroImageFit,
    "--hero-img-focus": cfg.heroImageFocus,
    "--bottom-banner-height": `${cfg.bottomBannerHeight}px`,
    "--bottom-img-scale": String(cfg.bottomBannerImgScale / 100),
    "--card-img-fit": cfg.cardImageFit,
    "--card-img-scale": String(cfg.cardImageScale / 100),
    // Buttons & Alignment
    "--btn-py": btnSpec.py,
    "--btn-px": btnSpec.px,
    "--btn-font": btnSpec.font,
    "--btn-min-h": btnSpec.minH,
    "--hero-text-align": cfg.heroTextAlign,
    "--hero-btn-justify": heroBtnJustify,
    "--bottom-text-align": cfg.bottomTextAlign,
    "--bottom-btn-justify": bottomBtnJustify,
    "--card-btn-dim": cardBtnDim,
    // Section Order
    "--order-hero": orderMap.hero,
    "--order-perks": orderMap.perks,
    "--order-categories": orderMap.categories,
    "--order-featured": orderMap.featured,
    "--order-latest": orderMap.latest,
    "--order-bottom": orderMap.bottom,
  };
}

export function themeDataAttributes(cfg: StoreThemeConfig): Record<string, string> {
  return {
    "data-theme": cfg.preset.id,
    "data-dark": cfg.preset.dark ? "true" : "false",
    "data-card-style": cfg.cardStyle,
    "data-btn-style": cfg.btnStyle,
    "data-btn-size": cfg.btnSize,
    "data-header-sticky": cfg.headerSticky ? "true" : "false",
    "data-header-nav-align": cfg.headerNavAlign,
    "data-hero-img-pos": cfg.heroImagePos,
    "data-hero-btn-order": cfg.heroBtnOrder,
    "data-hero-btn-full": cfg.heroBtnAlign === "stretch" ? "true" : "false",
    "data-bottom-img-pos": cfg.bottomBannerImgPos,
    "data-card-btn-pos": cfg.cardBtnPos,
    "data-card-btn-size": cfg.cardBtnSize,
    "data-card-badge-pos": cfg.cardBadgePos,
  };
}

export const APPEARANCE_TEXT_KEYS = [
  "store_name",
  "store_tagline",
  "store_logo",
  "theme_preset",
  "store_layout",
  "card_aspect",
  "radius_style",
  "image_radius",
  "card_image_radius_px",
  "card_style",
  "header_style",
  "grid_columns",
  "grid_gap",
  // Typography
  "font_body",
  "font_heading",
  "custom_font_url",
  "custom_font_name",
  "font_scale",
  "hero_title_size",
  "section_title_size",
  "heading_weight",
  "line_height_mode",
  // Header & Dimensions
  "header_height",
  "logo_size",
  "store_name_size",
  "header_nav_align",
  "container_width",
  "section_spacing",
  // Images
  "hero_height",
  "hero_split",
  "hero_image_pos",
  "hero_image_scale",
  "hero_image_fit",
  "hero_image_focus",
  "bottom_banner_height",
  "bottom_banner_img_pos",
  "bottom_banner_img_scale",
  "card_image_fit",
  "card_image_scale",
  // Buttons
  "btn_size",
  "btn_radius_px",
  "btn_style",
  "hero_text_align",
  "hero_btn_align",
  "hero_btn_order",
  "bottom_text_align",
  "card_btn_pos",
  "card_btn_size",
  "card_badge_pos",
  // Order
  "section_order",
  // Colors
  "custom_brand_color",
  "custom_bg_color",
  "custom_surface_color",
  "custom_ink_color",
  "announcement_bg_color",
  "header_bg_color",
  "header_text_color",
  "footer_bg_color",
  "footer_text_color",
  // Media & Texts
  "header_bg_image",
  "header_bg_overlay",
  "hero_image_url",
  "hero_eyebrow",
  "hero_title",
  "hero_subtitle",
  "hero_button_text",
  "hero_button_link",
  "hero_secondary_text",
  "bottom_banner_image",
  "bottom_banner_title",
  "bottom_banner_subtitle",
  "bottom_banner_button",
  "categories_title",
  "featured_title",
  "latest_title",
  "perk_1_title",
  "perk_1_desc",
  "perk_2_title",
  "perk_2_desc",
  "perk_3_title",
  "perk_3_desc",
  "perk_4_title",
  "perk_4_desc",
  "footer_copyright",
  "brand_story",
  "featured_product_id",
  "announcement_text",
] as const;

export const APPEARANCE_BOOL_KEYS = [
  "show_announcement",
  "show_categories",
  "show_perks",
  "show_featured",
  "show_latest",
  "show_bottom_banner",
  "show_card_brand",
  "show_quick_add",
  "header_sticky",
  "show_header_search",
  "show_header_nav",
  "show_hero_secondary",
] as const;
