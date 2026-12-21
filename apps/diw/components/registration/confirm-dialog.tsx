"use client";

import { CalendarPlus } from "lucide-react";
import { Button } from "@sdwa/components";
import { DialogFooter, DialogShell } from "@/components/ui/dialog-shell";
import { getGoogleCalendarUrl, downloadIcsFile } from "@/lib/calendar-links";
import { formatFairDate, formatSlotTime } from "@/lib/fair-time";

export interface ConfirmDialogSlot {
	slotId: string;
	roleName: string;
	date: string;
	startTime: Date | string;
	endTime: Date | string;
}

interface ConfirmDialogProps {
	slot: ConfirmDialogSlot | null;
	phase: "confirm" | "contact" | "success" | null;
	loading: boolean;
	onConfirm: () => void;
	onContactConfirm: () => void;
	onClose: () => void;
	address: string;
	phone: string;
}

function formatDate(d: string) {
	return formatFairDate(d, {
		weekday: "long",
		month: "long",
		day: "numeric",
	});
}

const TITLES = {
	confirm: "Confirm Registration",
	contact: "Confirm Your Contact Details",
	success: "You're Registered!",
} as const;

export function ConfirmDialog({ slot, phase, loading, onConfirm, onContactConfirm, onClose, address, phone }: ConfirmDialogProps) {
	const slotLabel = slot
		? `${slot.roleName} on ${formatDate(slot.date)}, ${formatSlotTime(slot.startTime)} – ${formatSlotTime(slot.endTime)}`
		: "";

	const calendarEvent = slot
		? {
				title: `${slot.roleName} — Design in Wood`,
				date: slot.date,
				startTime: slot.startTime,
				endTime: slot.endTime,
				description: `Volunteer shift: ${slot.roleName}`,
			}
		: null;

	const strongSlot = <span className="font-medium text-foreground">{slotLabel}</span>;

	return (
		<DialogShell
			isOpen={phase !== null}
			onOpenChange={(open) => { if (!open) onClose(); }}
			// Don't lose a half-finished registration to a stray tap outside.
			isDismissable={!loading}
			title={phase ? TITLES[phase] : ""}
			description={
				phase === "confirm" ? (
					<>Sign up for {strongSlot}?</>
				) : phase === "contact" ? (
					"Please verify the address and phone number on file in ProClass. If anything is wrong, update it in ProClass before registering."
				) : phase === "success" ? (
					<>You&apos;re signed up for {strongSlot}. Add it to your calendar so you don&apos;t forget.</>
				) : null
			}
		>
			{phase === "confirm" && (
				<DialogFooter className="mt-2">
					<Button variant="outline" onPress={onClose} isDisabled={loading}>
						Cancel
					</Button>
					<Button onPress={onConfirm} isDisabled={loading} autoFocus>
						{loading ? "Registering..." : "Register"}
					</Button>
				</DialogFooter>
			)}

			{phase === "contact" && (
				<>
					<dl className="space-y-3 text-sm">
						<div>
							<dt className="text-muted-foreground">Address</dt>
							<dd className="whitespace-pre-line font-medium">{address || "(none on file)"}</dd>
						</div>
						<div>
							<dt className="text-muted-foreground">Phone</dt>
							<dd className="font-medium">{phone || "(none on file)"}</dd>
						</div>
					</dl>
					<DialogFooter>
						<Button variant="outline" onPress={onClose} isDisabled={loading}>
							Cancel
						</Button>
						<Button onPress={onContactConfirm} isDisabled={loading}>
							{loading ? "Saving..." : "Looks Good — Register"}
						</Button>
					</DialogFooter>
				</>
			)}

			{phase === "success" && (
				<>
					{calendarEvent && (
						<div className="flex flex-col gap-2">
							<Button
								variant="outline"
								className="justify-start gap-2"
								onPress={() => window.open(getGoogleCalendarUrl(calendarEvent), "_blank")}
							>
								<CalendarPlus aria-hidden="true" className="size-4" />
								Google Calendar
							</Button>
							<Button
								variant="outline"
								className="justify-start gap-2"
								onPress={() => downloadIcsFile(calendarEvent)}
							>
								<CalendarPlus aria-hidden="true" className="size-4" />
								Apple Calendar (.ics)
							</Button>
						</div>
					)}
					<DialogFooter>
						<Button variant="outline" onPress={onClose}>
							Done
						</Button>
					</DialogFooter>
				</>
			)}
		</DialogShell>
	);
}
