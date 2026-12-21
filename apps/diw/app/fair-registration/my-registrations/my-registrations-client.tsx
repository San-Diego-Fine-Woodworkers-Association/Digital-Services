"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarPlus, ChevronDown } from "lucide-react";
import { AlertDialog, Button, Menu, MenuItem, MenuTrigger, toast } from "@sdwa/components";
import { cancelRegistration } from "@/lib/actions/registration";
import { getGoogleCalendarUrl, downloadIcsFile } from "@/lib/calendar-links";
import { formatFairDate, formatSlotTime } from "@/lib/fair-time";

interface RegistrationWithSlot {
	id: string;
	slotId: string;
	memberId: string;
	name: string;
	email: string;
	slot: {
		id: string;
		date: string;
		startTime: Date | string;
		endTime: Date | string;
		numberOfVolunteers: number;
		role: {
			id: string;
			name: string;
		} | null;
	};
}

interface MyRegistrationsClientProps {
	registrations: RegistrationWithSlot[];
}

function formatDate(dateStr: string) {
	return formatFairDate(dateStr, {
		weekday: "long",
		month: "long",
		day: "numeric",
	});
}

export function MyRegistrationsClient({
	registrations,
}: MyRegistrationsClientProps) {
	const router = useRouter();
	const [cancelTarget, setCancelTarget] = useState<RegistrationWithSlot | null>(null);

	async function handleCancel(reg: RegistrationWithSlot) {
		const result = await cancelRegistration(reg.id);
		if (!result.success) {
			toast.error(result.error || "Failed to cancel registration.");
		} else {
			toast.success("Registration cancelled.");
			router.refresh();
		}
	}

	function calendarEvent(reg: RegistrationWithSlot) {
		const roleName = reg.slot.role?.name || "Volunteer Shift";
		return {
			title: `${roleName} — Design in Wood`,
			date: reg.slot.date,
			startTime: reg.slot.startTime,
			endTime: reg.slot.endTime,
			description: `Volunteer shift: ${roleName}`,
		};
	}

	if (registrations.length === 0) {
		return (
			<div className="p-4 mx-auto w-full max-w-[1200px]">
				<h1 className="mb-4 text-3xl">My Registrations</h1>
				<p className="text-muted-foreground">You have no registrations yet.</p>
			</div>
		);
	}

	// Group by date
	const grouped = new Map<string, RegistrationWithSlot[]>();
	for (const reg of registrations) {
		const date = reg.slot.date;
		if (!grouped.has(date)) {
			grouped.set(date, []);
		}
		grouped.get(date)!.push(reg);
	}

	const sortedDates = Array.from(grouped.entries()).sort(
		([a], [b]) => new Date(a).getTime() - new Date(b).getTime()
	);

	return (
		<div className="p-4 mx-auto w-full max-w-[1200px]">
			<h1 className="mb-4 text-3xl">My Registrations</h1>
			<div className="flex flex-col gap-6">
				{sortedDates.map(([date, regs]) => (
					<div key={date}>
						<h2 className="mb-3 text-xl">{formatDate(date)}</h2>
						<ul className="divide-y divide-border rounded-lg border border-border">
							{regs
								.sort(
									(a, b) =>
										new Date(a.slot.startTime).getTime() -
										new Date(b.slot.startTime).getTime()
								)
								.map((reg) => (
									<li
										key={reg.id}
										className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 p-4"
									>
										<div>
											<p className="font-medium">{reg.slot.role?.name || "Unknown Role"}</p>
											<p className="text-muted-foreground text-sm">
												{formatSlotTime(reg.slot.startTime)} – {formatSlotTime(reg.slot.endTime)}
											</p>
										</div>
										<div className="flex gap-2">
											<MenuTrigger>
												<Button variant="outline" className="gap-1.5 whitespace-nowrap">
													<CalendarPlus aria-hidden="true" className="size-4" />
													Add to Calendar
													<ChevronDown aria-hidden="true" className="size-3.5" />
												</Button>
												<Menu placement="bottom end" aria-label="Add to calendar">
													<MenuItem
														onAction={() =>
															window.open(getGoogleCalendarUrl(calendarEvent(reg)), "_blank")
														}
													>
														Google Calendar
													</MenuItem>
													<MenuItem onAction={() => downloadIcsFile(calendarEvent(reg))}>
														Apple Calendar (.ics)
													</MenuItem>
												</Menu>
											</MenuTrigger>
											<Button
												variant="outline"
												aria-label={`Cancel ${reg.slot.role?.name || "this"} registration`}
												onPress={() => setCancelTarget(reg)}
											>
												Cancel
											</Button>
										</div>
									</li>
								))}
						</ul>
					</div>
				))}
			</div>

			<AlertDialog
				isOpen={!!cancelTarget}
				onOpenChange={(open) => { if (!open) setCancelTarget(null); }}
				title="Cancel Registration"
				actionLabel="Cancel Registration"
				cancelLabel="Keep Registration"
				variant="destructive"
				onAction={() => cancelTarget && handleCancel(cancelTarget)}
			>
				You will be removed from the {cancelTarget?.slot.role?.name || "Unknown Role"} slot on {cancelTarget ? formatDate(cancelTarget.slot.date) : ""} ({cancelTarget ? formatSlotTime(cancelTarget.slot.startTime) + " – " + formatSlotTime(cancelTarget.slot.endTime) : ""}). Your spot will become available for other volunteers.
			</AlertDialog>
		</div>
	);
}
