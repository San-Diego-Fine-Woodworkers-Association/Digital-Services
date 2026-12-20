import {
  OverlayArrow,
  Tooltip as RACTooltip,
  type TooltipProps as RACTooltipProps,
  TooltipTrigger as RACTooltipTrigger,
  type TooltipTriggerComponentProps,
} from "react-aria-components";
import { composeTailwindRenderProps } from "../utils/composeTailwindRenderProps.js";
import { useThemeAttributes } from "../utils/useThemeAttributes.js";

export interface TooltipTriggerProps extends TooltipTriggerComponentProps {}

/**
 * Wraps a focusable trigger (a Button or Link) and its Tooltip:
 * `<TooltipTrigger><Button/><Tooltip>…</Tooltip></TooltipTrigger>`. Shows on
 * hover after a short delay and immediately on keyboard focus.
 */
export function TooltipTrigger({ delay = 500, ...props }: TooltipTriggerProps) {
  return <RACTooltipTrigger delay={delay} {...props} />;
}

export interface TooltipProps extends Omit<RACTooltipProps, "children"> {
  children: React.ReactNode;
}

const base =
  "max-w-xs rounded-md bg-foreground px-3 py-1.5 text-background text-sm shadow-md " +
  "transition-opacity duration-150 motion-reduce:transition-none " +
  "data-[entering]:opacity-0 data-[exiting]:opacity-0";

/**
 * A short text label for an icon button or a brief hint. Never the only
 * place for information someone needs to act: touch screens can't hover,
 * and a disabled button can't be focused or hovered, so a tooltip on one
 * never shows. Put that reason in visible text instead.
 */
export function Tooltip({ children, offset = 6, ...props }: TooltipProps) {
  const themeAttributes = useThemeAttributes();
  return (
    <RACTooltip
      {...themeAttributes}
      offset={offset}
      {...props}
      className={composeTailwindRenderProps(props.className, base)}
    >
      <OverlayArrow>
        <svg
          width={8}
          height={8}
          viewBox="0 0 8 8"
          className="fill-foreground [[data-placement=bottom]_&]:rotate-180 [[data-placement=left]_&]:-rotate-90 [[data-placement=right]_&]:rotate-90"
          aria-hidden="true"
        >
          <path d="M0 0 L4 4 L8 0" />
        </svg>
      </OverlayArrow>
      {children}
    </RACTooltip>
  );
}
