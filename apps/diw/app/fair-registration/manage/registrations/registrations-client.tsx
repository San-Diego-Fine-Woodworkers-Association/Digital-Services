"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import {
	AlertDialog,
	Button,
	Cell,
	Column,
	Link,
	Row,
	Table,
	TableBody,
	TableHeader,
	toast,
} from "@sdwa/components";
import { adminDeleteRegistration } from "@/lib/actions/admin";
import { formatFairDate, formatSlotTime } from "@/lib/fair-time";
import { AdminRegisterDialog } from "./admin-register-dialog";

interface RegistrationRow {
	registrationId: string;
	date: string;
	roleName: string;
	startTime: Date | string;
	endTime: Date | string;
	volunteerName: string;
	volunteerEmail: string;
	memberId: string;
}

interface RoleWithSlots {
	id: string;
	name: string;
	numberOfVolunteers: number;
	fairId: string;
	slots: {
		id: string;
		date: string;
		startTime: Date | string;
		endTime: Date | string;
		numberOfVolunteers: number;
		registrations: { id: string }[];
	}[];
}

function formatDate(d: string) {
	return formatFairDate(d, { month: "short", day: "numeric" });
}

export function RegistrationsClient({
	registrations,
	roles,
}: {
	registrations: RegistrationRow[];
	roles: RoleWithSlots[];
}) {
	const router = useRouter();
	const [deleteTarget, setDeleteTarget] = useState<RegistrationRow | null>(null);
	const [showRegisterDialog, setShowRegisterDialog] = useState(false);

	async function handleDelete(reg: RegistrationRow) {
		await adminDeleteRegistration(reg.registrationId);
		toast.success("Registration deleted.");
		router.refresh();
	}

	return (
		<div>
			<div className="flex flex-wrap items-center justify-between gap-4 mb-6">
				<h1 className="text-3xl">
					Registrations ({registrations.length})
				</h1>
				<div className="flex gap-2">
					<Button onPress={() => setShowRegisterDialog(true)} className="gap-2">
						<Plus aria-hidden="true" className="size-4" />
						Register Member
					</Button>
					{/* A file download, so a plain link rather than client-side routing. */}
					<Link variant="outline" href="/api/manage/export" download>
						Export CSV
					</Link>
				</div>
			</div>

			{registrations.length === 0 ? (
				<p className="text-muted-foreground">No registrations yet.</p>
			) : (
				<Table aria-label="Registrations" wrapperClassName="bg-card">
					<TableHeader>
						<Column>Date</Column>
						<Column>Role</Column>
						<Column>Slot</Column>
						<Column isRowHeader>Volunteer</Column>
						<Column>Email</Column>
						<Column>Member ID</Column>
						<Column>
							<span className="sr-only">Actions</span>
						</Column>
					</TableHeader>
					<TableBody>
						{registrations.map((reg) => (
							<Row key={reg.registrationId} id={reg.registrationId}>
								<Cell className="whitespace-nowrap">{formatDate(reg.date)}</Cell>
								<Cell>{reg.roleName}</Cell>
								<Cell className="whitespace-nowrap">
									{formatSlotTime(reg.startTime)} – {formatSlotTime(reg.endTime)}
								</Cell>
								<Cell>{reg.volunteerName}</Cell>
								<Cell className="text-muted-foreground">{reg.volunteerEmail}</Cell>
								<Cell className="font-mono">{reg.memberId}</Cell>
								<Cell>
									<Button
										variant="quiet"
										className="size-10 p-0"
										aria-label={`Delete ${reg.volunteerName}'s registration`}
										onPress={() => setDeleteTarget(reg)}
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
				isOpen={!!deleteTarget}
				onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}
				title="Delete Registration"
				actionLabel="Delete Registration"
				variant="destructive"
				onAction={() => deleteTarget && handleDelete(deleteTarget)}
			>
				This will remove {deleteTarget?.volunteerName}&apos;s registration for the {deleteTarget ? formatSlotTime(deleteTarget.startTime) + " – " + formatSlotTime(deleteTarget.endTime) : ""} {deleteTarget?.roleName} slot on {deleteTarget ? formatDate(deleteTarget.date) : ""}. The volunteer will need to re-register if they want this slot back.
			</AlertDialog>
			<AdminRegisterDialog
				isOpen={showRegisterDialog}
				onOpenChange={setShowRegisterDialog}
				roles={roles}
			/>
		</div>
	);
}
