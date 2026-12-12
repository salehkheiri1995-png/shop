import type { MetadataRoute } from "next";
import { getSettings, setting } from "@/lib/settings";
import { resolveThemeConfig } from "@/lib/theme";

export const dynamic = "force-dynamic";

function mimeFromUrl(url: string): string {
  const clean = url.split("?")[0].toLowerCase();
  if (clean.endsWith(".svg")) return "image/svg+xml";
  if (clean.endsWith(".png")) return "image/png";
  if (clean.endsWith(".jpg") || clean.endsWith(".jpeg")) return "image/jpeg";
  if (clean.endsWith(".avif")) return "image/avif";
  return "image/webp";
}

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const s = await getSettings().catch(() => ({}));
  const name = setting(s, "store_name", "فروشگاه آنلاین");
  const description = setting(s, "store_description", `${name} — خرید آنلاین با ارسال سریع و ضمانت اصالت کالا`);
  const theme = resolveThemeConfig(s);
  const logoSrc = setting(s, "store_logo") || "/icon.svg";

  return {
    name,
    short_name: name,
    description,
    start_url: "/",
    display: "standalone",
    background_color: theme.preset.vars.bg,
    theme_color: theme.preset.vars.brand,
    dir: "rtl",
    lang: "fa",
    icons: [
      {
        src: logoSrc,
        sizes: "any",
        type: mimeFromUrl(logoSrc),
      },
    ],
  };
}
