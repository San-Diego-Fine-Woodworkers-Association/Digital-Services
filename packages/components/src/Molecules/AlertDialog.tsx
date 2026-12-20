import { type ReactNode, useState } from "react";
import {
  Heading,
  Dialog as RACDialog,
  type ModalOverlayProps as RACModalOverlayProps,
  Text,
} from "react-aria-components";
import { Button } from "../Atoms/Button.js";
import { Modal, ModalOverlay } from "../Atoms/Modal.js";

export type AlertDialogVariant = "default" | "destructive";

export interface AlertDialogProps
  extends Pick<
    RACModalOverlayProps,
    "isOpen" | "defaultOpen" | "onOpenChange"
  > {
  /** Short question or statement, e.g. "Cancel registration?" */
  title: ReactNode;
  /** One or two sentences on what happens if they go ahead. */
  children?: ReactNode;
  /** Label for the confirming button, e.g. "Cancel registration". */
  actionLabel: string;
  /** Label for the button that backs out. Defaults to "Cancel". */
  cancelLabel?: string;
  /**
   * `destructive` styles the confirming button red, for deleting or
   * cancelling something. Defaults to `default`.
   */
  variant?: AlertDialogVariant;
  /**
   * Runs when the confirming button is pressed. If it returns a promise,
   * both buttons are disabled until it settles; the dialog closes when it
   * resolves and stays open if it rejects (show the error yourself, e.g.
   * with `toast.error`).
   */
  onAction?: () => unknown;
}

/**
 * A blocking confirmation (role="alertdialog") for an action people should
 * think twice about. Replaces @sdfwa/ui's AlertDialog family
 * (AlertDialogContent/Header/Title/Description/Footer/Cancel/Action) with
 * one component.
 *
 * Controlled (`isOpen` + `onOpenChange`) or inside a `DialogTrigger` with a
 * Button as the trigger. It can't be dismissed by clicking outside: the
 * person must choose. Escape and the cancel button back out. Focus starts
 * on the cancel button, so a stray Enter never confirms by accident.
 */
export function AlertDialog({
  title,
  children,
  actionLabel,
  cancelLabel = "Cancel",
  variant = "default",
  onAction,
  ...overlayProps
}: AlertDialogProps) {
  const [isPending, setIsPending] = useState(false);

  return (
    <ModalOverlay {...overlayProps} isKeyboardDismissDisabled={isPending}>
      <Modal>
        <RACDialog role="alertdialog" className="flex flex-col gap-2 outline-none">
          {({ close }) => (
            <>
              <Heading slot="title" className="text-lg font-semibold">
                {title}
              </Heading>
              {children && (
                <Text slot="description" className="text-muted-foreground text-sm">
                  {children}
                </Text>
              )}
              <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Button
                  variant="quiet"
                  isDisabled={isPending}
                  onPress={close}
                  autoFocus
                >
                  {cancelLabel}
                </Button>
                <Button
                  variant={variant === "destructive" ? "destructive" : "primary"}
                  isDisabled={isPending}
                  onPress={async () => {
                    const result = onAction?.();
                    if (!(result instanceof Promise)) {
                      close();
                      return;
                    }
                    setIsPending(true);
                    try {
                      await result;
                      close();
                    } catch {
                      // Stay open; the caller reports the error.
                    } finally {
                      setIsPending(false);
                    }
                  }}
                >
                  {actionLabel}
                </Button>
              </div>
            </>
          )}
        </RACDialog>
      </Modal>
    </ModalOverlay>
  );
}
