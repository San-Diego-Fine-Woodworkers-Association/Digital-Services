"use server";

import { and, eq } from "drizzle-orm";
import { updateTag } from "next/cache";
import { db, registrationsTable, slotsTable, userSettingsTable } from "../db";
import { actingMember, actingMemberId, getSession } from "../auth/session";
import { formatSlotTime } from "../fair-time";

async function getMemberRegistrations(memberId: string) {
	return await db.query.registrationsTable.findMany({
		where: eq(registrationsTable.memberId, memberId),
		with: {
			slot: {
				with: {
					role: true,
				},
			},
		},
	});
}

export async function registerForSlot(slotId: string): Promise<{ success: boolean; requiresContactValidation?: true; error?: string }> {
	const session = await getSession();
	if (!session) {
		return { success: false, error: "You must be logged in to register." };
	}

	const memberId = actingMemberId(session);
	if (!memberId) {
		return { success: false, error: "Only members with an active membership can register for slots." };
	}

	// Server-side contact validation gate
	const slotPreview = await db.query.slotsTable.findFirst({
		where: eq(slotsTable.id, slotId),
		columns: { id: true },
		with: { role: { columns: { fairId: true } } },
	});
	const fairId = slotPreview?.role?.fairId;

	if (fairId) {
		const settings = await db.query.userSettingsTable.findFirst({
			where: and(
				eq(userSettingsTable.memberId, memberId),
				eq(userSettingsTable.fairId, fairId)
			),
		});
		if (!settings?.contactValidated) {
			return { success: false, requiresContactValidation: true as const, error: "Contact details must be confirmed before registering." };
		}
	}

	// Registered under the member record's name and email, whether they
	// signed in as the member or with a linked staff account.
	const member = await actingMember(session);
	const name = member?.name ?? session.user.email;
	const email = member?.email ?? session.user.email;

	const result = await db.transaction(async (tx) => {
		const slot = await tx.query.slotsTable.findFirst({
			where: eq(slotsTable.id, slotId),
			with: { registrations: true },
		});

		if (!slot) {
			return { success: false, error: "Slot not found." };
		}

		if (slot.registrations.length >= slot.numberOfVolunteers) {
			return { success: false, error: "This slot is full." };
		}

		const existingRegistration = slot.registrations.find(
			(r) => r.memberId === memberId
		);
		if (existingRegistration) {
			return { success: false, error: "You are already registered for this slot." };
		}

		const memberRegistrations = await tx.query.registrationsTable.findMany({
			where: eq(registrationsTable.memberId, memberId),
			with: { slot: { with: { role: true } } },
		});

		const overlapping = memberRegistrations.find((reg) => {
			const existing = reg.slot;
			if (existing.date !== slot.date) return false;
			return existing.startTime < slot.endTime && existing.endTime > slot.startTime;
		});

		if (overlapping) {
			const roleName = overlapping.slot.role?.name || "another role";
			return {
				success: false,
				error: `Conflicts with your registration for "${roleName}" (${formatSlotTime(overlapping.slot.startTime)} – ${formatSlotTime(overlapping.slot.endTime)}).`,
			};
		}

		await tx.insert(registrationsTable).values({
			slotId,
			memberId,
			name,
			email,
		});

		return { success: true };
	});

	if (result.success) {
		updateTag("roles");
		updateTag("registrations");
	}

	return result;
}

export async function cancelRegistration(registrationId: string): Promise<{ success: boolean; error?: string }> {
	const session = await getSession();
	if (!session) {
		return { success: false, error: "You must be logged in." };
	}

	const registration = await db.query.registrationsTable.findFirst({
		where: eq(registrationsTable.id, registrationId),
	});

	if (!registration) {
		return { success: false, error: "Registration not found." };
	}

	if (registration.memberId !== actingMemberId(session)) {
		return { success: false, error: "You can only cancel your own registrations." };
	}

	await db.delete(registrationsTable).where(eq(registrationsTable.id, registrationId));

	updateTag("registrations");
	updateTag("roles");
	return { success: true };
}

export async function getMyRegistrations() {
	const memberId = actingMemberId(await getSession());
	if (!memberId) {
		return [];
	}

	return await getMemberRegistrations(memberId);
}
