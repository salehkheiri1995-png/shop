"use client";

import { usePathname } from "next/navigation";

export default function LayoutChrome({
  header,
  footer,
  mobileNav,
  customizer,
  children,
}: {
  header: React.ReactNode;
  footer: React.ReactNode;
  mobileNav?: React.ReactNode;
  customizer?: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const isSellerPanel = pathname === "/seller" || (pathname.startsWith("/seller/") && !pathname.startsWith("/seller/register"));
  const isStandaloneShell = pathname.startsWith("/admin") || pathname.startsWith("/invoice") || isSellerPanel;

  if (isStandaloneShell) {
    return <div className="min-h-screen flex flex-col">{children}</div>;
  }

  return (
    <div data-storefront-shell="true" className="min-h-screen flex flex-col">
      {header}
      <main className="flex-1">{children}</main>
      {footer}
      {mobileNav}
      {customizer}
    </div>
  );
}
