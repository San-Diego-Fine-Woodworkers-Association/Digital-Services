import { Check, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import {
  Header,
  Menu as RACMenu,
  MenuItem as RACMenuItem,
  type MenuItemProps as RACMenuItemProps,
  type MenuProps as RACMenuProps,
  MenuSection as RACMenuSection,
  type MenuSectionProps as RACMenuSectionProps,
  MenuTrigger as RACMenuTrigger,
  type MenuTriggerProps as RACMenuTriggerProps,
  Separator,
} from "react-aria-components";
import { twMerge } from "tailwind-merge";
import { Popover } from "../Atoms/Popover.js";
import { composeTailwindRenderProps } from "../utils/composeTailwindRenderProps.js";

export interface MenuTriggerProps extends RACMenuTriggerProps {}

/**
 * `<MenuTrigger><Button/><Menu>…</Menu></MenuTrigger>`: the Button opens
 * the Menu in a popover. Replaces @sdfwa/ui's DropdownMenu +
 * DropdownMenuTrigger.
 */
export function MenuTrigger(props: MenuTriggerProps) {
  return <RACMenuTrigger {...props} />;
}

export interface MenuProps<T> extends RACMenuProps<T> {
  /** Popover placement, e.g. "bottom end" to line up with the trigger's right edge. */
  placement?: "bottom start" | "bottom end" | "top start" | "top end";
}

/**
 * A list of actions or links in a popover. Arrow keys move, Enter picks,
 * typing jumps to an item, Escape closes. Group items with MenuSection
 * and divide with MenuSeparator.
 */
export function Menu<T extends object>({
  placement = "bottom start",
  ...props
}: MenuProps<T>) {
  return (
    <Popover placement={placement} className="min-w-44 p-1">
      <RACMenu
        {...props}
        className={twMerge("max-h-[inherit] overflow-auto outline-none", props.className as string)}
      />
    </Popover>
  );
}

export interface MenuItemProps<T> extends RACMenuItemProps<T> {
  /** Optional leading icon (a Lucide icon element). */
  icon?: ReactNode;
}

const itemBase =
  "flex min-h-11 cursor-default items-center gap-2 rounded-sm px-3 py-2 text-sm outline-none " +
  "data-[focused]:bg-accent data-[focused]:text-accent-foreground " +
  "data-[disabled]:pointer-events-none data-[disabled]:opacity-50 " +
  "[&_svg]:size-4 [&_svg]:shrink-0";

/**
 * One action (`onAction`) or link (`href`; use react-aria-components'
 * RouterProvider for client-side routing). In a menu with
 * `selectionMode`, a check shows on selected items.
 */
export function MenuItem<T extends object>({
  icon,
  children,
  ...props
}: MenuItemProps<T>) {
  const textValue =
    props.textValue ?? (typeof children === "string" ? children : undefined);
  return (
    <RACMenuItem
      {...props}
      textValue={textValue}
      className={composeTailwindRenderProps(props.className, itemBase)}
    >
      {(renderProps) => (
        <>
          {renderProps.selectionMode !== "none" && (
            <span className="flex size-4 items-center justify-center">
              {renderProps.isSelected && <Check aria-hidden="true" />}
            </span>
          )}
          {icon}
          <span className="flex-1">
            {typeof children === "function" ? children(renderProps) : children}
          </span>
          {renderProps.hasSubmenu && <ChevronRight aria-hidden="true" />}
        </>
      )}
    </RACMenuItem>
  );
}

export interface MenuSectionProps<T>
  extends Omit<RACMenuSectionProps<T>, "children"> {
  /** Small label above the section's items. */
  title?: string;
  children: ReactNode;
}

/** A labelled group of MenuItems. */
export function MenuSection<T extends object>({
  title,
  children,
  ...props
}: MenuSectionProps<T>) {
  return (
    <RACMenuSection {...props}>
      {title && (
        <Header className="px-3 pt-2 pb-1 font-medium text-muted-foreground text-xs">
          {title}
        </Header>
      )}
      {children}
    </RACMenuSection>
  );
}

/** A thin line between MenuSections or items. */
export function MenuSeparator() {
  return <Separator className="mx-1 my-1 border-border border-t" />;
}
