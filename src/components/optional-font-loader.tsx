import type { FontFamilyId, HeadingFontId } from "@/lib/theme";

export default async function OptionalFontLoader({
  bodyFont,
  headingFont,
  loadAll = false,
}: {
  bodyFont?: FontFamilyId;
  headingFont?: HeadingFontId;
  loadAll?: boolean;
}) {
  const needed = new Set<string>();
  if (loadAll) {
    ["ibm_plex", "rubik", "readex", "noto_naskh", "amiri", "baloo", "lalezar"].forEach((f) => needed.add(f));
  } else {
    if (bodyFont && bodyFont !== "vazirmatn" && bodyFont !== "custom") needed.add(bodyFont);
    if (headingFont && headingFont !== "same" && headingFont !== "vazirmatn" && headingFont !== "custom") {
      needed.add(headingFont);
    }
  }

  if (needed.size === 0) return null;

  const nodes: React.ReactNode[] = [];
  if (needed.has("ibm_plex")) {
    const Mod = (await import("@/components/fonts/font-ibm-plex")).default;
    nodes.push(<Mod key="ibm_plex" />);
  }
  if (needed.has("rubik")) {
    const Mod = (await import("@/components/fonts/font-rubik")).default;
    nodes.push(<Mod key="rubik" />);
  }
  if (needed.has("readex")) {
    const Mod = (await import("@/components/fonts/font-readex")).default;
    nodes.push(<Mod key="readex" />);
  }
  if (needed.has("noto_naskh")) {
    const Mod = (await import("@/components/fonts/font-noto-naskh")).default;
    nodes.push(<Mod key="noto_naskh" />);
  }
  if (needed.has("amiri")) {
    const Mod = (await import("@/components/fonts/font-amiri")).default;
    nodes.push(<Mod key="amiri" />);
  }
  if (needed.has("baloo")) {
    const Mod = (await import("@/components/fonts/font-baloo")).default;
    nodes.push(<Mod key="baloo" />);
  }
  if (needed.has("lalezar")) {
    const Mod = (await import("@/components/fonts/font-lalezar")).default;
    nodes.push(<Mod key="lalezar" />);
  }

  return <>{nodes}</>;
}
