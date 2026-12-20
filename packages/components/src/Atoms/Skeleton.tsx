import type { HTMLAttributes } from "react";
import { twMerge } from "tailwind-merge";

export interface SkeletonProps extends HTMLAttributes<HTMLDivElement> {}

/**
 * A gray placeholder block shown while content loads. Size it with
 * className (e.g. `h-24`, `h-4 w-1/2`). Hidden from screen readers: put
 * the loading announcement on the region that's loading instead (e.g.
 * `aria-busy`). The pulse stops for people who've asked for reduced
 * motion.
 */
export function Skeleton({ className, ...props }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      {...props}
      className={twMerge(
        "rounded-md bg-foreground/10 motion-safe:animate-pulse",
        className,
      )}
    />
  );
}
