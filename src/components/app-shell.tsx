"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { ProductStrip } from "@aleph-front/ds/product-strip";
import {
  AccordionSection,
  AppShellSidebar,
  NavItem,
} from "@aleph-front/ds/app-shell-sidebar";
import { useSidebarCollapse } from "@aleph-front/ds/use-sidebar-collapse";
import { PageHeader } from "@aleph-front/ds/page-header";
import { ThemeToggle } from "@/components/theme-toggle";
import { AppMark } from "@/components/app-mark";
import { MobileMenu } from "@/components/mobile-menu";
import { NavIcon } from "@/components/nav-icon";
import { RouteLoading } from "@/components/route-loading";
import { useMobileMenu } from "@/hooks/use-mobile-menu";
import { ACTIVE_APP_ID, APPS } from "@/config/apps";
import { NAV_SECTIONS } from "@/config/nav";
import { routeTitle } from "@/lib/route-title";
import { normalizePath, pathsMatch } from "@/lib/navigation-pending";
import { CURRENT_VERSION } from "@/changelog";
import { getCreditExpenses, getNodeState } from "@/api/client";
import {
  RANGE_SECONDS,
  getStableExpenseRange,
} from "@/hooks/use-credit-expenses";

const PENDING_LOADER_DELAY_MS = 120;
const PENDING_NAV_TIMEOUT_MS = 20_000;

