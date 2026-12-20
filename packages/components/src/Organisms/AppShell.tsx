import type { ComponentType, ReactNode } from "react";
import {
  Link as RACLink,
  type LinkProps as RACLinkProps,
} from "react-aria-components";
import { twMerge } from "tailwind-merge";
import { composeTailwindRenderProps } from "../utils/composeTailwindRenderProps.js";

export interface AppShellProps {
  /** Left of the header. Usually a link home wrapping the org logo. */
  logo: ReactNode;
  /** Header nav links (NavLink). With a `bottomNav`, shown from the `lg` breakpoint up. */
  navigation?: ReactNode;
  /** Right of the header: sign in, account menu, etc. */
  actions?: ReactNode;
  /**
   * Bottom tab bar for phones and tablets (BottomNav). Shown below `lg`,
   * where the header nav is hidden. Leave it out and the header nav shows on phones
   * too, wrapping if it must.
   */
  bottomNav?: ReactNode;
  /** Accessible name for the header nav. Default "Main". */
  navigationLabel?: string;
  className?: string;
  children?: ReactNode;
}

/**
 * The page frame for an app: a sticky header (logo, nav, actions), the
 * page content in `<main>`, and an optional phone tab bar. Put it inside
 * AppLayout, which sets the theme. The page itself scrolls (not an inner
 * box), so mobile browsers can collapse their toolbars and pull-to-refresh
 * works. Replaces @sdfwa/ui's layouts/app-layout.
 */
export function AppShell({
  logo,
  navigation,
  actions,
  bottomNav,
  navigationLabel = "Main",
  className,
  children,
}: AppShellProps) {
  return (
    <div className={twMerge("flex min-h-dvh flex-col", className)}>
      <header className="sticky top-0 z-40 border-border border-b bg-background">
        <div className="flex h-16 items-center gap-4 px-4 sm:px-6 md:px-8">
          <div className="flex min-w-0 items-center">{logo}</div>
          {navigation && (
            <nav
              aria-label={navigationLabel}
              className={twMerge(
                "flex flex-1 items-center justify-center gap-1",
                bottomNav && "hidden lg:flex",
              )}
            >
              {navigation}
            </nav>
          )}
          {!navigation && <div className="flex-1" />}
          {actions && (
            <div className="flex shrink-0 items-center gap-2">{actions}</div>
          )}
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
