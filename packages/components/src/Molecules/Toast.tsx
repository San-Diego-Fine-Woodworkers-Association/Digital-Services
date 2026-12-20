import {
  CircleCheck,
  CircleX,
  Info,
  type LucideIcon,
  TriangleAlert,
  X,
} from "lucide-react";
import {
  Button as RACButton,
  Text,
  UNSTABLE_Toast as RACToast,
  UNSTABLE_ToastContent as RACToastContent,
  UNSTABLE_ToastQueue as RACToastQueue,
  UNSTABLE_ToastRegion as RACToastRegion,
} from "react-aria-components";
import { twMerge } from "tailwind-merge";
import { useThemeAttributes } from "../utils/useThemeAttributes.js";

export type ToastVariant = "success" | "error" | "info" | "warning";

export interface ToastContent {
  variant: ToastVariant;
  title: string;
  description?: string;
}

export interface ToastOptions {
  /** Optional second line under the message. */
  description?: string;
  /**
   * Milliseconds before it closes itself. Defaults: success and info 5 s,
   * warning 8 s, error stays until dismissed. React Aria won't go under
   * 5 s, so people have time to read it.
   */
  timeout?: number;
}

/**
 * The app-wide toast queue. Render one `<ToastRegion />` (inside AppLayout,
 * so it picks up the theme) and call `toast.success(...)` etc. from
 * anywhere.
 */
export const toastQueue = new RACToastQueue<ToastContent>({
  maxVisibleToasts: 3,
});

const defaultTimeouts: Record<ToastVariant, number | undefined> = {
  success: 5000,
  info: 5000,
  warning: 8000,
  // Errors usually explain why something didn't happen: keep them until
  // the person has read and dismissed them.
  error: undefined,
};

function add(variant: ToastVariant, title: string, options?: ToastOptions) {
  return toastQueue.add(
    { variant, title, description: options?.description },
    { timeout: options?.timeout ?? defaultTimeouts[variant] },
  );
}

/**
 * Show a short, non-blocking message, e.g. `toast.success("Slot added.")`.
 * Same call shape as sonner's `toast.success` / `toast.error`, so apps
 * migrating off @sdfwa/ui only change the import. Returns the toast's key,
 * which `toast.dismiss(key)` closes.
 */
export const toast = {
  success: (title: string, options?: ToastOptions) =>
    add("success", title, options),
  error: (title: string, options?: ToastOptions) => add("error", title, options),
  info: (title: string, options?: ToastOptions) => add("info", title, options),
  warning: (title: string, options?: ToastOptions) =>
    add("warning", title, options),
  dismiss: (key: string) => toastQueue.close(key),
};

const variantIcons: Record<ToastVariant, LucideIcon> = {
  success: CircleCheck,
  error: CircleX,
  info: Info,
  warning: TriangleAlert,
};

const iconColor: Record<ToastVariant, string> = {
  success: "text-success",
  error: "text-destructive",
  info: "text-info",
  warning: "text-warning",
};

const regionBase =
  "fixed inset-x-4 bottom-4 z-50 flex flex-col-reverse gap-2 outline-none " +
  "sm:inset-x-auto sm:right-4 sm:w-96 " +
  "data-[focus-visible]:ring-2 data-[focus-visible]:ring-ring rounded-lg";

const toastBase =
  "flex items-start gap-3 rounded-lg border border-border bg-popover p-4 " +
  "text-popover-foreground text-sm shadow-lg outline-none " +
  "data-[focus-visible]:ring-2 data-[focus-visible]:ring-ring";

export interface ToastRegionProps {
  className?: string;
}

/**
 * Where toasts appear: bottom-right on wider screens, full width along the
 * bottom on phones. Newest at the bottom, up to three at a time. It's a
 * landmark region (F6 jumps to it) and announces each toast to screen
 * readers. Render exactly one, inside AppLayout.
 */
export function ToastRegion({ className }: ToastRegionProps) {
  const themeAttributes = useThemeAttributes();
  return (
    <RACToastRegion
      {...themeAttributes}
      queue={toastQueue}
      className={twMerge(regionBase, className)}
    >
      {({ toast: queued }) => {
        const { variant, title, description } = queued.content;
        const Icon = variantIcons[variant];
        return (
          <RACToast toast={queued} className={toastBase}>
            <Icon
              aria-hidden="true"
              className={`mt-0.5 size-5 shrink-0 ${iconColor[variant]}`}
            />
            <RACToastContent className="flex min-w-0 flex-1 flex-col gap-1">
              <Text slot="title" className="font-medium">
                {title}
              </Text>
              {description && (
                <Text slot="description" className="text-muted-foreground">
                  {description}
                </Text>
              )}
            </RACToastContent>
            <RACButton
              slot="close"
              aria-label="Dismiss"
              className="-m-1 shrink-0 rounded-md p-1 text-muted-foreground outline-none data-[hovered]:bg-accent data-[focus-visible]:ring-2 data-[focus-visible]:ring-ring"
            >
              <X aria-hidden="true" className="size-4" />
            </RACButton>
          </RACToast>
        );
      }}
    </RACToastRegion>
  );
}
