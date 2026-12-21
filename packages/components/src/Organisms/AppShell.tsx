import type { ComponentType, ReactNode } from "react";
import {
  Link as RACLink,
  type LinkProps as RACLinkProps,
} from "react-aria-components";
import { twMerge } from "tailwind-merge";
import { composeTailwindRenderProps } from "../utils/composeTailwindRenderProps.js";

export interface AppShellProps {
  /** The org mark (logo without words). Shown at the left. */
  logo: ReactNode;
  /** The app's name, e.g. "Design in Wood". Beside the logo at every size. */
  title: string;
  /** Where the logo and name link to. Default "/". */
  homeHref?: string;
  /** Header nav links (NavLink). With a `bottomNav`, shown from `lg` up. */
  navigation?: ReactNode;
  /** Always at the right of the header: an AccountMenu, sign in, etc. */
  actions?: ReactNode;
  /**
   * Bottom tab bar for phones and tablets (BottomNav). Shown below `lg`,
   * where the header nav is hidden. Leave it out and the header nav shows
   * at every size (on its own row on phones).
   */
  bottomNav?: ReactNode;
  /** Accessible name for the header nav. Default "Main". */
  navigationLabel?: string;
  className?: string;
  children?: ReactNode;
}

/**
 * The page frame for an app: a full-width sticky header, the page content
 * in `<main>`, and an optional tab bar. Put it inside AppLayout, which
 * sets the theme.
 *
 * Header: three slots. The mark and the app's name at the left, the nav
 * centered on the page, actions (AccountMenu, sign in) at the right. The page itself scrolls (not an inner box),
 * so mobile browsers can collapse their toolbars. Replaces @sdfwa/ui's
 * layouts/app-layout.
 */
export function AppShell({
  logo,
  title,
  homeHref = "/",
  navigation,
  actions,
  bottomNav,
  navigationLabel = "Main",
  className,
  children,
}: AppShellProps) {
  return (
    <div className={twMerge("flex min-h-dvh flex-col", className)}>
      <header className="sticky top-0 z-40 w-full border-border border-b bg-background">
        {/*
          Where the nav shows in the header, three columns: left (mark +
          name) and right (actions) share the leftover width equally, so
          the nav is centered on the page, not just in the gap between
          them. Elsewhere a plain row, so the name gets all the room.
        */}
        <div
          className={twMerge(
            "flex min-h-16 flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5 sm:px-6 md:px-8",
            navigation &&
              (bottomNav
                ? "lg:grid lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]"
                : "sm:grid sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]"),
          )}
        >
          <RACLink
            href={homeHref}
            className="col-start-1 row-start-1 flex min-w-0 items-center gap-2.5 justify-self-start rounded-md outline-none data-[focus-visible]:ring-2 data-[focus-visible]:ring-ring sm:gap-3"
          >
            <span className="flex shrink-0 items-center">{logo}</span>
            <span className="truncate py-0.5 font-serif text-[1.375rem] text-foreground leading-tight sm:text-2xl">
              {title}
            </span>
          </RACLink>
          {navigation && (
            <nav
              aria-label={navigationLabel}
              className={twMerge(
                "items-center justify-center gap-1",
                bottomNav
                  ? "col-start-2 row-start-1 hidden lg:flex"
                  : // No tab bar: on phones the nav gets its own row.
                    "order-last flex w-full flex-wrap sm:order-none sm:col-start-2 sm:row-start-1 sm:w-auto",
              )}
            >
              {navigation}
            </nav>
          )}
          <div className="col-start-3 row-start-1 ml-auto flex shrink-0 items-center gap-2 justify-self-end">
            {actions}
          </div>
        </div>
      </header>
      <main
        className={twMerge(
          "flex flex-1 flex-col",
          // Room for the fixed tab bar (4rem + the iPhone home indicator).
          bottomNav &&
            "pb-[calc(4rem+env(safe-area-inset-bottom))] lg:pb-0",
        )}
      >
        {children}
      </main>
      {bottomNav}
    </div>
  );
}

export interface BottomNavProps {
  /** Accessible name. Default "Main". */
  "aria-label"?: string;
  children: ReactNode;
}

/**
 * The phone and tablet tab bar: fixed to the bottom, hidden from `lg` up. Fill it
 * with 3–5 BottomNavLinks. Pass it to AppShell's `bottomNav`.
 */
export function BottomNav({ "aria-label": label = "Main", children }: BottomNavProps) {
  return (
    <nav
      aria-label={label}
      className="fixed inset-x-0 bottom-0 z-40 border-border border-t bg-background pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <div className="flex h-16">{children}</div>
    </nav>
  );
}

export interface BottomNavLinkProps extends Omit<RACLinkProps, "children"> {
  icon: ComponentType<{ className?: string; strokeWidth?: number; "aria-hidden"?: boolean | "true" }>;
  /** Short label under the icon; one word or two. */
  children: string;
  /** This tab is the page you're on. Sets `aria-current="page"`. */
  isActive?: boolean;
}

export function BottomNavLink({ icon: Icon, children, isActive, ...props }: BottomNavLinkProps) {
  return (
    <RACLink
      aria-current={isActive ? "page" : undefined}
      {...props}
      className={composeTailwindRenderProps(
        props.className,
        "flex flex-1 flex-col items-center justify-center gap-1 px-1 text-muted-foreground outline-none transition-colors " +
          "data-[hovered]:text-foreground data-[focus-visible]:ring-2 data-[focus-visible]:ring-ring data-[focus-visible]:ring-inset " +
          "aria-[current=page]:text-primary",
      )}
    >
      <Icon aria-hidden="true" className="size-5" strokeWidth={isActive ? 2 : 1.5} />
      <span className="font-medium text-xs">{children}</span>
    </RACLink>
  );
}
