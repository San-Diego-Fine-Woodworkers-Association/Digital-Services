import {
  Link as RACLink,
  type LinkProps as RACLinkProps,
} from "react-aria-components";
import { composeTailwindRenderProps } from "../utils/composeTailwindRenderProps.js";

export interface NavLinkProps extends RACLinkProps {
  /**
   * This link points at the page you're on. Sets `aria-current="page"` and
   * the active look. Work it out from the router (e.g. Next's
   * `usePathname()`).
   */
  isActive?: boolean;
}

const base =
  "inline-flex min-h-10 items-center whitespace-nowrap rounded-md px-3 py-2 font-medium text-muted-foreground text-sm outline-none " +
  "transition-colors data-[hovered]:bg-accent data-[hovered]:text-accent-foreground " +
  "data-[focus-visible]:ring-2 data-[focus-visible]:ring-ring " +
  "aria-[current=page]:bg-accent aria-[current=page]:text-accent-foreground";

/**
 * A link in a site or app header nav. Replaces @sdfwa/ui's NavButton.
 * Wrap the app in react-aria-components' RouterProvider for client-side
 * routing.
 */
export function NavLink({ isActive, ...props }: NavLinkProps) {
  return (
    <RACLink
      aria-current={isActive ? "page" : undefined}
      {...props}
      className={composeTailwindRenderProps(props.className, base)}
    />
  );
}
