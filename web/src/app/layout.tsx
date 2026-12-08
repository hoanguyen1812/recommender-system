import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import type { Metadata } from "next";

import { Providers } from "@/app/providers";
import { Toaster } from "@/components/feedback/toast";
import { Brand } from "@/components/layout/brand";
import { CommandMenu } from "@/components/layout/command-menu";
import { MobileNav } from "@/components/layout/mobile-nav";
import { PreviewBadge } from "@/components/layout/preview-badge";
import { SidebarNav } from "@/components/layout/sidebar-nav";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { SITE_COPY } from "@/content/copy";
import { RoleSwitcher } from "@/features/roles/role-switcher";
import { cn } from "@/lib/utils";

import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: SITE_COPY.name,
    template: `%s · ${SITE_COPY.name}`,
  },
  description: SITE_COPY.metaDescription,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning className={cn(GeistSans.variable, GeistMono.variable)}>
      <body className="min-h-dvh bg-background font-sans text-foreground">
        <Providers>
          <div className="flex min-h-dvh">
            <aside className="sticky top-0 hidden h-dvh w-72 shrink-0 flex-col gap-8 border-r bg-sidebar px-4 py-5 md:flex">
              <Brand />
              <SidebarNav />
            </aside>
            <div className="flex min-w-0 flex-1 flex-col">
              <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-background/80 px-4 backdrop-blur md:px-8">
                <MobileNav />
                <div className="min-w-0 flex-1 md:flex-none">
                  <CommandMenu />
                </div>
                <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
                  <RoleSwitcher />
                  <PreviewBadge />
                  <ThemeToggle />
                </div>
              </header>
              <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 md:px-8">{children}</main>
            </div>
          </div>
          <Toaster />
        </Providers>
      </body>
    </html>
  );
}
