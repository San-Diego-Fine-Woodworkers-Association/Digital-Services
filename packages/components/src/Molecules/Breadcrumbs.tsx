import { ChevronRight } from "lucide-react";
import {
  Breadcrumb as RACBreadcrumb,
  type BreadcrumbProps as RACBreadcrumbProps,
  Breadcrumbs as RACBreadcrumbs,
  type BreadcrumbsProps as RACBreadcrumbsProps,
  Link as RACLink,
  type LinkProps as RACLinkProps,
} from "react-aria-components";
import { twMerge } from "tailwind-merge";
import { composeTailwindRenderProps } from "../utils/composeTailwindRenderProps.js";

export interface BreadcrumbsProps<T> extends RACBreadcrumbsProps<T> {}

/**
 * A trail of links to the pages above this one:
 * `<Breadcrumbs><Breadcrumb href="/admin">Dashboard</Breadcrumb>
 * <Breadcrumb>Roles</Breadcrumb></Breadcrumbs>`. The last crumb (no
 * `href`) is the current page. Wraps in a <nav> labelled "Breadcrumbs".
 * Replaces @sdfwa/ui's Breadcrumb/List/Item/Link/Page/Separator.
 */
export function Breadcrumbs<T extends object>(props: BreadcrumbsProps<T>) {
  return (
    <nav aria-label="Breadcrumbs">
      <RACBreadcrumbs
        {...props}
        className={twMerge(
          "flex flex-wrap items-center gap-1.5 text-muted-foreground text-sm",
          props.className,
        )}
      />
    </nav>
  );
}

export interface BreadcrumbProps extends Omit<RACBreadcrumbProps, "children"> {
  /** Where this crumb links. Leave off for the current (last) page. */
  href?: RACLinkProps["href"];
  children: React.ReactNode;
}

export function Breadcrumb({ href, children, ...props }: BreadcrumbProps) {
  return (
    <RACBreadcrumb
      {...props}
      className={composeTailwindRenderProps(
        props.className,
        "flex items-center gap-1.5",
      )}
    >
      {({ isCurrent }) => (
        <>
          <RACLink
            href={isCurrent ? undefined : href}
            className="rounded-sm outline-none data-[current]:font-medium data-[current]:text-foreground data-[hovered]:text-foreground data-[hovered]:underline data-[hovered]:underline-offset-4 data-[current]:no-underline data-[focus-visible]:ring-2 data-[focus-visible]:ring-ring"
          >
            {children}
          </RACLink>
          {!isCurrent && (
            <ChevronRight aria-hidden="true" className="size-3.5" />
          )}
        </>
      )}
    </RACBreadcrumb>
  );
}