type PendingNav = {
  href: string;
  from: string;
};

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const mainRef = useRef<HTMLElement>(null);
  const queryClient = useQueryClient();
  const creditsPrefetchedRef = useRef(false);
  const { collapsed, toggle } = useSidebarCollapse();
  const {
    open: menuOpen,
    close: closeMenu,
    toggle: toggleMenu,
  } = useMobileMenu();
  const [pendingNav, setPendingNav] = useState<PendingNav | null>(null);
  const [showRouteLoading, setShowRouteLoading] = useState(false);

  // A pending click is active only while we're still on the route it started
  // from; once the router commits any new pathname we drop the loading screen.
  const pendingActive =
    pendingNav != null &&
    normalizePath(pathname) === normalizePath(pendingNav.from) &&
    !pathsMatch(pathname, pendingNav.href);
  const activePath = pendingActive ? pendingNav.href : pathname;
  const loadingHref =
    showRouteLoading && pendingActive ? pendingNav.href : null;

  useEffect(() => {
    mainRef.current?.scrollTo(0, 0);
  }, [pathname]);

  useEffect(() => {
    if (!pendingNav) return;
    if (normalizePath(pathname) !== normalizePath(pendingNav.from)) {
      setPendingNav(null);
      setShowRouteLoading(false);
    }
  }, [pathname, pendingNav]);

  useEffect(() => {
    if (!pendingNav) {
      setShowRouteLoading(false);
      return;
    }
    if (showRouteLoading) return;
    const timer = setTimeout(() => {
      mainRef.current?.scrollTo(0, 0);
      setShowRouteLoading(true);
    }, PENDING_LOADER_DELAY_MS);
    return () => clearTimeout(timer);
  }, [pendingNav, showRouteLoading]);

  useEffect(() => {
    if (!pendingNav) return;
    const timer = setTimeout(() => {
      setPendingNav(null);
      setShowRouteLoading(false);
    }, PENDING_NAV_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [pendingNav]);

  const handleSidebarToggle = useCallback(() => {
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(min-width: 768px)").matches
    ) {
      toggle();
    } else {
      toggleMenu();
    }
  }, [toggle, toggleMenu]);

  const isActive = useCallback(
    (href: string): boolean => pathsMatch(activePath, href),
    [activePath],
  );

  // Acknowledge menu clicks immediately: highlight the target nav item, close
  // the mobile menu, and show the route loading screen shortly after if the
  // router hasn't committed yet. Normal Link navigation still runs untouched.
  const handleNavClick = useCallback(
    (href: string, event: MouseEvent<HTMLAnchorElement>) => {
      if (event.defaultPrevented) return;
      if (
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }
      if (pathsMatch(pathname, href)) return;
      closeMenu();
      setPendingNav({ href, from: pathname });
    },
    [pathname, closeMenu],
  );

  // Warm the credits query cache when the user signals intent to navigate.
  // Once per mount — repeated hovers don't refire.
  const prefetchCredits = useCallback(() => {
    if (creditsPrefetchedRef.current) return;
    creditsPrefetchedRef.current = true;
    const { start, end } = getStableExpenseRange(RANGE_SECONDS["24h"]);
    void queryClient.prefetchQuery({
      queryKey: ["credit-expenses", start, end],
      queryFn: () => getCreditExpenses(start, end),
      staleTime: 5 * 60_000,
    });
    void queryClient.prefetchQuery({
      queryKey: ["node-state"],
      queryFn: () => getNodeState(),
      staleTime: 60_000,
    });
  }, [queryClient]);

  const sidebarCollapsed = collapsed === true;

  const renderNav = (): ReactNode =>
    NAV_SECTIONS.map((section) => (
      <AccordionSection
        key={section.id}
        title={section.title}
        sectionId={section.id}
        {...(section.id === "operations" ? { defaultOpen: false } : {})}
      >
        {section.items.map((item) => {
          const prefetchProps =
            item.href === "/credits"
              ? {
                  onMouseEnter: prefetchCredits,
                  onFocus: prefetchCredits,
                }
              : {};
          return (
            <NavItem
              key={item.href}
              asChild
              icon={<NavIcon name={item.icon} />}
              active={isActive(item.href)}
              {...prefetchProps}
            >
              <Link
                href={item.href}
                onClick={(e) => handleNavClick(item.href, e)}
              >
                {item.label}
              </Link>
            </NavItem>
          );
        })}
      </AccordionSection>
    ));

  return (
    <div className="flex h-screen flex-col overflow-hidden">
      <ProductStrip
        apps={APPS}
        activeId={ACTIVE_APP_ID}
        logoHref="https://aleph.cloud"
        right={<ThemeToggle />}
        className="hidden border-b-0 md:flex"
      />
      <div className="flex flex-1 overflow-hidden">
        <div className="hidden md:flex">
          <AppShellSidebar
            appMark={<AppMark collapsed={sidebarCollapsed} />}
            collapsed={collapsed}
            onToggle={toggle}
            footer={
              <Link
                href="/changelog"
                className="font-mono text-[11px] tabular-nums text-muted-foreground/40 transition-colors hover:text-muted-foreground"
                style={{ transitionDuration: "var(--duration-fast)" }}
              >
                v{CURRENT_VERSION}
              </Link>
            }
          >
            {renderNav()}
          </AppShellSidebar>
        </div>
        <MobileMenu open={menuOpen} onClose={closeMenu} appName="Network">
          {renderNav()}
        </MobileMenu>
        <div className="flex flex-1 flex-col overflow-hidden bg-muted/40 dark:bg-surface">
          <div className="main-glow relative flex flex-1 flex-col overflow-hidden rounded-tl-2xl bg-background">
            <PageHeader
              leading={
                <SidebarToggle
                  onClick={handleSidebarToggle}
                  className="hidden md:inline-flex"
                />
              }
              fallbackTitle={routeTitle(loadingHref ?? pathname)}
              className="bg-transparent [&_.truncate]:text-xs [&_.truncate]:text-muted-foreground"
            />
            <SidebarToggle
              onClick={handleSidebarToggle}
              className="fixed right-3 top-3 z-30 md:hidden"
            />
            <main
              ref={mainRef}
              className="relative flex-1 overflow-x-clip overflow-y-auto p-4 md:p-6"
            >
              {loadingHref ? (
                <RouteLoading href={loadingHref} />
              ) : (
                children
              )}
            </main>
          </div>
        </div>
      </div>
    </div>
  );
}

function SidebarToggle({
  onClick,
  className = "",
}: {
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Toggle sidebar"
      className={`rounded p-1 text-muted-foreground hover:text-foreground hover:bg-foreground/5 transition-colors ${className}`}
      style={{ transitionDuration: "var(--duration-fast)" }}
    >
      <svg
        className="size-5"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth={2}
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M4 6h16M4 12h16M4 18h16"
        />
      </svg>
    </button>
  );
}

