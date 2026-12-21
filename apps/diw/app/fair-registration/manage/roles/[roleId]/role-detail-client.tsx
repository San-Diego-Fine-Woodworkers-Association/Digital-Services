"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Wand2, Plus, Trash2 } from "lucide-react";
import {
	AlertDialog,
	Button,
	Cell,
	Column,
	Row,
	Table,
	TableBody,
	TableHeader,
	toast,
} from "@sdwa/components";
import { DialogFooter, DialogShell } from "@/components/ui/dialog-shell";
import { TextInput } from "@/components/ui/text-input";
import { updateRole, deleteSlot, addSlot } from "@/lib/actions/admin";
import { SlotGenerator } from "@/components/slot-generator";
import { formatFairDate, formatSlotTime } from "@/lib/fair-time";

interface Slot {
	id: string;
	date: string;
	startTime: Date | string;
	endTime: Date | string;
	numberOfVolunteers: number;
}

interface Role {
	id: string;
	name: string;
	numberOfVolunteers: number;
	slots: Slot[];
}

function formatDate(d: string) {
	return formatFairDate(d, { weekday: "short", month: "short", day: "numeric" });
}

export function RoleDetailClient({ role, fairStartDate, fairEndDate, fairClosedDates }: { role: Role; fairStartDate: string; fairEndDate: string; fairClosedDates: string[] }) {
	const router = useRouter();

	// Edit dialog state
	const [editOpen, setEditOpen] = useState(false);
	const [editName, setEditName] = useState(role.name);
	const [editVolunteers, setEditVolunteers] = useState(role.numberOfVolunteers);
	const [saving, setSaving] = useState(false);

	// Generate dialog state
	const [generateOpen, setGenerateOpen] = useState(false);

	// Add Slot dialog state
	const [addOpen, setAddOpen] = useState(false);
	const [addDate, setAddDate] = useState("");
	const [addStartTime, setAddStartTime] = useState("");
	const [addEndTime, setAddEndTime] = useState("");
	const [addVolunteers, setAddVolunteers] = useState(role.numberOfVolunteers);
	const [addLoading, setAddLoading] = useState(false);

	// Slot delete state
	const [deleteSlotTarget, setDeleteSlotTarget] = useState<string | null>(null);

	const editDirty = editName !== role.name || editVolunteers !== role.numberOfVolunteers;

	async function handleUpdateRole(e: React.FormEvent) {
		e.preventDefault();
		setSaving(true);
		await updateRole(role.id, { name: editName, numberOfVolunteers: editVolunteers });
		setSaving(false);
		setEditOpen(false);
		toast.success("Role updated.");
		router.refresh();
	}

	async function handleAddSlot(e: React.FormEvent) {
		e.preventDefault();
		setAddLoading(true);
		await addSlot(role.id, {
			date: addDate,
			startTime: addStartTime,
			endTime: addEndTime,
			numberOfVolunteers: addVolunteers,
		});
		setAddDate("");
		setAddStartTime("");
		setAddEndTime("");
		setAddLoading(false);
		setAddOpen(false);
		toast.success("Slot added.");
		router.refresh();
	}

	async function handleDeleteSlot(slotId: string) {
		await deleteSlot(slotId);
		toast.success("Slot deleted.");
		router.refresh();
	}

	const sortedSlots = [...role.slots].sort((a, b) => {
		const dateCompare = new Date(a.date).getTime() - new Date(b.date).getTime();
		if (dateCompare !== 0) return dateCompare;
		return new Date(a.startTime).getTime() - new Date(b.startTime).getTime();
	});

	return (
		<div>
			{/* Header */}
			<div className="flex flex-col sm:flex-row sm:items-center gap-4 mb-6">
				<h1 className="text-3xl flex-1">{role.name}</h1>
				<div className="flex gap-2 flex-wrap">
					<Button variant="outline" className="gap-1.5" onPress={() => setEditOpen(true)}>
						<Pencil aria-hidden="true" className="size-4" />
						Edit
					</Button>
					<Button variant="outline" className="gap-1.5" onPress={() => setGenerateOpen(true)}>
						<Wand2 aria-hidden="true" className="size-4" />
						Generate Slots
					</Button>
					<Button variant="outline" className="gap-1.5" onPress={() => setAddOpen(true)}>
						<Plus aria-hidden="true" className="size-4" />
						Add Slot
					</Button>
				</div>
			</div>

			{/* Role info */}
			<p className="text-sm text-muted-foreground mb-6">
				Default {role.numberOfVolunteers} volunteer{role.numberOfVolunteers !== 1 ? "s" : ""} per slot
				 · {role.slots.length} slot{role.slots.length !== 1 ? "s" : ""} total
			</p>

			{/* Edit Role Dialog */}
			<DialogShell isOpen={editOpen} onOpenChange={setEditOpen} title="Edit Role">
				<form onSubmit={handleUpdateRole} className="flex flex-col gap-4">
					<TextInput label="Role Name" value={editName} onChange={setEditName} isRequired autoFocus />
					<TextInput
						label="Default Volunteers Per Slot"
						type="number"
						min={1}
						value={String(editVolunteers)}
						onChange={(v) => setEditVolunteers(Number(v))}
						isRequired
					/>
					<DialogFooter className="mt-2">
						<Button variant="outline" onPress={() => setEditOpen(false)}>
							Cancel
						</Button>
						<Button type="submit" isDisabled={saving || !editDirty}>
							{saving ? "Saving..." : "Save"}
						</Button>
					</DialogFooter>
				</form>
			</DialogShell>

			{/* Generate Slots Dialog */}
			<DialogShell isOpen={generateOpen} onOpenChange={setGenerateOpen} title="Generate Slots">
				<SlotGenerator
					roleId={role.id}
					defaultVolunteers={role.numberOfVolunteers}
					fairStartDate={fairStartDate}
					fairEndDate={fairEndDate}
					closedDates={fairClosedDates}
					onComplete={() => setGenerateOpen(false)}
				/>
			</DialogShell>

			{/* Add Slot Dialog */}
			<DialogShell isOpen={addOpen} onOpenChange={setAddOpen} title="Add Slot">
				<form onSubmit={handleAddSlot} className="flex flex-col gap-4">
					<TextInput label="Date" type="date" value={addDate} onChange={setAddDate} isRequired />
					<div className="grid grid-cols-2 gap-4">
						<TextInput label="Start Time" type="time" value={addStartTime} onChange={setAddStartTime} isRequired />
						<TextInput label="End Time" type="time" value={addEndTime} onChange={setAddEndTime} isRequired />
					</div>
					<TextInput
						label="Volunteers"
						type="number"
						min={1}
						value={String(addVolunteers)}
						onChange={(v) => setAddVolunteers(Number(v))}
						isRequired
					/>
					<DialogFooter className="mt-2">
						<Button variant="outline" onPress={() => setAddOpen(false)}>
							Cancel
						</Button>
						<Button type="submit" isDisabled={addLoading}>
							{addLoading ? "Adding..." : "Add Slot"}
						</Button>
					</DialogFooter>
				</form>
			</DialogShell>

			{/* Slots List */}
			<h2 className="mb-3 text-xl">
				Slots ({role.slots.length})
			</h2>
			{sortedSlots.length === 0 ? (
				<p className="text-muted-foreground">No slots yet. Use the buttons above to generate or add slots.</p>
			) : (
				<Table aria-label={`${role.name} slots`}>
					<TableHeader>
						<Column isRowHeader>Date</Column>
						<Column>Time</Column>
						<Column>Volunteers</Column>
						<Column>
							<span className="sr-only">Actions</span>
						</Column>
					</TableHeader>
					<TableBody>
						{sortedSlots.map((slot) => (
							<Row key={slot.id} id={slot.id}>
								<Cell className="whitespace-nowrap font-medium">{formatDate(slot.date)}</Cell>
								<Cell className="whitespace-nowrap">
									{formatSlotTime(slot.startTime)} – {formatSlotTime(slot.endTime)}
								</Cell>
								<Cell>{slot.numberOfVolunteers}</Cell>
								<Cell className="text-right">
									<Button
										variant="quiet"
										className="size-10 p-0"
										aria-label={`Delete the ${formatDate(slot.date)} ${formatSlotTime(slot.startTime)} slot`}
										onPress={() => setDeleteSlotTarget(slot.id)}
									>
										<Trash2 aria-hidden="true" className="size-4" />
									</Button>
								</Cell>
							</Row>
						))}
					</TableBody>
				</Table>
			)}

			<AlertDialog
				isOpen={!!deleteSlotTarget}
				onOpenChange={(open) => { if (!open) setDeleteSlotTarget(null); }}
				title="Delete Slot"
				actionLabel="Delete Slot"
				variant="destructive"
				onAction={() => deleteSlotTarget && handleDeleteSlot(deleteSlotTarget)}
			>
				This will permanently delete this time slot and remove any volunteer registrations associated with it. This action cannot be undone.
			</AlertDialog>
		</div>
	);
}
