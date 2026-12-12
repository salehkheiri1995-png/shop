"use client";

import { useState, useTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { saveAppearance, saveAppearanceRecord } from "@/app/admin/actions";
import { useToast } from "@/components/toast-provider";
import { toToman } from "@/lib/format";
import {
  isSafeFontUrl,
  THEME_PRESETS,
  LAYOUT_MODES,
  IMAGE_RADIUS_MAP,
  RADIUS_MAP,
  FONT_OPTIONS,
  CONTAINER_WIDTH_MAP,
  SECTION_SPACING_MAP,
  BTN_SIZE_MAP,
  HERO_SPLIT_MAP,
  LINE_HEIGHT_MAP,
  HOME_SECTION_LABELS,
  DEFAULT_SECTION_ORDER,
  APPEARANCE_TEXT_KEYS,
  APPEARANCE_BOOL_KEYS,
  parseSectionOrder,
  resolveFontStack,
  fontFormatFromUrl,
  isValidHexColor,
  type ThemePresetId,
  type StoreLayoutMode,
  type CardAspectMode,
  type RadiusStyle,
  type ImageRadiusMode,
  type CardStyleMode,
  type HeaderStyleMode,
  type GridColumnsMode,
  type GridGapMode,
  type FontFamilyId,
  type HeadingFontId,
  type HeadingWeightMode,
  type LineHeightMode,
  type ContainerWidthMode,
  type SectionSpacingMode,
  type HeaderNavAlignMode,
  type HeroSplitMode,
  type HeroImagePosMode,
  type ImageFitMode,
  type ImageFocusMode,
  type BottomBannerImgPosMode,
  type ButtonSizeMode,
  type ButtonStyleMode,
  type TextAlignMode,
  type ButtonAlignMode,
  type HeroBtnOrderMode,
  type CardBtnPosMode,
  type CardBtnSizeMode,
  type CardBadgePosMode,
  type HomeSectionKey,
} from "@/lib/theme";
import { UploadIcon, CheckIcon, ExternalLinkIcon, SlidersIcon } from "@/components/icons";

type PreviewProduct = {
  id: string;
  name: string;
  brand: string | null;
  price: number;
  imageUrl: string;
};

type StudioTab = "skins" | "typography" | "dimensions" | "colors" | "media" | "texts";

const QUICK_COMBINATIONS: {
  label: string;
  desc: string;
  preset: ThemePresetId;
  layout: StoreLayoutMode;
  aspect: CardAspectMode;
  radius: RadiusStyle;
  imgRadius: ImageRadiusMode;
  cardStyle: CardStyleMode;
  headerStyle: HeaderStyleMode;
  cols: GridColumnsMode;
  gap: GridGapMode;
  fontBody: FontFamilyId;
  fontHeading: HeadingFontId;
  btnSize: ButtonSizeMode;
  cardBtnPos: CardBtnPosMode;
}[] = [
  {
    label: "بوتیک کیف و کفش چرم",
    desc: "پوسته چرم + فونت ریدکس + کارت قدی ۳:۴",
    preset: "espresso",
    layout: "fashion",
    aspect: "portrait",
    radius: "soft",
    imgRadius: "soft",
    cardStyle: "minimal",
    headerStyle: "classic",
    cols: "4",
    gap: "normal",
    fontBody: "readex",
    fontHeading: "same",
    btnSize: "md",
    cardBtnPos: "full-bottom",
  },
  {
    label: "گالری بدلیجات و طلا",
    desc: "پوسته لوکس + فونت نوتو نسخ + هدر وسط + ۳ ستون",
    preset: "luxury",
    layout: "jewelry",
    aspect: "square",
    radius: "sharp",
    imgRadius: "none",
    cardStyle: "bordered",
    headerStyle: "centered",
    cols: "3",
    gap: "airy",
    fontBody: "vazirmatn",
    fontHeading: "noto_naskh",
    btnSize: "lg",
    cardBtnPos: "centered",
  },
  {
    label: "فروشگاه آرایشی و عطر",
    desc: "پوسته رزگلد + فونت روبیک + دکمه شناور روی عکس",
    preset: "rose",
    layout: "multi",
    aspect: "portrait",
    radius: "rounded",
    imgRadius: "rounded",
    cardStyle: "elevated",
    headerStyle: "centered",
    cols: "4",
    gap: "normal",
    fontBody: "rubik",
    fontHeading: "same",
    btnSize: "md",
    cardBtnPos: "overlay",
  },
  {
    label: "تک‌محصولی پرمیوم",
    desc: "لندینگ فروش مستقیم + پوسته تیره + فونت آی‌بی‌ام",
    preset: "midnight",
    layout: "single",
    aspect: "square",
    radius: "soft",
    imgRadius: "soft",
    cardStyle: "bordered",
    headerStyle: "classic",
    cols: "4",
    gap: "normal",
    fontBody: "ibm_plex",
    fontHeading: "same",
    btnSize: "lg",
    cardBtnPos: "full-bottom",
  },
  {
    label: "کاتالوگ دیجیتال سریع",
    desc: "پوسته تکنولوژی + فونت آی‌بی‌ام + ۵ ستون فشرده",
    preset: "tech",
    layout: "catalog",
    aspect: "square",
    radius: "soft",
    imgRadius: "subtle",
    cardStyle: "bordered",
    headerStyle: "classic",
    cols: "5",
    gap: "compact",
    fontBody: "ibm_plex",
    fontHeading: "same",
    btnSize: "sm",
    cardBtnPos: "inline",
  },
];

const BUILTIN_MEDIA_GALLERY = [
  { label: "بوتیک و کلکسیون مدرن", url: "/uploads/banners/hero-editorial.webp" },
  { label: "عکاسی ادیتوریال فروشگاه", url: "/uploads/banners/promo-editorial.webp" },
];

export default function AdminAppearanceClient({
  settings,
  products,
}: {
  settings: Record<string, string>;
  products: PreviewProduct[];
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [tab, setTab] = useState<StudioTab>("skins");

  // هویت و پوسته
  const [storeName, setStoreName] = useState(settings.store_name ?? "فروشگاه");
  const [storeTagline, setStoreTagline] = useState(
    settings.store_tagline ?? "خرید آنلاین با ضمانت اصالت و ارسال سریع"
  );
  const [announcementText, setAnnouncementText] = useState(
    settings.announcement_text ??
      "ارسال رایگان برای سفارش‌های بالای ۳ میلیون تومان — ضمانت اصالت و ۷ روز بازگشت کالا"
  );
  const [preset, setPreset] = useState<ThemePresetId>(
    (settings.theme_preset as ThemePresetId) || "minimal"
  );
  const [layoutMode, setLayoutMode] = useState<StoreLayoutMode>(
    (settings.store_layout as StoreLayoutMode) || "multi"
  );
  const [cardAspect, setCardAspect] = useState<CardAspectMode>(
    (settings.card_aspect as CardAspectMode) || "square"
  );
  const [radiusStyle, setRadiusStyle] = useState<RadiusStyle>(
    (settings.radius_style as RadiusStyle) || "soft"
  );
  const [imageRadius, setImageRadius] = useState<ImageRadiusMode>(
    (settings.image_radius as ImageRadiusMode) || "none"
  );
  const [cardImageRadiusPx, setCardImageRadiusPx] = useState<string>(
    settings.card_image_radius_px ?? ""
  );
  const [cardStyle, setCardStyle] = useState<CardStyleMode>(
    (settings.card_style as CardStyleMode) || "bordered"
  );
  const [headerStyle, setHeaderStyle] = useState<HeaderStyleMode>(
    (settings.header_style as HeaderStyleMode) || "classic"
  );
  const [gridColumns, setGridColumns] = useState<GridColumnsMode>(
    (settings.grid_columns as GridColumnsMode) || "4"
  );
  const [gridGap, setGridGap] = useState<GridGapMode>(
    (settings.grid_gap as GridGapMode) || "normal"
  );
  const [featuredProductId, setFeaturedProductId] = useState(
    settings.featured_product_id ?? products[0]?.id ?? ""
  );
  const [brandStory, setBrandStory] = useState(
    settings.brand_story ??
      "ما هر محصول را با وسواس در کیفیت ساخت، اصالت مواد اولیه و جزئیات طراحی انتخاب می‌کنیم تا تجربه‌ای ماندگار از خرید آنلاین بسازیم."
  );

  // فونت و تایپوگرافی
  const [fontBody, setFontBody] = useState<FontFamilyId>(
    (settings.font_body as FontFamilyId) || "vazirmatn"
  );
  const [fontHeading, setFontHeading] = useState<HeadingFontId>(
    (settings.font_heading as HeadingFontId) || "same"
  );
  const [customFontUrl, setCustomFontUrl] = useState(settings.custom_font_url ?? "");
  const [customFontName, setCustomFontName] = useState(settings.custom_font_name ?? "");
  const [fontScale, setFontScale] = useState(Number(settings.font_scale || 100) || 100);
  const [heroTitleSize, setHeroTitleSize] = useState(Number(settings.hero_title_size || 40) || 40);
  const [sectionTitleSize, setSectionTitleSize] = useState(
    Number(settings.section_title_size || 24) || 24
  );
  const [headingWeight, setHeadingWeight] = useState<HeadingWeightMode>(
    (settings.heading_weight as HeadingWeightMode) || "900"
  );
  const [lineHeightMode, setLineHeightMode] = useState<LineHeightMode>(
    (settings.line_height_mode as LineHeightMode) || "normal"
  );

  // ابعاد هدر، لوگو و صفحه
  const [headerHeight, setHeaderHeight] = useState(Number(settings.header_height || 70) || 70);
  const [logoSize, setLogoSize] = useState(Number(settings.logo_size || 40) || 40);
  const [storeNameSize, setStoreNameSize] = useState(Number(settings.store_name_size || 17) || 17);
  const [headerSticky, setHeaderSticky] = useState((settings.header_sticky ?? "true") !== "false");
  const [headerNavAlign, setHeaderNavAlign] = useState<HeaderNavAlignMode>(
    (settings.header_nav_align as HeaderNavAlignMode) || "start"
  );
  const [showHeaderSearch, setShowHeaderSearch] = useState(
    (settings.show_header_search ?? "true") !== "false"
  );
  const [showHeaderNav, setShowHeaderNav] = useState(
    (settings.show_header_nav ?? "true") !== "false"
  );
  const [containerWidth, setContainerWidth] = useState<ContainerWidthMode>(
    (settings.container_width as ContainerWidthMode) || "standard"
  );
  const [sectionSpacing, setSectionSpacing] = useState<SectionSpacingMode>(
    (settings.section_spacing as SectionSpacingMode) || "normal"
  );

  // اندازه، زوم و جایگاه تصاویر
  const [heroHeight, setHeroHeight] = useState(Number(settings.hero_height || 440) || 440);
  const [heroSplit, setHeroSplit] = useState<HeroSplitMode>(
    (settings.hero_split as HeroSplitMode) || "50-50"
  );
  const [heroImagePos, setHeroImagePos] = useState<HeroImagePosMode>(
    (settings.hero_image_pos as HeroImagePosMode) || "left"
  );
  const [heroImageScale, setHeroImageScale] = useState(
    Number(settings.hero_image_scale || 100) || 100
  );
  const [heroImageFit, setHeroImageFit] = useState<ImageFitMode>(
    (settings.hero_image_fit as ImageFitMode) || "cover"
  );
  const [heroImageFocus, setHeroImageFocus] = useState<ImageFocusMode>(
    (settings.hero_image_focus as ImageFocusMode) || "center"
  );
  const [bottomBannerHeight, setBottomBannerHeight] = useState(
    Number(settings.bottom_banner_height || 300) || 300
  );
  const [bottomBannerImgPos, setBottomBannerImgPos] = useState<BottomBannerImgPosMode>(
    (settings.bottom_banner_img_pos as BottomBannerImgPosMode) || "right"
  );
  const [bottomBannerImgScale, setBottomBannerImgScale] = useState(
    Number(settings.bottom_banner_img_scale || 100) || 100
  );
  const [cardImageFit, setCardImageFit] = useState<ImageFitMode>(
    (settings.card_image_fit as ImageFitMode) || "cover"
  );
  const [cardImageScale, setCardImageScale] = useState(
    Number(settings.card_image_scale || 100) || 100
  );

  // اندازه، استایل و جایگاه دکمه‌ها
  const [btnSize, setBtnSize] = useState<ButtonSizeMode>(
    (settings.btn_size as ButtonSizeMode) || "md"
  );
  const [btnRadiusPx, setBtnRadiusPx] = useState<string>(settings.btn_radius_px ?? "");
  const [btnStyle, setBtnStyle] = useState<ButtonStyleMode>(
    (settings.btn_style as ButtonStyleMode) || "solid"
  );
  const [heroTextAlign, setHeroTextAlign] = useState<TextAlignMode>(
    (settings.hero_text_align as TextAlignMode) || "right"
  );
  const [heroBtnAlign, setHeroBtnAlign] = useState<ButtonAlignMode>(
    (settings.hero_btn_align as ButtonAlignMode) || "start"
  );
  const [heroBtnOrder, setHeroBtnOrder] = useState<HeroBtnOrderMode>(
    (settings.hero_btn_order as HeroBtnOrderMode) || "primary-first"
  );
  const [showHeroSecondary, setShowHeroSecondary] = useState(
    (settings.show_hero_secondary ?? "true") !== "false"
  );
  const [bottomTextAlign, setBottomTextAlign] = useState<TextAlignMode>(
    (settings.bottom_text_align as TextAlignMode) || "right"
  );
  const [cardBtnPos, setCardBtnPos] = useState<CardBtnPosMode>(
    (settings.card_btn_pos as CardBtnPosMode) || "inline"
  );
  const [cardBtnSize, setCardBtnSize] = useState<CardBtnSizeMode>(
    (settings.card_btn_size as CardBtnSizeMode) || "md"
  );
  const [cardBadgePos, setCardBadgePos] = useState<CardBadgePosMode>(
    (settings.card_badge_pos as CardBadgePosMode) || "default"
  );

  // ترتیب بخش‌های صفحه اصلی
  const [sectionOrder, setSectionOrder] = useState<HomeSectionKey[]>(() =>
    parseSectionOrder(settings.section_order ?? DEFAULT_SECTION_ORDER.join(","))
  );

  // رنگ‌بندی آزاد تک‌تک بخش‌ها
  const [customBrandColor, setCustomBrandColor] = useState(settings.custom_brand_color ?? "");
  const [customBgColor, setCustomBgColor] = useState(settings.custom_bg_color ?? "");
  const [customSurfaceColor, setCustomSurfaceColor] = useState(settings.custom_surface_color ?? "");
  const [customInkColor, setCustomInkColor] = useState(settings.custom_ink_color ?? "");
  const [announcementBgColor, setAnnouncementBgColor] = useState(
    settings.announcement_bg_color ?? ""
  );
  const [headerBgColor, setHeaderBgColor] = useState(settings.header_bg_color ?? "");
  const [headerTextColor, setHeaderTextColor] = useState(settings.header_text_color ?? "");
  const [footerBgColor, setFooterBgColor] = useState(settings.footer_bg_color ?? "");
  const [footerTextColor, setFooterTextColor] = useState(settings.footer_text_color ?? "");

  // تصاویر هدر، هیرو، بنر پایین و لوگو
  const [logo, setLogo] = useState(settings.store_logo ?? "");
  const [headerBgImage, setHeaderBgImage] = useState(settings.header_bg_image ?? "");
  const [headerBgOverlay, setHeaderBgOverlay] = useState(
    Number(settings.header_bg_overlay ?? "55") || 55
  );
  const [heroImageUrl, setHeroImageUrl] = useState(settings.hero_image_url ?? "");
  const [bottomBannerImage, setBottomBannerImage] = useState(settings.bottom_banner_image ?? "");

  // متن‌های قابل ویرایش کل صفحه
  const [heroEyebrow, setHeroEyebrow] = useState(settings.hero_eyebrow ?? "");
  const [heroTitle, setHeroTitle] = useState(settings.hero_title ?? "");
  const [heroSubtitle, setHeroSubtitle] = useState(settings.hero_subtitle ?? "");
  const [heroButtonText, setHeroButtonText] = useState(settings.hero_button_text ?? "");
  const [heroButtonLink, setHeroButtonLink] = useState(settings.hero_button_link ?? "/products");
  const [heroSecondaryText, setHeroSecondaryText] = useState(settings.hero_secondary_text ?? "");
  const [categoriesTitle, setCategoriesTitle] = useState(settings.categories_title ?? "");
  const [featuredTitle, setFeaturedTitle] = useState(settings.featured_title ?? "");
  const [latestTitle, setLatestTitle] = useState(settings.latest_title ?? "");
  const [bottomBannerTitle, setBottomBannerTitle] = useState(settings.bottom_banner_title ?? "");
  const [bottomBannerSubtitle, setBottomBannerSubtitle] = useState(
    settings.bottom_banner_subtitle ?? ""
  );
  const [bottomBannerButton, setBottomBannerButton] = useState(
    settings.bottom_banner_button ?? ""
  );
  const [footerCopyright, setFooterCopyright] = useState(settings.footer_copyright ?? "");

  const [perk1Title, setPerk1Title] = useState(settings.perk_1_title ?? "ارسال سریع و ایمن");
  const [perk1Desc, setPerk1Desc] = useState(settings.perk_1_desc ?? "تحویل به سراسر کشور");
  const [perk2Title, setPerk2Title] = useState(settings.perk_2_title ?? "ضمانت اصالت کالا");
  const [perk2Desc, setPerk2Desc] = useState(settings.perk_2_desc ?? "بررسی کیفی پیش از ارسال");
  const [perk3Title, setPerk3Title] = useState(settings.perk_3_title ?? "پرداخت مطمئن");
  const [perk3Desc, setPerk3Desc] = useState(settings.perk_3_desc ?? "درگاه شاپرک و تایید امن");
  const [perk4Title, setPerk4Title] = useState(settings.perk_4_title ?? "پشتیبانی پاسخگو");
  const [perk4Desc, setPerk4Desc] = useState(
    settings.perk_4_desc ?? "همراه شما در تمام مراحل خرید"
  );

  // سوییچ بخش‌ها
  const [showAnnouncement, setShowAnnouncement] = useState(
    (settings.show_announcement ?? "true") !== "false"
  );
  const [showPerks, setShowPerks] = useState((settings.show_perks ?? "true") !== "false");
  const [showCategories, setShowCategories] = useState(
    (settings.show_categories ?? "true") !== "false"
  );
  const [showFeatured, setShowFeatured] = useState((settings.show_featured ?? "true") !== "false");
  const [showLatest, setShowLatest] = useState((settings.show_latest ?? "true") !== "false");
  const [showBottomBanner, setShowBottomBanner] = useState(
    (settings.show_bottom_banner ?? "true") !== "false"
  );
  const [showCardBrand, setShowCardBrand] = useState(
    (settings.show_card_brand ?? "true") !== "false"
  );
  const [showQuickAdd, setShowQuickAdd] = useState((settings.show_quick_add ?? "true") !== "false");

  const [uploadingSlot, setUploadingSlot] = useState<string | null>(null);
  const [pending, start] = useTransition();

  // محاسبه مقادیر زنده برای پیش‌نمایش
  const activePreset = THEME_PRESETS[preset] ?? THEME_PRESETS.minimal;
  const liveBg = isValidHexColor(customBgColor) ? customBgColor : activePreset.vars.bg;
  const liveSurface = isValidHexColor(customSurfaceColor)
    ? customSurfaceColor
    : activePreset.vars.surface;
  const liveInk = isValidHexColor(customInkColor) ? customInkColor : activePreset.vars.ink;
  const liveBrand = isValidHexColor(customBrandColor) ? customBrandColor : activePreset.vars.brand;
  const liveAnnBg = isValidHexColor(announcementBgColor) ? announcementBgColor : liveBrand;
  const liveHeaderBg = isValidHexColor(headerBgColor) ? headerBgColor : liveSurface;
  const liveHeaderInk = isValidHexColor(headerTextColor)
    ? headerTextColor
    : headerBgImage
    ? "#ffffff"
    : liveInk;
  const liveFooterBg = isValidHexColor(footerBgColor)
    ? footerBgColor
    : activePreset.vars.footerBg;
  const liveFooterInk = isValidHexColor(footerTextColor)
    ? footerTextColor
    : activePreset.vars.footerInk;
  const activeRadius = RADIUS_MAP[radiusStyle];
  const liveBtnRadius = btnRadiusPx !== "" ? `${btnRadiusPx}px` : activeRadius.btn;
  const activeImgPx =
    cardImageRadiusPx !== "" ? `${cardImageRadiusPx}px` : IMAGE_RADIUS_MAP[imageRadius].px;
  const liveBodyFont = resolveFontStack(fontBody, Boolean(customFontUrl));
  const liveHeadingFont =
    fontHeading === "same" ? liveBodyFont : resolveFontStack(fontHeading, Boolean(customFontUrl));

  const uploadImage = async (
    file: File,
    folder: "branding" | "banners",
    slot: string,
    onDone: (url: string) => void
  ) => {
    setUploadingSlot(slot);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("folder", folder);
      const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) toast(data.error ?? "خطا در آپلود تصویر", "error");
      else {
        onDone(data.url);
        toast(`تصویر با فرمت سبک WebP ذخیره شد (${data.sizeKb} KB)`, "success");
      }
    } finally {
      setUploadingSlot(null);
    }
  };

  const uploadFont = async (file: File) => {
    setUploadingSlot("font");
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/upload-font", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error ?? "خطا در آپلود فایل فونت", "error");
      } else {
        setCustomFontUrl(data.url);
        setCustomFontName(data.name || file.name);
        setFontBody("custom");
        toast(`فونت «${data.name}» با موفقیت آپلود و انتخاب شد (${data.sizeKb} KB)`, "success");
      }
    } finally {
      setUploadingSlot(null);
    }
  };

  const moveSection = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= sectionOrder.length) return;
    const next = [...sectionOrder];
    [next[idx], next[target]] = [next[target], next[idx]];
    setSectionOrder(next);
  };

  const resetAllCustomColors = () => {
    setCustomBrandColor("");
    setCustomBgColor("");
    setCustomSurfaceColor("");
    setCustomInkColor("");
    setAnnouncementBgColor("");
    setHeaderBgColor("");
    setHeaderTextColor("");
    setFooterBgColor("");
    setFooterTextColor("");
    toast("تمام رنگ‌های دستی به رنگ پیش‌فرض پوسته بازنشانی شدند", "info");
  };

  const resetDimensionsAndButtons = () => {
    setFontBody("vazirmatn");
    setFontHeading("same");
    setFontScale(100);
    setHeroTitleSize(40);
    setSectionTitleSize(24);
    setHeadingWeight("900");
    setLineHeightMode("normal");
    setHeaderHeight(70);
    setLogoSize(40);
    setStoreNameSize(17);
    setHeaderSticky(true);
    setHeaderNavAlign("start");
    setShowHeaderSearch(true);
    setShowHeaderNav(true);
    setContainerWidth("standard");
    setSectionSpacing("normal");
    setHeroHeight(440);
    setHeroSplit("50-50");
    setHeroImagePos("left");
    setHeroImageScale(100);
    setHeroImageFit("cover");
    setHeroImageFocus("center");
    setBottomBannerHeight(300);
    setBottomBannerImgPos("right");
    setBottomBannerImgScale(100);
    setCardImageFit("cover");
    setCardImageScale(100);
    setCardImageRadiusPx("");
    setBtnSize("md");
    setBtnRadiusPx("");
    setBtnStyle("solid");
    setHeroTextAlign("right");
    setHeroBtnAlign("start");
    setHeroBtnOrder("primary-first");
    setShowHeroSecondary(true);
    setBottomTextAlign("right");
    setCardBtnPos("inline");
    setCardBtnSize("md");
    setCardBadgePos("default");
    setSectionOrder(DEFAULT_SECTION_ORDER);
    toast("ابعاد، فونت‌ها و جایگاه دکمه‌ها به استاندارد پیش‌فرض برگشت", "info");
  };

  const applyQuickCombo = (c: (typeof QUICK_COMBINATIONS)[number]) => {
    setPreset(c.preset);
    setLayoutMode(c.layout);
    setCardAspect(c.aspect);
    setRadiusStyle(c.radius);
    setImageRadius(c.imgRadius);
    setCardImageRadiusPx("");
    setCardStyle(c.cardStyle);
    setHeaderStyle(c.headerStyle);
    setGridColumns(c.cols);
    setGridGap(c.gap);
    setFontBody(c.fontBody);
    setFontHeading(c.fontHeading);
    setBtnSize(c.btnSize);
    setCardBtnPos(c.cardBtnPos);
    resetAllCustomColors();
    toast(`ترکیب «${c.label}» اعمال شد — برای انتشار دکمه ذخیره را بزنید`, "info");
  };

  const buildPayloadRecord = (): Record<string, string> => ({
    store_name: storeName,
    store_tagline: storeTagline,
    store_logo: logo,
    announcement_text: announcementText,
    theme_preset: preset,
    store_layout: layoutMode,
    card_aspect: cardAspect,
    radius_style: radiusStyle,
    image_radius: imageRadius,
    card_image_radius_px: cardImageRadiusPx,
    card_style: cardStyle,
    header_style: headerStyle,
    grid_columns: gridColumns,
    grid_gap: gridGap,
    font_body: fontBody,
    font_heading: fontHeading,
    custom_font_url: customFontUrl,
    custom_font_name: customFontName,
    font_scale: String(fontScale),
    hero_title_size: String(heroTitleSize),
    section_title_size: String(sectionTitleSize),
    heading_weight: headingWeight,
    line_height_mode: lineHeightMode,
    header_height: String(headerHeight),
    logo_size: String(logoSize),
    store_name_size: String(storeNameSize),
    header_nav_align: headerNavAlign,
    container_width: containerWidth,
    section_spacing: sectionSpacing,
    hero_height: String(heroHeight),
    hero_split: heroSplit,
    hero_image_pos: heroImagePos,
    hero_image_scale: String(heroImageScale),
    hero_image_fit: heroImageFit,
    hero_image_focus: heroImageFocus,
    bottom_banner_height: String(bottomBannerHeight),
    bottom_banner_img_pos: bottomBannerImgPos,
    bottom_banner_img_scale: String(bottomBannerImgScale),
    card_image_fit: cardImageFit,
    card_image_scale: String(cardImageScale),
    btn_size: btnSize,
    btn_radius_px: btnRadiusPx,
    btn_style: btnStyle,
    hero_text_align: heroTextAlign,
    hero_btn_align: heroBtnAlign,
    hero_btn_order: heroBtnOrder,
    bottom_text_align: bottomTextAlign,
    card_btn_pos: cardBtnPos,
    card_btn_size: cardBtnSize,
    card_badge_pos: cardBadgePos,
    section_order: sectionOrder.join(","),
    featured_product_id: featuredProductId,
    brand_story: brandStory,
    custom_brand_color: isValidHexColor(customBrandColor) ? customBrandColor : "",
    custom_bg_color: isValidHexColor(customBgColor) ? customBgColor : "",
    custom_surface_color: isValidHexColor(customSurfaceColor) ? customSurfaceColor : "",
    custom_ink_color: isValidHexColor(customInkColor) ? customInkColor : "",
    announcement_bg_color: isValidHexColor(announcementBgColor) ? announcementBgColor : "",
    header_bg_color: isValidHexColor(headerBgColor) ? headerBgColor : "",
    header_text_color: isValidHexColor(headerTextColor) ? headerTextColor : "",
    footer_bg_color: isValidHexColor(footerBgColor) ? footerBgColor : "",
    footer_text_color: isValidHexColor(footerTextColor) ? footerTextColor : "",
    header_bg_image: headerBgImage,
    header_bg_overlay: String(headerBgOverlay),
    hero_image_url: heroImageUrl,
    hero_eyebrow: heroEyebrow,
    hero_title: heroTitle,
    hero_subtitle: heroSubtitle,
    hero_button_text: heroButtonText,
    hero_button_link: heroButtonLink,
    hero_secondary_text: heroSecondaryText,
    bottom_banner_image: bottomBannerImage,
    bottom_banner_title: bottomBannerTitle,
    bottom_banner_subtitle: bottomBannerSubtitle,
    bottom_banner_button: bottomBannerButton,
    categories_title: categoriesTitle,
    featured_title: featuredTitle,
    latest_title: latestTitle,
    perk_1_title: perk1Title,
    perk_1_desc: perk1Desc,
    perk_2_title: perk2Title,
    perk_2_desc: perk2Desc,
    perk_3_title: perk3Title,
    perk_3_desc: perk3Desc,
    perk_4_title: perk4Title,
    perk_4_desc: perk4Desc,
    footer_copyright: footerCopyright,
    show_announcement: showAnnouncement ? "true" : "false",
    show_perks: showPerks ? "true" : "false",
    show_categories: showCategories ? "true" : "false",
    show_featured: showFeatured ? "true" : "false",
    show_latest: showLatest ? "true" : "false",
    show_bottom_banner: showBottomBanner ? "true" : "false",
    show_card_brand: showCardBrand ? "true" : "false",
    show_quick_add: showQuickAdd ? "true" : "false",
    header_sticky: headerSticky ? "true" : "false",
    show_header_search: showHeaderSearch ? "true" : "false",
    show_header_nav: showHeaderNav ? "true" : "false",
    show_hero_secondary: showHeroSecondary ? "true" : "false",
  });

  const handleExportJson = () => {
    const payload = buildPayloadRecord();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `store-theme-${preset}-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast("فایل بکاپ طراحی قالب دانلود شد (آماده استفاده برای مشتریان دیگر)", "success");
  };

  const handleImportJson = async (file: File) => {
    try {
      const txt = await file.text();
      const parsed = JSON.parse(txt) as Record<string, string>;
      if (!parsed || typeof parsed !== "object") throw new Error("invalid");
      const allowed = new Set<string>([...APPEARANCE_TEXT_KEYS, ...APPEARANCE_BOOL_KEYS]);
      const clean: Record<string, string> = {};
      for (const [k, v] of Object.entries(parsed)) {
        if (allowed.has(k) && (typeof v === "string" || typeof v === "number" || typeof v === "boolean")) {
          clean[k] = String(v);
        }
      }
      start(async () => {
        const res = await saveAppearanceRecord(clean);
        if (res?.ok) {
          toast("قالب از فایل JSON با موفقیت بارگذاری و اعمال شد!", "success");
          window.location.reload();
        }
      });
    } catch {
      toast("فایل JSON معتبر نیست", "error");
    }
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData();
    const record = buildPayloadRecord();
    for (const [k, v] of Object.entries(record)) {
      if ((APPEARANCE_BOOL_KEYS as readonly string[]).includes(k)) {
        if (v === "true") fd.set(k, "on");
      } else {
        fd.set(k, v);
      }
    }

    start(async () => {
      const res = await saveAppearance(fd);
      if (res?.ok) {
        toast("تمام تغییرات فونت، ابعاد، دکمه‌ها، رنگ‌ها و تصاویر منتشر شد", "success");
        router.refresh();
      }
    });
  };

  const sampleProducts = products.slice(0, 3);
  const previewAspectClass =
    cardAspect === "portrait"
      ? "aspect-[3/4]"
      : cardAspect === "landscape"
      ? "aspect-[4/3]"
      : "aspect-square";

  const tabs: { id: StudioTab; label: string }[] = [
    { id: "skins", label: "۱. پوسته و ترتیب بخش‌ها" },
    { id: "typography", label: "۲. فونت و تایپوگرافی" },
    { id: "dimensions", label: "۳. هدر، تصاویر و دکمه‌ها" },
    { id: "colors", label: "۴. رنگ‌بندی آزاد" },
    { id: "media", label: "۵. عکس‌ها و لوگو" },
    { id: "texts", label: "۶. متن‌های سایت" },
  ];

  const colorPickers: {
    label: string;
    desc: string;
    value: string;
    fallback: string;
    onChange: (v: string) => void;
  }[] = [
    { label: "رنگ پس‌زمینه کل سایت", desc: "رنگ پس‌زمینه اصلی صفحات", value: customBgColor, fallback: activePreset.vars.bg, onChange: setCustomBgColor },
    { label: "رنگ کارت‌ها و باکس‌ها", desc: "رنگ زمینه کارت محصول و پنل‌ها", value: customSurfaceColor, fallback: activePreset.vars.surface, onChange: setCustomSurfaceColor },
    { label: "رنگ متن‌های اصلی", desc: "تیترها و نوشته‌های اصلی", value: customInkColor, fallback: activePreset.vars.ink, onChange: setCustomInkColor },
    { label: "رنگ دکمه‌ها و برند", desc: "دکمه خرید، برچسب‌ها و اکشن‌ها", value: customBrandColor, fallback: activePreset.vars.brand, onChange: setCustomBrandColor },
    { label: "رنگ پس‌زمینه هدر", desc: "نوار منو و لوگوی بالای سایت", value: headerBgColor, fallback: activePreset.vars.surface, onChange: setHeaderBgColor },
    { label: "رنگ متن و آیکون هدر", desc: "نام برند و لینک‌های بالای سایت", value: headerTextColor, fallback: activePreset.vars.ink, onChange: setHeaderTextColor },
    { label: "رنگ نوار اعلان بالا", desc: "نوار باریک اطلاع‌رسانی بالای هدر", value: announcementBgColor, fallback: liveBrand, onChange: setAnnouncementBgColor },
    { label: "رنگ پس‌زمینه فوتر", desc: "بخش پایانی سایت", value: footerBgColor, fallback: activePreset.vars.footerBg, onChange: setFooterBgColor },
    { label: "رنگ متن‌های فوتر", desc: "لینک‌ها و توضیحات پایین سایت", value: footerTextColor, fallback: activePreset.vars.footerInk, onChange: setFooterTextColor },
  ];

  const previewHeroCols =
    heroImagePos === "top"
      ? "1fr"
      : heroSplit === "60-40"
      ? "1.5fr 1fr"
      : heroSplit === "40-60"
      ? "1fr 1.5fr"
      : heroSplit === "35-65"
      ? "0.85fr 1.65fr"
      : "1fr 1fr";

  const previewBtnPad =
    btnSize === "sm"
      ? "4px 10px"
      : btnSize === "lg"
      ? "8px 18px"
      : btnSize === "xl"
      ? "10px 22px"
      : "6px 14px";

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-6xl">
      {/* تزریق فونت اختصاصی آپلودی برای پیش‌نمایش زنده (فقط مسیر ایمن) */}
      {customFontUrl && isSafeFontUrl(customFontUrl) && (
        <style
          dangerouslySetInnerHTML={{
            __html: `@font-face { font-family: "CustomStoreFont"; src: url("${customFontUrl}") format("${fontFormatFromUrl(customFontUrl)}"); font-weight: 100 900; font-display: swap; }`,
          }}
        />
      )}

      {/* هدر استودیو */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-slate-900 flex items-center gap-2">
            <SlidersIcon className="w-5 h-5 text-indigo-600" />
            استودیوی حرفه‌ای طراحی، فونت، چیدمان و سفارشی‌سازی سایت
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            فونت، اندازه هدر و لوگو، ابعاد و زوم تصاویر، اندازه و مکان دکمه‌ها، رنگ‌ها و ترتیب بخش‌ها را آزادانه تنظیم کنید
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/"
            target="_blank"
            className="inline-flex items-center gap-1.5 border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold px-3.5 py-2.5 rounded-xl"
          >
            <ExternalLinkIcon className="w-4 h-4" />
            مشاهده زنده + ویرایشگر روی سایت
          </Link>
          <button
            type="submit"
            disabled={pending || Boolean(uploadingSlot)}
            className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-black px-5 py-2.5 rounded-xl shadow-sm transition"
          >
            {pending ? "در حال انتشار..." : "ذخیره و انتشار تغییرات"}
          </button>
        </div>
      </div>

      {/* پیش‌نمایش زنده تعاملی */}
      <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-xs font-black text-slate-900">پیش‌نمایش زنده (قبل از ذخیره)</span>
            <span className="text-[11px] text-slate-400 mr-2">
              فونت: {FONT_OPTIONS[fontBody]?.name.split(" ")[0]} • هدر: {headerHeight}px • دکمه: {BTN_SIZE_MAP[btnSize].label} • {gridColumns} ستون
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_COMBINATIONS.map((c) => (
              <button
                key={c.label}
                type="button"
                onClick={() => applyQuickCombo(c)}
                title={c.desc}
                className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-900 hover:text-white text-slate-700 transition"
              >
                ✦ {c.label}
              </button>
            ))}
          </div>
        </div>

        <div
          className="rounded-2xl border overflow-hidden transition-all duration-300"
          style={{
            backgroundColor: liveBg,
            borderColor: activePreset.vars.border,
            color: liveInk,
            fontFamily: liveBodyFont,
          }}
        >
          {showAnnouncement && announcementText && (
            <div
              className="text-[10px] font-bold text-center py-1.5 px-3 truncate"
              style={{ backgroundColor: liveAnnBg, color: "#ffffff" }}
            >
              {announcementText}
            </div>
          )}

          {/* پیش‌نمایش زنده هدر */}
          <div
            className="relative border-b overflow-hidden transition-all"
            style={{
              backgroundColor: liveHeaderBg,
              borderColor: activePreset.vars.border,
              color: liveHeaderInk,
              minHeight: `${Math.round(headerHeight * 0.72)}px`,
            }}
          >
            {headerBgImage && (
              <>
                <Image src={headerBgImage} alt="پس‌زمینه هدر" fill sizes="900px" className="object-cover" />
                <div
                  className="absolute inset-0"
                  style={{ backgroundColor: `rgba(0,0,0,${headerBgOverlay / 100})` }}
                />
              </>
            )}
            <div
              className={`relative px-4 py-2.5 flex items-center gap-3 ${
                headerStyle === "centered" ? "justify-center" : "justify-between"
              }`}
              style={{ minHeight: `${Math.round(headerHeight * 0.72)}px` }}
            >
              <div className="flex items-center gap-2">
                {logo ? (
                  <div
                    className="relative rounded-md overflow-hidden border bg-white shrink-0"
                    style={{
                      width: `${Math.round(logoSize * 0.72)}px`,
                      height: `${Math.round(logoSize * 0.72)}px`,
                    }}
                  >
                    <Image src={logo} alt="لوگو" fill sizes="60px" className="object-contain p-0.5" />
                  </div>
                ) : (
                  <span
                    className="flex items-center justify-center font-black text-xs shrink-0"
                    style={{
                      width: `${Math.round(logoSize * 0.72)}px`,
                      height: `${Math.round(logoSize * 0.72)}px`,
                      backgroundColor: liveBrand,
                      color: activePreset.vars.brandFg,
                      borderRadius: liveBtnRadius,
                    }}
                  >
                    {(storeName || "ف").charAt(0)}
                  </span>
                )}
                <div>
                  <div
                    className="font-black leading-tight"
                    style={{
                      fontFamily: liveHeadingFont,
                      fontSize: `${Math.max(11, Math.round(storeNameSize * 0.76))}px`,
                    }}
                  >
                    {storeName || "نام فروشگاه"}
                  </div>
                  {storeTagline && (
                    <div className="text-[9px] opacity-80 truncate max-w-[180px]">{storeTagline}</div>
                  )}
                </div>
              </div>

              {headerStyle === "classic" && (
                <div className="flex items-center gap-2">
                  {showHeaderSearch && (
                    <span
                      className="hidden sm:inline-block h-6 w-32 border text-[9px] px-2 leading-6 opacity-75"
                      style={{
                        backgroundColor: headerBgImage ? "rgba(255,255,255,0.18)" : activePreset.vars.surfaceAlt,
                        borderColor: headerBgImage ? "rgba(255,255,255,0.3)" : activePreset.vars.border,
                        borderRadius: liveBtnRadius,
                      }}
                    >
                      جستجو در محصولات...
                    </span>
                  )}
                  <span
                    className="h-6 px-2.5 text-[10px] font-bold flex items-center"
                    style={{
                      backgroundColor: liveBrand,
                      color: activePreset.vars.brandFg,
                      borderRadius: liveBtnRadius,
                    }}
                  >
                    سبد خرید
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* پیش‌نمایش مینی هیرو + ۳ کارت محصول */}
          <div className="p-4 space-y-3">
            <div
              className="grid overflow-hidden border transition-all"
              style={{
                gridTemplateColumns: previewHeroCols,
                backgroundColor: liveSurface,
                borderColor: activePreset.vars.border,
                borderRadius: activeRadius.card,
              }}
            >
              <div
                className="p-4 flex flex-col justify-center gap-1.5"
                style={{
                  textAlign: heroTextAlign,
                  order: heroImagePos === "right" || heroImagePos === "top" ? 2 : 1,
                }}
              >
                <div className="text-[9px] font-bold" style={{ color: liveBrand }}>
                  {heroEyebrow || storeTagline || storeName}
                </div>
                <div
                  className="leading-snug line-clamp-1"
                  style={{
                    fontFamily: liveHeadingFont,
                    fontWeight: Number(headingWeight),
                    fontSize: `${Math.max(13, Math.round(heroTitleSize * 0.42))}px`,
                  }}
                >
                  {heroTitle || `کلکسیون برگزیده ${storeName}`}
                </div>
                <div className="text-[10px] opacity-70 line-clamp-1">
                  {heroSubtitle || "انتخابی دقیق از محصولات اصیل با ارسال سریع"}
                </div>
                <div
                  className="pt-1.5 flex flex-wrap gap-1.5"
                  style={{
                    justifyContent:
                      heroBtnAlign === "center"
                        ? "center"
                        : heroBtnAlign === "end"
                        ? "flex-end"
                        : "flex-start",
                    flexDirection: heroBtnOrder === "secondary-first" ? "row-reverse" : "row",
                  }}
                >
                  <span
                    className="inline-block text-[9px] font-bold"
                    style={{
                      padding: previewBtnPad,
                      backgroundColor: btnStyle === "outline" ? "transparent" : liveBrand,
                      color: btnStyle === "outline" ? liveBrand : activePreset.vars.brandFg,
                      border: `1.5px solid ${liveBrand}`,
                      borderRadius: liveBtnRadius,
                      boxShadow: btnStyle === "shadow" ? "0 6px 14px -4px rgba(0,0,0,0.35)" : "none",
                      flex: heroBtnAlign === "stretch" ? "1 1 80px" : undefined,
                      textAlign: "center",
                    }}
                  >
                    {heroButtonText || "مشاهده محصولات"}
                  </span>
                  {showHeroSecondary && (
                    <span
                      className="inline-block text-[9px] font-bold border"
                      style={{
                        padding: previewBtnPad,
                        borderColor: activePreset.vars.border,
                        borderRadius: liveBtnRadius,
                        flex: heroBtnAlign === "stretch" ? "1 1 80px" : undefined,
                        textAlign: "center",
                      }}
                    >
                      {heroSecondaryText || "تخفیف‌ها"}
                    </span>
                  )}
                </div>
              </div>
              <div
                className="relative overflow-hidden"
                style={{
                  backgroundColor: activePreset.vars.surfaceAlt,
                  minHeight: `${Math.max(88, Math.round(heroHeight * 0.28))}px`,
                  order: heroImagePos === "right" || heroImagePos === "top" ? 1 : 2,
                }}
              >
                <Image
                  src={heroImageUrl || "/uploads/banners/hero-editorial.webp"}
                  alt="هیرو"
                  fill
                  sizes="380px"
                  style={{
                    objectFit: heroImageFit,
                    objectPosition: heroImageFocus,
                    transform: `scale(${heroImageScale / 100})`,
                  }}
                />
              </div>
            </div>

            <div
              className={`grid grid-cols-3 ${
                gridGap === "compact" ? "gap-2" : gridGap === "airy" ? "gap-5" : "gap-3"
              }`}
            >
              {sampleProducts.map((p) => (
                <div
                  key={p.id}
                  className="overflow-hidden transition-all"
                  style={{
                    backgroundColor: cardStyle === "minimal" ? "transparent" : liveSurface,
                    border:
                      cardStyle === "bordered"
                        ? `1px solid ${activePreset.vars.border}`
                        : "1px solid transparent",
                    boxShadow:
                      cardStyle === "elevated" ? "0 8px 20px -10px rgba(15,23,42,0.22)" : "none",
                    borderRadius: activeRadius.card,
                    padding: cardStyle === "minimal" ? "0px" : activeImgPx === "0px" ? "0px" : "6px",
                  }}
                >
                  <div
                    className={`relative ${previewAspectClass} overflow-hidden`}
                    style={{ backgroundColor: activePreset.vars.surfaceAlt, borderRadius: activeImgPx }}
                  >
                    {p.imageUrl && (
                      <Image
                        src={p.imageUrl}
                        alt={p.name}
                        fill
                        sizes="180px"
                        style={{
                          objectFit: cardImageFit,
                          transform: `scale(${cardImageScale / 100})`,
                        }}
                      />
                    )}
                    {showQuickAdd && cardBtnPos === "overlay" && (
                      <span
                        className="absolute bottom-1.5 left-1.5 text-[9px] font-bold px-2 py-0.5 shadow"
                        style={{
                          backgroundColor: liveBrand,
                          color: activePreset.vars.brandFg,
                          borderRadius: liveBtnRadius,
                        }}
                      >
                        + سبد
                      </span>
                    )}
                  </div>
                  <div className="pt-2 px-1.5 pb-1.5 space-y-1">
                    {showCardBrand && p.brand && (
                      <div className="text-[9px] opacity-60 truncate">{p.brand}</div>
                    )}
                    <div
                      className="text-[11px] font-bold truncate"
                      style={{ fontFamily: liveHeadingFont }}
                    >
                      {p.name}
                    </div>
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[10px] font-black">{toToman(p.price)}</span>
                      {showQuickAdd && cardBtnPos === "inline" && (
                        <span
                          className="text-[9px] font-bold px-2 py-0.5"
                          style={{
                            backgroundColor: liveBrand,
                            color: activePreset.vars.brandFg,
                            borderRadius: liveBtnRadius,
                          }}
                        >
                          + سبد
                        </span>
                      )}
                    </div>
                    {showQuickAdd && (cardBtnPos === "full-bottom" || cardBtnPos === "centered") && (
                      <div className={cardBtnPos === "centered" ? "flex justify-center pt-1" : "pt-1"}>
                        <span
                          className={`text-[9px] font-bold py-1 px-2.5 text-center ${
                            cardBtnPos === "full-bottom" ? "block w-full" : "inline-block"
                          }`}
                          style={{
                            backgroundColor: liveBrand,
                            color: activePreset.vars.brandFg,
                            borderRadius: liveBtnRadius,
                          }}
                        >
                          افزودن به سبد
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* مینی فوتر زنده */}
          <div
            className="px-4 py-2 text-[10px] flex items-center justify-between"
            style={{ backgroundColor: liveFooterBg, color: liveFooterInk }}
          >
            <span className="truncate">
              {footerCopyright || `تمامی حقوق برای «${storeName}» محفوظ است.`}
            </span>
            <span className="opacity-70">{storeName}</span>
          </div>
        </div>
      </div>

      {/* تب‌های استودیو */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-1.5 bg-white p-2 rounded-2xl border border-slate-200">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`py-2.5 px-3 rounded-xl text-xs font-black transition ${
              tab === t.id
                ? "bg-slate-900 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* =================================================================
          تب ۱: پوسته، چیدمان، ترتیب بخش‌ها و خروجی/ورودی قالب
         ================================================================= */}
      {tab === "skins" && (
        <div className="space-y-6">
          {/* ۱۲ پوسته */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
            <div>
              <h2 className="font-black text-slate-900 text-base">انتخاب پوسته آماده (۱۲ قالب تخصصی)</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                هر پوسته را انتخاب کنید و در تب‌های دیگر فونت، رنگ، ابعاد و جایگاه عناصر را کاملاً اختصاصی کنید
              </p>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {Object.values(THEME_PRESETS).map((t) => {
                const active = preset === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setPreset(t.id)}
                    className={`text-right rounded-2xl border-2 p-3.5 transition ${
                      active ? "border-indigo-600 ring-2 ring-indigo-100" : "border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    <div
                      className="h-14 rounded-xl mb-2.5 p-2 flex flex-col justify-between border"
                      style={{ backgroundColor: t.vars.bg, borderColor: t.vars.border }}
                    >
                      <div className="flex items-center justify-between">
                        <span className="h-2 w-10 rounded-full" style={{ backgroundColor: t.vars.ink }} />
                        <span
                          className="h-4 px-2 rounded text-[9px] font-bold flex items-center"
                          style={{ backgroundColor: t.vars.brand, color: t.vars.brandFg }}
                        >
                          خرید
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-1">
                        <div className="h-4 rounded border" style={{ backgroundColor: t.vars.surface, borderColor: t.vars.border }} />
                        <div className="h-4 rounded border" style={{ backgroundColor: t.vars.surface, borderColor: t.vars.border }} />
                        <div className="h-4 rounded border" style={{ backgroundColor: t.vars.surfaceAlt, borderColor: t.vars.border }} />
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="font-black text-xs text-slate-900 truncate">{t.name}</span>
                      {active ? (
                        <span className="w-5 h-5 rounded-full bg-indigo-600 text-white flex items-center justify-center shrink-0">
                          <CheckIcon className="w-3 h-3" />
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 shrink-0">
                          {t.tag}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1 line-clamp-1">{t.subtitle}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* ۶ چیدمان */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
            <h2 className="font-black text-slate-900 text-base">نوع فروشگاه و چیدمان صفحه اصلی (۶ سبک)</h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {LAYOUT_MODES.map((m) => {
                const active = layoutMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setLayoutMode(m.id);
                      if (m.id === "fashion") setCardAspect("portrait");
                      if (m.id === "jewelry") {
                        setRadiusStyle("sharp");
                        setHeaderStyle("centered");
                        setGridColumns("3");
                      }
                      if (m.id === "catalog") {
                        setGridColumns("5");
                        setGridGap("compact");
                      }
                    }}
                    className={`text-right rounded-2xl border-2 p-4 transition ${
                      active ? "border-indigo-600 bg-indigo-50/40" : "border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-black text-sm text-slate-900">{m.name}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                          active ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {active ? "فعال" : m.tag}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1.5 leading-6">{m.desc}</p>
                  </button>
                );
              })}
            </div>

            {layoutMode === "single" && (
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 space-y-2">
                <label className="block text-xs font-black text-amber-900">محصول شاخص فروشگاه تک‌محصولی:</label>
                <select
                  value={featuredProductId}
                  onChange={(e) => setFeaturedProductId(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-amber-300 bg-white text-sm font-bold"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {layoutMode === "brand" && (
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2">
                <label className="block text-xs font-black text-slate-800">متن معرفی داستان برند:</label>
                <textarea
                  rows={2}
                  value={brandStory}
                  onChange={(e) => setBrandStory(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm"
                />
              </div>
            )}
          </div>

          {/* ترتیب بخش‌های صفحه اصلی + نمایش/مخفی + عرض صفحه + بکاپ JSON */}
          <div className="grid md:grid-cols-2 gap-5">
            <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-black text-slate-900 text-base">ترتیب چیدمان بخش‌های صفحه اصلی</h2>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    جایگاه هر بخش در صفحه اول را با دکمه‌های بالا/پایین جابه‌جا کنید
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSectionOrder(DEFAULT_SECTION_ORDER)}
                  className="text-[11px] font-bold text-indigo-600 hover:underline"
                >
                  ترتیب پیش‌فرض
                </button>
              </div>
              <div className="space-y-2">
                {sectionOrder.map((sec, idx) => (
                  <div
                    key={sec}
                    className="flex items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="w-6 h-6 rounded-lg bg-slate-900 text-white text-[11px] font-black flex items-center justify-center">
                        {idx + 1}
                      </span>
                      <span className="text-xs font-bold text-slate-800">
                        {HOME_SECTION_LABELS[sec]}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveSection(idx, -1)}
                        className="w-7 h-7 rounded-lg border border-slate-200 bg-white hover:bg-slate-900 hover:text-white disabled:opacity-30 text-xs font-bold transition"
                        title="انتقال به بالا"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        disabled={idx === sectionOrder.length - 1}
                        onClick={() => moveSection(idx, 1)}
                        className="w-7 h-7 rounded-lg border border-slate-200 bg-white hover:bg-slate-900 hover:text-white disabled:opacity-30 text-xs font-bold transition"
                        title="انتقال به پایین"
                      >
                        ↓
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-5">
              <h2 className="font-black text-slate-900 text-base">نمایش بخش‌ها و شبکه محصولات</h2>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-2">تعداد ستون دسکتاپ</label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(["3", "4", "5"] as GridColumnsMode[]).map((col) => (
                      <button
                        key={col}
                        type="button"
                        onClick={() => setGridColumns(col)}
                        className={`py-2 rounded-xl border text-xs font-bold transition ${
                          gridColumns === col
                            ? "bg-slate-900 text-white border-slate-900"
                            : "border-slate-200 text-slate-600"
                        }`}
                      >
                        {col} ستون
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-2">فاصله کارت‌ها</label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      { id: "compact" as const, label: "فشرده" },
                      { id: "normal" as const, label: "متعادل" },
                      { id: "airy" as const, label: "باز" },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setGridGap(opt.id)}
                        className={`py-2 rounded-xl border text-xs font-bold transition ${
                          gridGap === opt.id
                            ? "bg-slate-900 text-white border-slate-900"
                            : "border-slate-200 text-slate-600"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                {[
                  { label: "نوار اطلاع‌رسانی بالای هدر", checked: showAnnouncement, set: setShowAnnouncement },
                  { label: "نمایش نام برند روی کارت محصول", checked: showCardBrand, set: setShowCardBrand },
                  { label: "نمایش دکمه خرید سریع روی کارت", checked: showQuickAdd, set: setShowQuickAdd },
                  { label: "نوار اعتماد و مزایای خرید", checked: showPerks, set: setShowPerks },
                  { label: "بخش دسته‌بندی محصولات", checked: showCategories, set: setShowCategories },
                  { label: "بخش محصولات ویژه / منتخب", checked: showFeatured, set: setShowFeatured },
                  { label: "بخش تازه‌ترین محصولات", checked: showLatest, set: setShowLatest },
                  { label: "بنر تبلیغاتی پایین صفحه", checked: showBottomBanner, set: setShowBottomBanner },
                ].map((sw) => (
                  <label
                    key={sw.label}
                    className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 cursor-pointer text-xs font-bold text-slate-700"
                  >
                    <span>{sw.label}</span>
                    <input
                      type="checkbox"
                      checked={sw.checked}
                      onChange={(e) => sw.set(e.target.checked)}
                      className="w-4 h-4 rounded accent-indigo-600"
                    />
                  </label>
                ))}
              </div>
            </div>
          </div>

          {/* بکاپ و انتقال قالب برای تحویل به مشتریان */}
          <div className="bg-slate-900 text-white rounded-3xl p-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="font-black text-sm">پشتیبان‌گیری و انتقال طراحی قالب (آماده فروش به مشتری)</h3>
              <p className="text-xs text-slate-300 mt-1">
                از کل تنظیمات رنگ، فونت، ابعاد، چیدمان و دکمه‌ها خروجی JSON بگیرید یا قالب آماده مشتری دیگر را با یک کلیک بارگذاری کنید
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExportJson}
                className="bg-white text-slate-900 hover:bg-slate-100 text-xs font-black px-4 py-2.5 rounded-xl transition"
              >
                ⬇ دانلود خروجی قالب (JSON)
              </button>
              <label className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black px-4 py-2.5 rounded-xl cursor-pointer transition">
                ⬆ بارگذاری فایل قالب (Import)
                <input
                  type="file"
                  accept="application/json,.json"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleImportJson(f);
                    e.target.value = "";
                  }}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================
          تب ۲: فونت و تایپوگرافی کامل
         ================================================================= */}
      {tab === "typography" && (
        <div className="space-y-6">
          {/* انتخاب فونت متن اصلی */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
            <div>
              <h2 className="font-black text-slate-900 text-base">انتخاب فونت اصلی سایت (۸ فونت فارسی آماده + فونت اختصاصی)</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                تمام فونت‌ها داخلی هستند (بدون وابستگی به اینترنت خارجی و سریع در ایران). هر فونت را با نمونه واقعی آن انتخاب کنید:
              </p>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {(Object.values(FONT_OPTIONS) as (typeof FONT_OPTIONS)[FontFamilyId][]).map((f) => {
                const active = fontBody === f.id;
                const disabledCustom = f.id === "custom" && !customFontUrl;
                return (
                  <button
                    key={f.id}
                    type="button"
                    disabled={disabledCustom}
                    onClick={() => setFontBody(f.id)}
                    className={`text-right rounded-2xl border-2 p-4 transition ${
                      active
                        ? "border-indigo-600 bg-indigo-50/40 ring-2 ring-indigo-100"
                        : disabledCustom
                        ? "border-dashed border-slate-200 opacity-60 cursor-not-allowed"
                        : "border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="font-black text-xs text-slate-900">
                        {f.id === "custom" && customFontName ? `فونت شما: ${customFontName}` : f.name}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                          active ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {active ? "فعال" : f.tag}
                      </span>
                    </div>
                    <div
                      className="text-base font-bold text-slate-800 py-2 px-3 rounded-xl bg-white border border-slate-100 mb-2 truncate"
                      style={{ fontFamily: f.stack }}
                    >
                      {f.sample}
                    </div>
                    <p className="text-[11px] text-slate-500 leading-5">{f.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* آپلود فونت اختصاصی (ایران‌سنس، یکان‌بخ، دانا، پیدا و...) */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-black text-slate-900 text-base">
                  آپلود فونت دلخواه مشتری (ایران‌سنس، یکان‌بخ، دانا، پیدا، شبنم و...)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  اگر مشتری فونت لایسنس‌دار اختصاصی دارد، فایل WOFF2، WOFF، TTF یا OTF آن را اینجا آپلود کنید تا فوری روی کل سایت اعمال شود
                </p>
              </div>
              {customFontUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setCustomFontUrl("");
                    setCustomFontName("");
                    if (fontBody === "custom") setFontBody("vazirmatn");
                    if (fontHeading === "custom") setFontHeading("same");
                  }}
                  className="text-xs font-bold text-rose-600 hover:underline"
                >
                  حذف فونت آپلودی
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 p-4 rounded-2xl bg-slate-50 border border-slate-200">
              <label className="inline-flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold px-4 py-2.5 rounded-xl cursor-pointer transition">
                <UploadIcon className="w-4 h-4" />
                {uploadingSlot === "font" ? "در حال آپلود فونت..." : "آپلود فایل فونت (.woff2 / .ttf)"}
                <input
                  type="file"
                  accept=".woff2,.woff,.ttf,.otf"
                  disabled={Boolean(uploadingSlot)}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) uploadFont(f);
                    e.target.value = "";
                  }}
                  className="hidden"
                />
              </label>

              {customFontUrl ? (
                <div className="flex-1 min-w-[200px]">
                  <div className="text-xs font-black text-emerald-700">
                    ✓ فونت «{customFontName || "اختصاصی"}» آماده است
                  </div>
                  <div
                    className="text-sm text-slate-700 mt-1"
                    style={{ fontFamily: '"CustomStoreFont", "Vazirmatn", sans-serif' }}
                  >
                    پیش‌نمایش زنده فونت آپلودی شما — فروشگاه اینترنتی {storeName} ۱۲۳۴۵
                  </div>
                </div>
              ) : (
                <span className="text-xs text-slate-500">
                  پیشنهاد: فرمت <code className="font-mono bg-white px-1.5 py-0.5 rounded">woff2</code> کم‌حجم‌ترین و سریع‌ترین فرمت وب است.
                </span>
              )}
            </div>
          </div>

          {/* فونت تیترها + اندازه‌ها + ضخامت و فاصله خطوط */}
          <div className="grid md:grid-cols-2 gap-5">
            <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-5">
              <h2 className="font-black text-slate-900 text-base">فونت تیترها، ضخامت و فاصله خطوط</h2>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-2">
                  فونت اختصاصی تیترها (H1, H2, H3)
                </label>
                <select
                  value={fontHeading}
                  onChange={(e) => setFontHeading(e.target.value as HeadingFontId)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm font-bold"
                >
                  <option value="same">همسان با فونت متن اصلی</option>
                  {Object.values(FONT_OPTIONS).map((f) => (
                    <option key={f.id} value={f.id} disabled={f.id === "custom" && !customFontUrl}>
                      {f.id === "custom" && customFontName ? `فونت آپلودی: ${customFontName}` : f.name}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-400 mt-1">
                  نکته حرفه‌ای: ترکیب «تیتر لاله‌زار یا نوتو نسخ» با «متن وزیرمتن» جلوه بسیار جذابی می‌سازد!
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-2">ضخامت تیترها (Font Weight)</label>
                <div className="grid grid-cols-4 gap-2">
                  {[
                    { id: "600" as const, label: "نیمه‌ضخیم" },
                    { id: "700" as const, label: "ضخیم" },
                    { id: "800" as const, label: "خیلی ضخیم" },
                    { id: "900" as const, label: "بولد کامل" },
                  ].map((w) => (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => setHeadingWeight(w.id)}
                      className={`py-2.5 rounded-xl border text-xs font-bold transition ${
                        headingWeight === w.id
                          ? "bg-slate-900 text-white border-slate-900"
                          : "border-slate-200 text-slate-600"
                      }`}
                    >
                      {w.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-2">فاصله بین خطوط متن (Line Height)</label>
                <div className="grid grid-cols-3 gap-2">
                  {(Object.keys(LINE_HEIGHT_MAP) as LineHeightMode[]).map((lh) => (
                    <button
                      key={lh}
                      type="button"
                      onClick={() => setLineHeightMode(lh)}
                      className={`py-2.5 rounded-xl border text-xs font-bold transition ${
                        lineHeightMode === lh
                          ? "bg-slate-900 text-white border-slate-900"
                          : "border-slate-200 text-slate-600"
                      }`}
                    >
                      {LINE_HEIGHT_MAP[lh].label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-5">
              <h2 className="font-black text-slate-900 text-base">اندازه فونت‌ها (تنظیم دقیق پیکسلی)</h2>

              <div>
                <div className="flex items-center justify-between text-xs font-bold text-slate-600 mb-1.5">
                  <span>مقیاس کلی فونت کل سایت</span>
                  <span className="font-mono text-indigo-600">{fontScale}%</span>
                </div>
                <input
                  type="range"
                  min={85}
                  max={120}
                  step={1}
                  value={fontScale}
                  onChange={(e) => setFontScale(Number(e.target.value))}
                  className="w-full accent-indigo-600"
                />
                <div className="flex justify-between text-[10px] text-slate-400">
                  <span>ریز (۸۵٪)</span>
                  <span>استاندارد (۱۰۰٪)</span>
                  <span>درشت (۱۲۰٪)</span>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs font-bold text-slate-600 mb-1.5">
                  <span>اندازه تیتر اصلی بنر هیرو (H1)</span>
                  <span className="font-mono text-indigo-600">{heroTitleSize}px</span>
                </div>
                <input
                  type="range"
                  min={24}
                  max={64}
                  step={1}
                  value={heroTitleSize}
                  onChange={(e) => setHeroTitleSize(Number(e.target.value))}
                  className="w-full accent-indigo-600"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs font-bold text-slate-600 mb-1.5">
                  <span>اندازه تیتر بخش‌ها (دسته‌بندی، محصولات و...)</span>
                  <span className="font-mono text-indigo-600">{sectionTitleSize}px</span>
                </div>
                <input
                  type="range"
                  min={18}
                  max={38}
                  step={1}
                  value={sectionTitleSize}
                  onChange={(e) => setSectionTitleSize(Number(e.target.value))}
                  className="w-full accent-indigo-600"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================
          تب ۳: اندازه هدر، ابعاد و زوم تصاویر، اندازه و مکان دکمه‌ها
         ================================================================= */}
      {tab === "dimensions" && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-indigo-50 border border-indigo-200 rounded-2xl p-4">
            <p className="text-xs font-bold text-indigo-900">
              💡 می‌توانید تمام این اسلایدرها را به‌صورت کاملاً زنده روی صفحه اصلی سایت هم با دکمه «ویرایشگر زنده» در گوشه صفحه تغییر دهید!
            </p>
            <button
              type="button"
              onClick={resetDimensionsAndButtons}
              className="text-xs font-bold text-rose-600 bg-white border border-rose-200 hover:bg-rose-50 px-3 py-1.5 rounded-xl transition"
            >
              بازنشانی ابعاد و دکمه‌ها به پیش‌فرض
            </button>
          </div>

          {/* بخش الف: کنترل کامل هدر، لوگو و عرض سایت */}
          <div className="grid md:grid-cols-2 gap-5">
            <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-5">
              <h2 className="font-black text-slate-900 text-base">۱. اندازه و چیدمان هدر و لوگو</h2>

              <div>
                <div className="flex items-center justify-between text-xs font-bold text-slate-600 mb-1">
                  <span>ارتفاع نوار هدر بالای سایت</span>
                  <span className="font-mono text-indigo-600">{headerHeight}px</span>
                </div>
                <input
                  type="range"
                  min={54}
                  max={128}
                  value={headerHeight}
                  onChange={(e) => setHeaderHeight(Number(e.target.value))}
                  className="w-full accent-indigo-600"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs font-bold text-slate-600 mb-1">
                  <span>اندازه لوگو در هدر</span>
                  <span className="font-mono text-indigo-600">{logoSize}px</span>
                </div>
                <input
                  type="range"
                  min={26}
                  max={84}
                  value={logoSize}
                  onChange={(e) => setLogoSize(Number(e.target.value))}
                  className="w-full accent-indigo-600"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs font-bold text-slate-600 mb-1">
                  <span>اندازه فونت نام فروشگاه در هدر</span>
                  <span className="font-mono text-indigo-600">{storeNameSize}px</span>
                </div>
                <input
                  type="range"
                  min={13}
                  max={30}
                  value={storeNameSize}
                  onChange={(e) => setStoreNameSize(Number(e.target.value))}
                  className="w-full accent-indigo-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-2">چیدمان هدر</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {[
                      { id: "classic" as const, label: "کلاسیک" },
                      { id: "centered" as const, label: "لوگو وسط" },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setHeaderStyle(opt.id)}
                        className={`py-2 rounded-xl border text-xs font-bold transition ${
                          headerStyle === opt.id
                            ? "bg-slate-900 text-white border-slate-900"
                            : "border-slate-200 text-slate-600"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-2">تراز منوی دسته‌ها</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {[
                      { id: "start" as const, label: "راست‌چین" },
                      { id: "center" as const, label: "وسط‌چین" },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setHeaderNavAlign(opt.id)}
                        className={`py-2 rounded-xl border text-xs font-bold transition ${
                          headerNavAlign === opt.id
                            ? "bg-slate-900 text-white border-slate-900"
                            : "border-slate-200 text-slate-600"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-1.5 pt-1">
                {[
                  { label: "چسبنده بودن هدر هنگام اسکرول (Sticky Header)", checked: headerSticky, set: setHeaderSticky },
                  { label: "نمایش کادر جستجو در هدر", checked: showHeaderSearch, set: setShowHeaderSearch },
                  { label: "نمایش نوار منوی دسته‌بندی زیر هدر", checked: showHeaderNav, set: setShowHeaderNav },
                ].map((sw) => (
                  <label
                    key={sw.label}
                    className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 cursor-pointer text-xs font-bold text-slate-700"
                  >
                    <span>{sw.label}</span>
                    <input
                      type="checkbox"
                      checked={sw.checked}
                      onChange={(e) => sw.set(e.target.checked)}
                      className="w-4 h-4 rounded accent-indigo-600"
                    />
                  </label>
                ))}
              </div>
            </div>

            {/* عرض کانتینر و فاصله بخش‌ها */}
            <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-5">
              <h2 className="font-black text-slate-900 text-base">۲. عرض صفحه، قاب کارت‌ها و نرمی گوشه‌ها</h2>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-2">حداکثر عرض محتوای سایت</label>
                <div className="grid grid-cols-2 gap-2">
                  {(Object.keys(CONTAINER_WIDTH_MAP) as ContainerWidthMode[]).map((cw) => (
                    <button
                      key={cw}
                      type="button"
                      onClick={() => setContainerWidth(cw)}
                      className={`py-2.5 px-2 rounded-xl border text-xs font-bold transition ${
                        containerWidth === cw
                          ? "bg-slate-900 text-white border-slate-900"
                          : "border-slate-200 text-slate-600"
                      }`}
                    >
                      {CONTAINER_WIDTH_MAP[cw].label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-2">فاصله عمودی بین بخش‌های صفحه</label>
                <div className="grid grid-cols-3 gap-2">
                  {(Object.keys(SECTION_SPACING_MAP) as SectionSpacingMode[]).map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => setSectionSpacing(sp)}
                      className={`py-2.5 rounded-xl border text-xs font-bold transition ${
                        sectionSpacing === sp
                          ? "bg-slate-900 text-white border-slate-900"
                          : "border-slate-200 text-slate-600"
                      }`}
                    >
                      {SECTION_SPACING_MAP[sp].label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-2">استایل قاب و سایه کارت‌ها</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: "bordered" as const, label: "خط‌کشی تمیز" },
                    { id: "elevated" as const, label: "سایه‌دار پرمیوم" },
                    { id: "minimal" as const, label: "بدون قاب (بوتیک)" },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setCardStyle(opt.id)}
                      className={`py-2.5 rounded-xl border text-xs font-bold transition ${
                        cardStyle === opt.id
                          ? "bg-slate-900 text-white border-slate-900"
                          : "border-slate-200 text-slate-600"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-2">نرمی گوشه باکس‌ها و کارت‌ها</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: "sharp" as const, label: "تیز و رسمی" },
                    { id: "soft" as const, label: "متعادل مدرن" },
                    { id: "rounded" as const, label: "نرم و گرد" },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setRadiusStyle(opt.id)}
                      className={`py-2.5 rounded-xl border text-xs font-bold transition ${
                        radiusStyle === opt.id
                          ? "bg-slate-900 text-white border-slate-900"
                          : "border-slate-200 text-slate-600"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* بخش ب: اندازه، نسبت، زوم و جایگاه تصاویر */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-5">
            <h2 className="font-black text-slate-900 text-base">۳. بزرگ‌نمایی، ارتفاع، نسبت و جایگاه تصاویر (هیرو، کارت‌ها و بنر)</h2>

            <div className="grid md:grid-cols-3 gap-6">
              {/* تصاویر هیرو */}
              <div className="space-y-4 p-4 rounded-2xl bg-slate-50 border border-slate-200">
                <div className="text-xs font-black text-slate-900">تصویر بنر اصلی (هیرو)</div>

                <div>
                  <div className="flex justify-between text-[11px] font-bold text-slate-600 mb-1">
                    <span>ارتفاع بخش هیرو</span>
                    <span className="font-mono text-indigo-600">{heroHeight}px</span>
                  </div>
                  <input
                    type="range"
                    min={260}
                    max={720}
                    step={10}
                    value={heroHeight}
                    onChange={(e) => setHeroHeight(Number(e.target.value))}
                    className="w-full accent-indigo-600"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[11px] font-bold text-slate-600 mb-1">
                    <span>بزرگ‌نمایی (زوم) عکس هیرو</span>
                    <span className="font-mono text-indigo-600">{heroImageScale}%</span>
                  </div>
                  <input
                    type="range"
                    min={100}
                    max={145}
                    value={heroImageScale}
                    onChange={(e) => setHeroImageScale(Number(e.target.value))}
                    className="w-full accent-indigo-600"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1.5">جایگاه تصویر هیرو</label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      { id: "left" as const, label: "سمت چپ" },
                      { id: "right" as const, label: "سمت راست" },
                      { id: "top" as const, label: "تمام‌عرض بالا" },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setHeroImagePos(opt.id)}
                        className={`py-2 rounded-xl border text-[11px] font-bold transition ${
                          heroImagePos === opt.id
                            ? "bg-slate-900 text-white border-slate-900"
                            : "bg-white border-slate-200 text-slate-600"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1.5">نسبت عرض عکس به متن هیرو</label>
                  <select
                    value={heroSplit}
                    onChange={(e) => setHeroSplit(e.target.value as HeroSplitMode)}
                    className="w-full h-9 px-2.5 rounded-xl border border-slate-200 bg-white text-xs font-bold"
                  >
                    {(Object.keys(HERO_SPLIT_MAP) as HeroSplitMode[]).map((k) => (
                      <option key={k} value={k}>
                        {HERO_SPLIT_MAP[k].label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">نحوه نمایش</label>
                    <select
                      value={heroImageFit}
                      onChange={(e) => setHeroImageFit(e.target.value as ImageFitMode)}
                      className="w-full h-9 px-2 rounded-xl border border-slate-200 bg-white text-xs font-bold"
                    >
                      <option value="cover">پر کردن قاب (Cover)</option>
                      <option value="contain">نمایش کامل (Contain)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">نقطه کانونی</label>
                    <select
                      value={heroImageFocus}
                      onChange={(e) => setHeroImageFocus(e.target.value as ImageFocusMode)}
                      className="w-full h-9 px-2 rounded-xl border border-slate-200 bg-white text-xs font-bold"
                    >
                      <option value="center">وسط</option>
                      <option value="top">بالا</option>
                      <option value="bottom">پایین</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* تصاویر کارت محصولات */}
              <div className="space-y-4 p-4 rounded-2xl bg-slate-50 border border-slate-200">
                <div className="text-xs font-black text-slate-900">تصاویر کارت محصولات</div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1.5">نسبت ابعاد عکس کارت</label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      { id: "square" as const, label: "مربعی ۱:۱" },
                      { id: "portrait" as const, label: "قدی ۳:۴" },
                      { id: "landscape" as const, label: "افقی ۴:۳" },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setCardAspect(opt.id)}
                        className={`py-2 rounded-xl border text-[11px] font-bold transition ${
                          cardAspect === opt.id
                            ? "bg-slate-900 text-white border-slate-900"
                            : "bg-white border-slate-200 text-slate-600"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-[11px] font-bold text-slate-600 mb-1">
                    <span>گردی گوشه تصاویر (دقیق)</span>
                    <span className="font-mono text-indigo-600">{activeImgPx}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={40}
                    value={cardImageRadiusPx !== "" ? Number(cardImageRadiusPx) : parseInt(IMAGE_RADIUS_MAP[imageRadius].px, 10) || 0}
                    onChange={(e) => setCardImageRadiusPx(e.target.value)}
                    className="w-full accent-indigo-600"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[11px] font-bold text-slate-600 mb-1">
                    <span>مقیاس/بزرگ‌نمایی عکس محصول</span>
                    <span className="font-mono text-indigo-600">{cardImageScale}%</span>
                  </div>
                  <input
                    type="range"
                    min={80}
                    max={130}
                    value={cardImageScale}
                    onChange={(e) => setCardImageScale(Number(e.target.value))}
                    className="w-full accent-indigo-600"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1.5">نحوه قرارگیری عکس در کادر</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {[
                      { id: "cover" as const, label: "پر کردن کامل (Cover)" },
                      { id: "contain" as const, label: "بدون برش (Contain)" },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setCardImageFit(opt.id)}
                        className={`py-2 rounded-xl border text-[11px] font-bold transition ${
                          cardImageFit === opt.id
                            ? "bg-slate-900 text-white border-slate-900"
                            : "bg-white border-slate-200 text-slate-600"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* تصویر بنر پایین */}
              <div className="space-y-4 p-4 rounded-2xl bg-slate-50 border border-slate-200">
                <div className="text-xs font-black text-slate-900">تصویر بنر پایین صفحه</div>

                <div>
                  <div className="flex justify-between text-[11px] font-bold text-slate-600 mb-1">
                    <span>ارتفاع بنر پایین صفحه</span>
                    <span className="font-mono text-indigo-600">{bottomBannerHeight}px</span>
                  </div>
                  <input
                    type="range"
                    min={180}
                    max={540}
                    step={10}
                    value={bottomBannerHeight}
                    onChange={(e) => setBottomBannerHeight(Number(e.target.value))}
                    className="w-full accent-indigo-600"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[11px] font-bold text-slate-600 mb-1">
                    <span>بزرگ‌نمایی (زوم) عکس بنر پایین</span>
                    <span className="font-mono text-indigo-600">{bottomBannerImgScale}%</span>
                  </div>
                  <input
                    type="range"
                    min={100}
                    max={145}
                    value={bottomBannerImgScale}
                    onChange={(e) => setBottomBannerImgScale(Number(e.target.value))}
                    className="w-full accent-indigo-600"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1.5">جایگاه عکس بنر پایین</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {[
                      { id: "right" as const, label: "سمت راست" },
                      { id: "left" as const, label: "سمت چپ" },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setBottomBannerImgPos(opt.id)}
                        className={`py-2 rounded-xl border text-[11px] font-bold transition ${
                          bottomBannerImgPos === opt.id
                            ? "bg-slate-900 text-white border-slate-900"
                            : "bg-white border-slate-200 text-slate-600"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1.5">تراز متن و دکمه بنر پایین</label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      { id: "right" as const, label: "راست" },
                      { id: "center" as const, label: "وسط" },
                      { id: "left" as const, label: "چپ" },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setBottomTextAlign(opt.id)}
                        className={`py-2 rounded-xl border text-[11px] font-bold transition ${
                          bottomTextAlign === opt.id
                            ? "bg-slate-900 text-white border-slate-900"
                            : "bg-white border-slate-200 text-slate-600"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* بخش ج: اندازه، استایل و جایگاه دکمه‌ها */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-5">
            <h2 className="font-black text-slate-900 text-base">۴. اندازه، استایل، گوشه و مکان دکمه‌ها</h2>

            <div className="grid md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-2">اندازه دکمه‌های اصلی سایت</label>
                  <div className="grid grid-cols-4 gap-2">
                    {(Object.keys(BTN_SIZE_MAP) as ButtonSizeMode[]).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setBtnSize(sz)}
                        className={`py-2.5 rounded-xl border text-xs font-bold transition ${
                          btnSize === sz
                            ? "bg-slate-900 text-white border-slate-900"
                            : "border-slate-200 text-slate-600"
                        }`}
                      >
                        {BTN_SIZE_MAP[sz].label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-2">استایل ظاهری دکمه‌های اصلی</label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: "solid" as const, label: "توپر (Solid)" },
                      { id: "outline" as const, label: "خط‌دار (Outline)" },
                      { id: "shadow" as const, label: "سایه‌دار پرمیوم" },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setBtnStyle(opt.id)}
                        className={`py-2.5 rounded-xl border text-xs font-bold transition ${
                          btnStyle === opt.id
                            ? "bg-slate-900 text-white border-slate-900"
                            : "border-slate-200 text-slate-600"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs font-bold text-slate-600 mb-1">
                    <span>گردی گوشه دکمه‌ها (از تیز ۰px تا کپسولی)</span>
                    <span className="font-mono text-indigo-600">{liveBtnRadius}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={40}
                    value={btnRadiusPx !== "" ? Math.min(40, Number(btnRadiusPx)) : parseInt(activeRadius.btn, 10) || 10}
                    onChange={(e) => setBtnRadiusPx(e.target.value)}
                    className="w-full accent-indigo-600"
                  />
                  <div className="flex justify-between mt-1">
                    <button
                      type="button"
                      onClick={() => setBtnRadiusPx("0")}
                      className="text-[10px] font-bold text-slate-500 hover:text-slate-900"
                    >
                      کاملاً تیز (0px)
                    </button>
                    <button
                      type="button"
                      onClick={() => setBtnRadiusPx("12")}
                      className="text-[10px] font-bold text-slate-500 hover:text-slate-900"
                    >
                      مدرن (12px)
                    </button>
                    <button
                      type="button"
                      onClick={() => setBtnRadiusPx("999")}
                      className="text-[10px] font-bold text-slate-500 hover:text-slate-900"
                    >
                      قرصی/کپسولی (Pill)
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-2">تراز متن بخش هیرو</label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: "right" as const, label: "راست‌چین" },
                      { id: "center" as const, label: "وسط‌چین" },
                      { id: "left" as const, label: "چپ‌چین" },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setHeroTextAlign(opt.id)}
                        className={`py-2 rounded-xl border text-xs font-bold transition ${
                          heroTextAlign === opt.id
                            ? "bg-slate-900 text-white border-slate-900"
                            : "border-slate-200 text-slate-600"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-2">مکان و تراز دکمه‌های هیرو</label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[
                      { id: "start" as const, label: "راست" },
                      { id: "center" as const, label: "وسط" },
                      { id: "end" as const, label: "چپ" },
                      { id: "stretch" as const, label: "تمام‌عرض" },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setHeroBtnAlign(opt.id)}
                        className={`py-2 rounded-xl border text-xs font-bold transition ${
                          heroBtnAlign === opt.id
                            ? "bg-slate-900 text-white border-slate-900"
                            : "border-slate-200 text-slate-600"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-2">ترتیب دکمه‌های هیرو</label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {[
                        { id: "primary-first" as const, label: "اصلی اول" },
                        { id: "secondary-first" as const, label: "دوم اول" },
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setHeroBtnOrder(opt.id)}
                          className={`py-2 rounded-xl border text-[11px] font-bold transition ${
                            heroBtnOrder === opt.id
                              ? "bg-slate-900 text-white border-slate-900"
                              : "border-slate-200 text-slate-600"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex items-end">
                    <label className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer text-xs font-bold text-slate-700">
                      <span>نمایش دکمه دوم هیرو</span>
                      <input
                        type="checkbox"
                        checked={showHeroSecondary}
                        onChange={(e) => setShowHeroSecondary(e.target.checked)}
                        className="w-4 h-4 rounded accent-indigo-600"
                      />
                    </label>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-2">
                    مکان دکمه «افزودن به سبد» روی کارت محصول
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { id: "inline" as const, label: "آیکون کنار قیمت" },
                      { id: "full-bottom" as const, label: "دکمه تمام‌عرض پایین کارت" },
                      { id: "centered" as const, label: "دکمه وسط‌چین زیر قیمت" },
                      { id: "overlay" as const, label: "شناور روی گوشه عکس" },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setCardBtnPos(opt.id)}
                        className={`py-2.5 px-2 rounded-xl border text-xs font-bold transition ${
                          cardBtnPos === opt.id
                            ? "bg-slate-900 text-white border-slate-900"
                            : "border-slate-200 text-slate-600"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-2">اندازه دکمه کارت محصول</label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {[
                        { id: "sm" as const, label: "کوچک" },
                        { id: "md" as const, label: "متوسط" },
                        { id: "lg" as const, label: "بزرگ" },
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setCardBtnSize(opt.id)}
                          className={`py-2 rounded-xl border text-[11px] font-bold transition ${
                            cardBtnSize === opt.id
                              ? "bg-slate-900 text-white border-slate-900"
                              : "border-slate-200 text-slate-600"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-2">جایگاه برچسب و قلب کارت</label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {[
                        { id: "default" as const, label: "پیش‌فرض" },
                        { id: "swapped" as const, label: "جابه‌جا" },
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setCardBadgePos(opt.id)}
                          className={`py-2 rounded-xl border text-[11px] font-bold transition ${
                            cardBadgePos === opt.id
                              ? "bg-slate-900 text-white border-slate-900"
                              : "border-slate-200 text-slate-600"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================
          تب ۴: رنگ‌بندی آزاد هر بخش سایت
         ================================================================= */}
      {tab === "colors" && (
        <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-black text-slate-900 text-base">کنترل آزاد رنگ تمام بخش‌های سایت</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                رنگ هر قسمت از سایت (پس‌زمینه، هدر، دکمه‌ها، متن‌ها، کارت‌ها، نوار اعلان و فوتر) را جداگانه به هر رنگی دوست دارید تغییر دهید
              </p>
            </div>
            <button
              type="button"
              onClick={resetAllCustomColors}
              className="text-xs font-bold text-rose-600 border border-rose-200 hover:bg-rose-50 px-3.5 py-2 rounded-xl transition"
            >
              بازنشانی همه رنگ‌ها به پیش‌فرض پوسته
            </button>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {colorPickers.map((cp) => {
              const displayHex = isValidHexColor(cp.value) ? cp.value : cp.fallback;
              return (
                <div
                  key={cp.label}
                  className="rounded-2xl border border-slate-200 p-4 flex items-center justify-between gap-3 bg-slate-50/50"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-black text-slate-900">{cp.label}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">{cp.desc}</div>
                    <div className="flex items-center gap-2 mt-2">
                      <span
                        className="text-[11px] font-mono text-slate-600 bg-white border border-slate-200 px-2 py-0.5 rounded-md"
                        dir="ltr"
                      >
                        {displayHex}
                      </span>
                      {cp.value && (
                        <button
                          type="button"
                          onClick={() => cp.onChange("")}
                          className="text-[10px] font-bold text-rose-600 hover:underline"
                        >
                          حذف
                        </button>
                      )}
                    </div>
                  </div>
                  <input
                    type="color"
                    value={displayHex}
                    onChange={(e) => cp.onChange(e.target.value)}
                    className="w-11 h-11 rounded-xl cursor-pointer border-2 border-white shadow-sm shrink-0 bg-transparent"
                  />
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* =================================================================
          تب ۵: عکس‌های هدر، هیرو، بنر پایین و لوگو
         ================================================================= */}
      {tab === "media" && (
        <div className="space-y-5">
          {/* ۱. تصویر پس‌زمینه هدر بالای سایت */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-black text-slate-900 text-base">۱. عکس پس‌زمینه هدر بالای سایت (اختیاری)</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  می‌توانید یک عکس زیبا برای نوار هدر بالای سایت بگذارید و میزان تیرگی روی آن را تنظیم کنید
                </p>
              </div>
              {headerBgImage && (
                <button
                  type="button"
                  onClick={() => setHeaderBgImage("")}
                  className="text-xs font-bold text-rose-600 hover:underline"
                >
                  حذف عکس هدر (برگشت به رنگ ساده)
                </button>
              )}
            </div>

            <div className="grid md:grid-cols-12 gap-5 items-center">
              <div className="md:col-span-5 relative h-28 rounded-2xl border border-slate-200 bg-slate-100 overflow-hidden flex items-center justify-center">
                {headerBgImage ? (
                  <>
                    <Image src={headerBgImage} alt="پس‌زمینه هدر" fill sizes="400px" className="object-cover" />
                    <div
                      className="absolute inset-0"
                      style={{ backgroundColor: `rgba(0,0,0,${headerBgOverlay / 100})` }}
                    />
                    <span className="relative text-white text-sm font-black">{storeName}</span>
                  </>
                ) : (
                  <span className="text-xs text-slate-400">فعلاً هدر بدون عکس پس‌زمینه است</span>
                )}
              </div>

              <div className="md:col-span-7 space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold px-4 py-2.5 rounded-xl cursor-pointer transition">
                    <UploadIcon className="w-4 h-4" />
                    {uploadingSlot === "header" ? "در حال تبدیل به WebP..." : "آپلود عکس برای هدر سایت"}
                    <input
                      type="file"
                      accept="image/*"
                      disabled={Boolean(uploadingSlot)}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) uploadImage(f, "banners", "header", setHeaderBgImage);
                        e.target.value = "";
                      }}
                      className="hidden"
                    />
                  </label>
                  {BUILTIN_MEDIA_GALLERY.map((g) => (
                    <button
                      key={g.url}
                      type="button"
                      onClick={() => setHeaderBgImage(g.url)}
                      className="text-xs font-bold border border-slate-200 hover:border-slate-900 px-3 py-2 rounded-xl transition"
                    >
                      انتخاب: {g.label}
                    </button>
                  ))}
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs font-bold text-slate-600 mb-1">
                    <span>تیرگی فیلتر روی عکس هدر</span>
                    <span className="font-mono">{headerBgOverlay}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={85}
                    value={headerBgOverlay}
                    onChange={(e) => setHeaderBgOverlay(Number(e.target.value))}
                    className="w-full accent-indigo-600"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* ۲. عکس هیرو */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-black text-slate-900 text-base">۲. عکس اصلی هیرو (بنر بزرگ صفحه اول)</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  عکس اصلی صفحه اول — ارتفاع، نسبت و زوم آن از تب «هدر، تصاویر و دکمه‌ها» قابل کنترل است
                </p>
              </div>
              {heroImageUrl && (
                <button
                  type="button"
                  onClick={() => setHeroImageUrl("")}
                  className="text-xs font-bold text-rose-600 hover:underline"
                >
                  بازگشت به تصویر پیش‌فرض
                </button>
              )}
            </div>

            <div className="grid md:grid-cols-12 gap-5 items-center">
              <div className="md:col-span-5 relative aspect-[16/9] rounded-2xl border border-slate-200 bg-slate-100 overflow-hidden">
                <Image
                  src={heroImageUrl || "/uploads/banners/hero-editorial.webp"}
                  alt="عکس هیرو"
                  fill
                  sizes="420px"
                  className="object-cover"
                />
              </div>
              <div className="md:col-span-7 space-y-3">
                <label className="inline-flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold px-4 py-2.5 rounded-xl cursor-pointer transition">
                  <UploadIcon className="w-4 h-4" />
                  {uploadingSlot === "hero" ? "در حال تبدیل به WebP..." : "آپلود عکس جدید برای هیرو"}
                  <input
                    type="file"
                    accept="image/*"
                    disabled={Boolean(uploadingSlot)}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) uploadImage(f, "banners", "hero", setHeroImageUrl);
                      e.target.value = "";
                    }}
                    className="hidden"
                  />
                </label>

                <div>
                  <div className="text-[11px] font-bold text-slate-500 mb-2">یا انتخاب سریع از تصاویر آماده و محصولات:</div>
                  <div className="flex flex-wrap gap-2">
                    {[
                      ...BUILTIN_MEDIA_GALLERY,
                      ...products
                        .slice(0, 4)
                        .filter((p) => p.imageUrl)
                        .map((p) => ({ label: p.name.slice(0, 18), url: p.imageUrl })),
                    ].map((img) => (
                      <button
                        key={img.url}
                        type="button"
                        onClick={() => setHeroImageUrl(img.url)}
                        className={`relative w-16 h-12 rounded-xl overflow-hidden border-2 transition ${
                          heroImageUrl === img.url
                            ? "border-indigo-600 ring-2 ring-indigo-100"
                            : "border-slate-200 hover:border-slate-400"
                        }`}
                        title={img.label}
                      >
                        <Image src={img.url} alt={img.label} fill sizes="64px" className="object-cover" />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ۳. عکس بنر پایین و لوگوی فروشگاه */}
          <div className="grid md:grid-cols-2 gap-5">
            <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-black text-slate-900 text-base">۳. عکس بنر پایین صفحه</h2>
                {bottomBannerImage && (
                  <button
                    type="button"
                    onClick={() => setBottomBannerImage("")}
                    className="text-xs font-bold text-rose-600 hover:underline"
                  >
                    پیش‌فرض
                  </button>
                )}
              </div>
              <div className="relative aspect-[16/9] rounded-2xl border border-slate-200 bg-slate-100 overflow-hidden">
                <Image
                  src={bottomBannerImage || "/uploads/banners/promo-editorial.webp"}
                  alt="بنر پایین"
                  fill
                  sizes="400px"
                  className="object-cover"
                />
              </div>
              <label className="inline-flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold px-4 py-2.5 rounded-xl cursor-pointer transition">
                <UploadIcon className="w-4 h-4" />
                {uploadingSlot === "bottom" ? "در حال آپلود..." : "آپلود عکس بنر پایین"}
                <input
                  type="file"
                  accept="image/*"
                  disabled={Boolean(uploadingSlot)}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) uploadImage(f, "banners", "bottom", setBottomBannerImage);
                    e.target.value = "";
                  }}
                  className="hidden"
                />
              </label>
            </div>

            <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
              <h2 className="font-black text-slate-900 text-base">۴. لوگوی فروشگاه</h2>
              <div className="flex items-center gap-4">
                {logo ? (
                  <div className="relative w-20 h-20 rounded-2xl border border-slate-200 bg-slate-50 overflow-hidden p-1.5">
                    <Image src={logo} alt="لوگو" fill className="object-contain p-1" sizes="80px" />
                  </div>
                ) : (
                  <div className="w-20 h-20 rounded-2xl border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center text-xs text-slate-400">
                    بدون لوگو
                  </div>
                )}
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold px-3.5 py-2 rounded-xl cursor-pointer transition">
                      <UploadIcon className="w-4 h-4" />
                      {uploadingSlot === "logo" ? "در حال آپلود..." : "آپلود لوگو"}
                      <input
                        type="file"
                        accept="image/*"
                        disabled={Boolean(uploadingSlot)}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) uploadImage(f, "branding", "logo", setLogo);
                          e.target.value = "";
                        }}
                        className="hidden"
                      />
                    </label>
                    {logo && (
                      <button
                        type="button"
                        onClick={() => setLogo("")}
                        className="text-xs font-bold text-rose-600 hover:underline"
                      >
                        حذف
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400">
                    به‌صورت خودکار در هدر، فوتر، فاکتور و آیکون تب مرورگر قرار می‌گیرد. اندازه آن در تب «هدر، تصاویر و دکمه‌ها» قابل تنظیم است.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================
          تب ۶: ویرایش متن‌های تمام بخش‌های سایت
         ================================================================= */}
      {tab === "texts" && (
        <div className="space-y-5">
          <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
            <h2 className="font-black text-slate-900 text-base">متن هدر، نام برند و نوار اعلان بالا</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">نام فروشگاه (سراسری در کل سایت و سئو) *</label>
                <input
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  required
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">شعار کوتاه زیر نام فروشگاه</label>
                <input
                  value={storeTagline}
                  onChange={(e) => setStoreTagline(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-600 mb-1.5">متن نوار اطلاع‌رسانی بالای هدر</label>
                <input
                  value={announcementText}
                  onChange={(e) => setAnnouncementText(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
            <h2 className="font-black text-slate-900 text-base">متن بخش اول صفحه اصلی (هیرو و دکمه‌ها)</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">برچسب کوچک بالای تیتر (Eyebrow)</label>
                <input
                  value={heroEyebrow}
                  onChange={(e) => setHeroEyebrow(e.target.value)}
                  placeholder={`مثلاً: کلکسیون جدید ${storeName}`}
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">تیتر بزرگ اصلی صفحه اول</label>
                <input
                  value={heroTitle}
                  onChange={(e) => setHeroTitle(e.target.value)}
                  placeholder="مثلاً: استایل خاص شما، با کیفیت ماندگار"
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm font-bold"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-600 mb-1.5">توضیحات زیر تیتر هیرو</label>
                <textarea
                  rows={2}
                  value={heroSubtitle}
                  onChange={(e) => setHeroSubtitle(e.target.value)}
                  placeholder="توضیح کوتاه و جذاب درباره محصولات و خدمات فروشگاه..."
                  className="w-full rounded-xl border border-slate-200 p-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">متن دکمه اصلی هیرو</label>
                <input
                  value={heroButtonText}
                  onChange={(e) => setHeroButtonText(e.target.value)}
                  placeholder="مشاهده محصولات"
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">لینک دکمه اصلی</label>
                <input
                  value={heroButtonLink}
                  onChange={(e) => setHeroButtonLink(e.target.value)}
                  dir="ltr"
                  placeholder="/products"
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm text-left"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-600 mb-1.5">متن دکمه دوم هیرو (کنار دکمه اصلی)</label>
                <input
                  value={heroSecondaryText}
                  onChange={(e) => setHeroSecondaryText(e.target.value)}
                  placeholder="تخفیف‌های فعال"
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
            <h2 className="font-black text-slate-900 text-base">تیتر بخش‌های صفحه اصلی و نوار مزایا</h2>
            <div className="grid sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">تیتر بخش دسته‌بندی‌ها</label>
                <input
                  value={categoriesTitle}
                  onChange={(e) => setCategoriesTitle(e.target.value)}
                  placeholder="دسته‌بندی‌های فروشگاه"
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">تیتر بخش محصولات ویژه</label>
                <input
                  value={featuredTitle}
                  onChange={(e) => setFeaturedTitle(e.target.value)}
                  placeholder="محصولات ویژه"
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">تیتر بخش جدیدترین محصولات</label>
                <input
                  value={latestTitle}
                  onChange={(e) => setLatestTitle(e.target.value)}
                  placeholder="جدیدترین محصولات"
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
              {[
                { idx: 1, t: perk1Title, st: setPerk1Title, d: perk1Desc, sd: setPerk1Desc },
                { idx: 2, t: perk2Title, st: setPerk2Title, d: perk2Desc, sd: setPerk2Desc },
                { idx: 3, t: perk3Title, st: setPerk3Title, d: perk3Desc, sd: setPerk3Desc },
                { idx: 4, t: perk4Title, st: setPerk4Title, d: perk4Desc, sd: setPerk4Desc },
              ].map((pk) => (
                <div key={pk.idx} className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="text-[11px] font-black text-slate-500">مزیت {pk.idx}</div>
                  <input
                    value={pk.t}
                    onChange={(e) => pk.st(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-bold"
                  />
                  <input
                    value={pk.d}
                    onChange={(e) => pk.sd(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
            <h2 className="font-black text-slate-900 text-base">متن بنر پایین صفحه و کپی‌رایت فوتر</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">تیتر بنر پایین صفحه</label>
                <input
                  value={bottomBannerTitle}
                  onChange={(e) => setBottomBannerTitle(e.target.value)}
                  placeholder="تجربه خرید مطمئن و مستقیم"
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">متن دکمه بنر پایین</label>
                <input
                  value={bottomBannerButton}
                  onChange={(e) => setBottomBannerButton(e.target.value)}
                  placeholder="شروع خرید"
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-600 mb-1.5">توضیحات بنر پایین صفحه</label>
                <textarea
                  rows={2}
                  value={bottomBannerSubtitle}
                  onChange={(e) => setBottomBannerSubtitle(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 p-3 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-600 mb-1.5">متن دلخواه کپی‌رایت پایین فوتر</label>
                <input
                  value={footerCopyright}
                  onChange={(e) => setFooterCopyright(e.target.value)}
                  placeholder={`تمامی حقوق برای «${storeName}» محفوظ است.`}
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={pending || Boolean(uploadingSlot)}
          className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-black px-8 py-3.5 rounded-2xl shadow-sm transition"
        >
          {pending ? "در حال انتشار..." : "ذخیره و انتشار تمام تغییرات"}
        </button>
      </div>
    </form>
  );
}
