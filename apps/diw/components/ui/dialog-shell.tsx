"use client";

import type { ReactNode } from "react";
import { Dialog, Heading, Modal, ModalOverlay, Text } from "@sdwa/components";
import { cn } from "@/lib/cn";

type DialogShellProps = {
	isOpen: boolean;
	onOpenChange: (open: boolean) => void;
	title: string;
	description?: ReactNode;
	children: ReactNode;
	/** Classes for the dialog box, e.g. to remove padding for a custom layout. */
	className?: string;
	/** Clicking the backdrop closes it. Default true; turn off mid-task. */
	isDismissable?: boolean;
};

/**
 * A modal dialog with a title and optional description: ModalOverlay +
 * Modal + Dialog. Escape closes it; focus is trapped inside and returns
 * to whatever opened it.
 */
export function DialogShell({
	isOpen,
	onOpenChange,
	title,
	description,
	children,
	className,
	isDismissable = true,
}: DialogShellProps) {
	return (
		<ModalOverlay isOpen={isOpen} onOpenChange={onOpenChange} isDismissable={isDismissable}>
			<Modal className={cn("max-h-[calc(100dvh-2rem)] overflow-y-auto", className)}>
				<Dialog className="gap-0">
					<Heading slot="title" className="font-semibold text-lg">
						{title}
					</Heading>
					{description && (
						<Text slot="description" className="mt-1 text-muted-foreground text-sm">
							{description}
						</Text>
					)}
					<div className="mt-4">{children}</div>
				</Dialog>
			</Modal>
		</ModalOverlay>
	);
}

/** Right-aligned button row for the bottom of a dialog; stacks on phones. */
export function DialogFooter({ children, className }: { children: ReactNode; className?: string }) {
	return (
		<div className={cn("mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end", className)}>
			{children}
		</div>
	);
}
