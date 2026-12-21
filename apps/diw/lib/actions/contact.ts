"use server";

import { and, eq } from "drizzle-orm";
import { db, userSettingsTable } from "@/lib/db";
import { actingMember, actingMemberId, getSession } from "@/lib/auth/session";

export async function getContactInfo(fairId: string): Promise<{
	contactValidated: boolean;
	address: string;
	phone: string;
} | null> {
	const session = await getSession();
	if (!session) return null;
	if (!actingMemberId(session)) {
		return { contactValidated: true, address: "", phone: "" };
	}

	const [member, settings] = await Promise.all([
		actingMember(session),
		db.query.userSettingsTable.findFirst({
			where: and(
				eq(userSettingsTable.memberId, actingMemberId(session) ?? ""),
				eq(userSettingsTable.fairId, fairId)
			),
		}),
	]);

	return {
		contactValidated: settings?.contactValidated ?? false,
		address: member?.address ?? "",
		phone: member?.phone ?? "",
	};
}

export async function confirmContactDetails(
	fairId: string
): Promise<{ success: boolean; error?: string }> {
	const session = await getSession();
	if (!session) return { success: false, error: "You must be logged in." };
	const memberId = actingMemberId(session);
	if (!memberId) return { success: true };

	await db
		.insert(userSettingsTable)
		.values({ memberId, fairId, contactValidated: true })
		.onConflictDoUpdate({
			target: userSettingsTable.memberId,
			set: { fairId, contactValidated: true },
		});

	return { success: true };
}
