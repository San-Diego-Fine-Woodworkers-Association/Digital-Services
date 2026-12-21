"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { Button, toast } from "@sdwa/components";
import { TextInput } from "@/components/ui/text-input";
import { generateSlots } from "@/lib/actions/admin";
import { formatTimeInput, getDatesInRange } from "@/lib/fair-time";

interface TimeRange {
	startTime: string;
	endTime: string;
}

export function SlotGenerator({
	roleId,
	defaultVolunteers,
	fairStartDate = "",
	fairEndDate = "",
	closedDates = [],
	onComplete,
}: {
	roleId: string;
	defaultVolunteers: number;
	fairStartDate?: string;
	fairEndDate?: string;
	closedDates?: string[];
	onComplete?: () => void;
}) {
	const closedSet = new Set(closedDates);
	const router = useRouter();
	const [volunteers, setVolunteers] = useState(defaultVolunteers);
	const [timeRanges, setTimeRanges] = useState<TimeRange[]>([]);
	const [newStart, setNewStart] = useState("");
	const [newEnd, setNewEnd] = useState("");
	const [loading, setLoading] = useState(false);

	function handleAddRange() {
		if (!newStart || !newEnd || newStart >= newEnd) return;
		setTimeRanges((prev) => [
			...prev,
			{ startTime: newStart, endTime: newEnd },
		].sort((a, b) => a.startTime.localeCompare(b.startTime)));
		setNewStart("");
		setNewEnd("");
	}

	function handleRemoveRange(index: number) {
		setTimeRanges((prev) => prev.filter((_, i) => i !== index));
	}

	const openDates = fairStartDate && fairEndDate
		? getDatesInRange(fairStartDate, fairEndDate).filter((d) => !closedSet.has(d))
		: [];
	const dateCount = openDates.length;
	const totalSlots = dateCount * timeRanges.length;
	const canGenerate = fairStartDate && fairEndDate && timeRanges.length > 0 && dateCount > 0;

	async function handleGenerate() {
		if (!fairStartDate || !fairEndDate || timeRanges.length === 0) return;
		setLoading(true);
		const result = await generateSlots(roleId, {
			dates: openDates,
			timeRanges,
			numberOfVolunteers: volunteers,
		});
		setTimeRanges([]);
		setLoading(false);
		toast.success(`Generated ${result.count} slot${result.count !== 1 ? "s" : ""}.`);
		router.refresh();
		onComplete?.();
	}

	return (
		<div>
			<TextInput
				label="Volunteers per Slot"
				type="number"
				min={1}
				value={String(volunteers)}
				onChange={(v) => setVolunteers(Number(v))}
				isRequired
			/>

			{/* Time ranges */}
			<div className="mt-4">
				<p className="mb-2 font-medium text-sm">Time Slots</p>

				{timeRanges.length > 0 && (
					<div className="border rounded-lg overflow-hidden mb-3">
						<table className="w-full text-sm">
							<tbody>
								{timeRanges.map((range, i) => (
									<tr key={i} className="border-b last:border-b-0">
										<td className="px-3 py-2">
											{formatTimeInput(range.startTime)} – {formatTimeInput(range.endTime)}
										</td>
										<td className="px-3 py-2 text-right w-10">
											<Button
												variant="quiet"
												className="size-10 p-0"
												aria-label={`Remove ${formatTimeInput(range.startTime)} – ${formatTimeInput(range.endTime)}`}
												onPress={() => handleRemoveRange(i)}
											>
												<Trash2 aria-hidden="true" className="size-4" />
											</Button>
										</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>
				)}

				<div className="flex items-end gap-2">
					<TextInput className="flex-1" label="Start" type="time" value={newStart} onChange={setNewStart} />
					<TextInput className="flex-1" label="End" type="time" value={newEnd} onChange={setNewEnd} />
					<Button
						variant="outline"
						onPress={handleAddRange}
						isDisabled={!newStart || !newEnd || newStart >= newEnd}
						className="shrink-0 gap-1.5"
					>
						<Plus aria-hidden="true" className="size-4" />
						Add
					</Button>
				</div>
			</div>

			{/* Summary + Generate */}
			{canGenerate && (
				<div className="mt-6 flex flex-wrap items-center justify-between gap-3">
					<p className="text-sm text-muted-foreground">
						{timeRanges.length} slot{timeRanges.length !== 1 ? "s" : ""} &times; {dateCount} day{dateCount !== 1 ? "s" : ""} = {totalSlots} total
					</p>
					<Button onPress={handleGenerate} isDisabled={loading}>
						{loading ? "Generating..." : `Generate ${totalSlots} Slot${totalSlots !== 1 ? "s" : ""}`}
					</Button>
				</div>
			)}
		</div>
	);
}
