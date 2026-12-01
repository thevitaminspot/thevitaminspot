"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AdminMobileBar,
  AdminSidebar,
  currentAdminPage,
  useAdminMobileNav,
} from "@/components/admin/sidebar";

export function AdminShell({
  children,
  email,
}: {
  children?: React.ReactNode;
  email?: string;
}) {
  const pathname = usePathname();
  const mobile = useAdminMobileNav();
  const page = currentAdminPage(pathname);
  const onHelp = pathname === "/admin/help";

  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,#f8f5ef_0%,#f4efe4_100%)] md:flex">
      <AdminSidebar
        email={email}
        mobileOpen={mobile.open}
        onMobileClose={mobile.closeMenu}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <AdminMobileBar
          onOpen={mobile.openMenu}
          groupLabel={page?.group}
          pageLabel={page?.label}
        />

        <div className="hidden items-center justify-between gap-4 border-b border-deep/8 bg-ivory/80 px-10 py-3.5 backdrop-blur-md md:flex">
          {page ? (
            <p className="text-[10px] tracking-[0.18em] text-deep/65 uppercase">
              {page.group}
              <span className="mx-2 text-deep/35">/</span>
              <span className="font-medium text-deep">{page.label}</span>
            </p>
          ) : (
            <span />
          )}
          {!onHelp ? (
            <Link
              href="/admin/help"
              className="inline-flex items-center rounded-full border border-deep/14 bg-ivory px-3.5 py-1.5 text-[11px] font-medium tracking-[0.14em] text-deep/75 uppercase shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-deep/35 hover:bg-white hover:text-deep active:scale-[0.97]"
            >
              Help
            </Link>
          ) : null}
        </div>

        <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-8 md:px-8 md:py-10">
          {children}
        </main>
      </div>
    </div>
  );
}
