"use client";

import { useState, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import {
	AlertDialog,
	Button,
	Calendar,
	type DateValue,
	parseDate,
	today,
	getLocalTimeZone,
	Card,
	CardContent,
	toast,
} from "@sdwa/components";
import { TextInput } from "@/components/ui/text-input";
import { createFair, updateFair } from "@/lib/actions/admin";
import { formatFairDate, getDatesInRange } from "@/lib/fair-time";

interface Fair {
	id: string;
	name: string;
	startDate: string;
	endDate: string;
	closedDates: string[];
}

function computeOpenDates(fair: Fair | null): string[] {
	if (!fair) return [];
	const closedSet = new Set(fair.closedDates);
	return getDatesInRange(fair.startDate, fair.endDate).filter(
		(d) => !closedSet.has(d)
	);
}

export function FairSettingsClient({ fair }: { fair: Fair | null }) {
	const router = useRouter();
	const [name, setName] = useState(fair?.name || "");
	const [selectedDates, setSelectedDates] = useState<string[]>(() => computeOpenDates(fair));
	const [loading, setLoading] = useState(false);
	const [confirmOpen, setConfirmOpen] = useState(false);
	// Shift-click picks a range: remember the last day clicked, and whether
	// Shift was held for the current click (Calendar's onChange has no event).
	const [anchorDate, setAnchorDate] = useState<string | null>(null);
	const shiftHeld = useRef(false);

	const initialName = fair?.name || "";
	const initialOpenDates = useMemo(() => computeOpenDates(fair), [fair]);
	const isDirty = useMemo(() => {
		if (name !== initialName) return true;
		const currentSorted = [...selectedDates].sort().join(",");
		const initialSorted = [...initialOpenDates].sort().join(",");
		return currentSorted !== initialSorted;
	}, [name, initialName, selectedDates, initialOpenDates]);

	const sortedDateStrings = useMemo(() => [...selectedDates].sort(), [selectedDates]);

	const startDate = sortedDateStrings[0] ?? "";
	const endDate = sortedDateStrings[sortedDateStrings.length - 1] ?? "";

	const closedDates = useMemo(() => {
		if (!startDate || !endDate) return [];
		const selectedSet = new Set(sortedDateStrings);
		return getDatesInRange(startDate, endDate).filter(
			(d) => !selectedSet.has(d)
		);
	}, [startDate, endDate, sortedDateStrings]);

	const firstMonth = useMemo(
		() => (sortedDateStrings[0] ? parseDate(sortedDateStrings[0]) : today(getLocalTimeZone())),
		// Only on first render: don't jump the calendar while picking.
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[],
	);

	// Dates that were previously open but are no longer selected
	const removedDates = useMemo(() => {
		const currentSet = new Set(sortedDateStrings);
		return initialOpenDates.filter((d) => !currentSet.has(d)).sort();
	}, [sortedDateStrings, initialOpenDates]);

	const datesChanged = removedDates.length > 0;

	function handleCalendarChange(values: readonly DateValue[]) {
		const next = values.map((v) => v.toString());
		const before = new Set(selectedDates);
		const clicked =
			next.find((d) => !before.has(d)) ?? selectedDates.find((d) => !next.includes(d));
		if (shiftHeld.current && anchorDate && clicked) {
			const [start, end] = anchorDate <= clicked ? [anchorDate, clicked] : [clicked, anchorDate];
			setSelectedDates((prev) => Array.from(new Set([...prev, ...getDatesInRange(start, end)])));
		} else {
			setSelectedDates(next);
		}
		if (clicked) setAnchorDate(clicked);
	}

	function handleFormSubmit(e: React.FormEvent) {
		e.preventDefault();
		if (sortedDateStrings.length === 0) return;
		// If editing an existing fair and dates were removed, confirm first
		if (fair && datesChanged) {
			setConfirmOpen(true);
			return;
		}
		doSave();
	}

	async function doSave() {
		setLoading(true);

		try {
			if (fair) {
				await updateFair(fair.id, {
					name,
					startDate,
					endDate,
					closedDates,
				});
				toast.success("Fair settings updated.");
			} else {
				await createFair({
					name,
					startDate,
					endDate,
					closedDates,
				});
				toast.success("Fair created.");
			}
			router.refresh();
		} catch {
			toast.error("Failed to save fair settings.");
		} finally {
			setLoading(false);
		}
	}

	return (
		<div>
			<h1 className="text-3xl mb-6">Fair Settings</h1>
			<form onSubmit={handleFormSubmit}>
				<div className="flex flex-col gap-6">
					<Card className="max-w-lg">
						<CardContent className="p-6">
							<TextInput
								label="Fair Name"
								value={name}
								onChange={setName}
								placeholder="San Diego County Fair 2026"
								isRequired
							/>
						</CardContent>
					</Card>

					<div>
						<p className="mb-2 font-medium text-sm">
							Fair Dates
							<span className="text-muted-foreground font-normal ml-2">
								{sortedDateStrings.length === 0
									? "Select dates on the calendar."
									: `${sortedDateStrings.length} day${sortedDateStrings.length !== 1 ? "s" : ""} selected.`}
								{closedDates.length > 0 && (
									<> {closedDates.length} gap day{closedDates.length !== 1 ? "s" : ""} within range.</>
								)}
							</span>
						</p>
						<Card className="w-fit">
							<CardContent className="p-4">
								<div
									onPointerDownCapture={(e) => { shiftHeld.current = e.shiftKey; }}
									onKeyDownCapture={(e) => { shiftHeld.current = e.shiftKey; }}
								>
									<Calendar
										aria-label="Fair dates"
										selectionMode="multiple"
										months={2}
										value={selectedDates.map((d) => parseDate(d))}
										onChange={handleCalendarChange}
										defaultFocusedValue={firstMonth}
									/>
								</div>
							</CardContent>
						</Card>
						{closedDates.length > 0 && (
							<p className="text-xs text-muted-foreground mt-2">
								Gap days (not included): {closedDates.map((d) =>
									formatFairDate(d, { month: "short", day: "numeric" })
								).join(", ")}
							</p>
						)}
					</div>

		<div>
						<Button
							type="submit"
							isDisabled={loading || sortedDateStrings.length === 0 || (fair != null && !isDirty)}
						>
							{loading ? "Saving..." : fair ? "Update Fair" : "Create Fair"}
						</Button>
					</div>
				</div>
			</form>

			<AlertDialog
				isOpen={confirmOpen}
				onOpenChange={setConfirmOpen}
				title="Dates Removed"
				actionLabel="Remove Dates & Save"
				variant="destructive"
				onAction={doSave}
			>
				You are removing {removedDates.length} date{removedDates.length !== 1 ? "s" : ""} from the fair: {removedDates.map((d) =>
					formatFairDate(d, { month: "short", day: "numeric" })
				).join(", ")}. Any time slots and volunteer registrations on {removedDates.length === 1 ? "this date" : "these dates"} will be permanently deleted.
			</AlertDialog>
		</div>
	);
}
