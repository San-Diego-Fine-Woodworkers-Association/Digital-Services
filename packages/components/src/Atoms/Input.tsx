import {
  Input as RACInput,
  type InputProps as RACInputProps,
} from "react-aria-components";
import { composeTailwindRenderProps } from "../utils/composeTailwindRenderProps.js";
import { type FieldSize, useFieldSize } from "../utils/fieldSize.js";

/**
 * Omits the native `size` attribute (a width in characters), which nothing
 * here uses; set the width with `className` instead.
 */
export interface InputProps extends Omit<RACInputProps, "size"> {
  /**
   * `default` (about 38 px tall; 14 px text with a mouse or trackpad,
   * 16 px on touch screens so iOS doesn't zoom on focus) or `large` (at
   * least 48 px tall, `text-lg`). Unset, it follows the nearest
   * FieldSizeProvider or sized field (e.g. `<TextField size="large">`).
   */
  size?: FieldSize;
}

const base =
  "rounded-md border border-input bg-background px-3 py-2 outline-none " +
  // 16px text on touch screens: iOS Safari zooms the page into any focused
  // field under 16px. Line height stays 20px so the field is still 38px
  // tall; mouse/trackpad users keep the original 14px.
  "text-base/5 pointer-fine:text-sm " +
  "data-[focused]:ring-2 data-[focused]:ring-ring " +
  "data-[invalid]:border-destructive " +
  "data-[disabled]:pointer-events-none data-[disabled]:opacity-50";

/**
 * Size overrides applied after base, like buttonSizeStyles: `default` adds
 * nothing, so base alone is still the default size.
 */
const sizeStyles: Record<FieldSize, string> = {
  default: "",
  large: "min-h-12 px-4 py-2 text-lg pointer-fine:text-lg",
};

/** Thin wrapper over react-aria-components' Input (SDF-17). */
export function Input({ size, ...props }: InputProps) {
  const resolvedSize = useFieldSize(size);
  return (
    <RACInput
      {...props}
      className={composeTailwindRenderProps(
        props.className,
        `${base} ${sizeStyles[resolvedSize]}`,
      )}
    />
  );
}
