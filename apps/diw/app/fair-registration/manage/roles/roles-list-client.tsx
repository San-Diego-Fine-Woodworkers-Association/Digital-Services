"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { AlertDialog, Button, Card, CardContent, Link, toast } from "@sdwa/components";
import { DialogFooter, DialogShell } from "@/components/ui/dialog-shell";
import { TextInput } from "@/components/ui/text-input";
import { createRoleForFair, deleteRole } from "@/lib/actions/admin";

interface RoleWithSlots {
	id: string;
	name: string;
	numberOfVolunteers: number;
	slots: { id: string; registrations: { id: string }[] }[];
}

interface RolesListClientProps {
	fairId: string;
	roles: RoleWithSlots[];
}

export function RolesListClient({ fairId, roles }: RolesListClientProps) {
	const router = useRouter();
	const [dialogOpen, setDialogOpen] = useState(false);
	const [name, setName] = useState("");
	const [numberOfVolunteers, setNumberOfVolunteers] = useState(4);
	const [loading, setLoading] = useState(false);
	const [deleteTarget, setDeleteTarget] = useState<RoleWithSlots | null>(null);

	async function handleCreate(e: React.FormEvent) {
		e.preventDefault();
		setLoading(true);
		const result = await createRoleForFair(fairId, { name, numberOfVolunteers });
		setName("");
		setNumberOfVolunteers(4);
		setDialogOpen(false);
		setLoading(false);
		toast.success("Role created.");
		if (result?.id) {
			router.push(`/fair-registration/manage/roles/${result.id}`);
		}
		router.refresh();
	}

	async function handleDelete(roleId: string) {
		await deleteRole(roleId);
		toast.success("Role deleted.");
		router.refresh();
	}

	return (
		<div>
			<div className="flex items-center justify-between mb-6">
				<h1 className="text-3xl">Roles</h1>
				<Button onPress={() => setDialogOpen(true)} className="gap-2">
					<Plus aria-hidden="true" className="size-4" />
					Create Role
				</Button>
				<DialogShell isOpen={dialogOpen} onOpenChange={setDialogOpen} title="Create Role">
					<form onSubmit={handleCreate} className="flex flex-col gap-4">
						<TextInput
							label="Role Name"
							value={name}
							onChange={setName}
							placeholder="Floor Walkers"
							isRequired
							autoFocus
						/>
						<TextInput
							label="Default Volunteers Per Slot"
							type="number"
							min={1}
							value={String(numberOfVolunteers)}
							onChange={(v) => setNumberOfVolunteers(Number(v))}
							isRequired
						/>
						<DialogFooter className="mt-2">
							<Button variant="outline" onPress={() => setDialogOpen(false)}>
								Cancel
							</Button>
							<Button type="submit" isDisabled={loading}>
								{loading ? "Creating..." : "Create Role"}
							</Button>
						</DialogFooter>
					</form>
				</DialogShell>
			</div>

			{roles.length === 0 ? (
				<p className="text-muted-foreground">No roles created yet.</p>
			) : (
				<div className="flex flex-col gap-3">
					{roles.map((role) => {
						const totalRegs = role.slots.reduce(
							(a, s) => a + s.registrations.length,
							0
						);
						return (
							<Card key={role.id}>
								<CardContent className="p-4 flex items-center justify-between gap-4">
									<Link
										href={`/fair-registration/manage/roles/${role.id}`}
										className="flex-1 no-underline"
									>
										<span className="font-medium">{role.name}</span>
										<span className="text-muted-foreground ml-3 text-sm">
											{role.slots.length} slot
											{role.slots.length !== 1 ? "s" : ""} · {totalRegs}{" "}
											registration{totalRegs !== 1 ? "s" : ""}
										</span>
									</Link>
									<Button
										variant="outline"
										className="gap-1.5"
										onPress={() => setDeleteTarget(role)}
									>
										<Trash2 aria-hidden="true" className="size-4" />
										Delete
									</Button>
								</CardContent>
							</Card>
						);
					})}
				</div>
			)}
			<AlertDialog
				isOpen={!!deleteTarget}
				onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}
				title="Delete Role"
				actionLabel="Delete Role"
				variant="destructive"
				onAction={() => deleteTarget && handleDelete(deleteTarget.id)}
			>
				This will permanently delete the &ldquo;{deleteTarget?.name}&rdquo; role along with all of its slots and any volunteer registrations. This action cannot be undone.
			</AlertDialog>
		</div>
	);
}
