import { Suspense } from "react";
import { connection } from "next/server";
import { Skeleton } from "@sdwa/components";
import { getActiveFair, getRolesWithSlots } from "@/lib/actions/fair";
import { getMyRegistrations } from "@/lib/actions/registration";
import { getContactInfo } from "@/lib/actions/contact";
import { accessTo, actingMemberId, getSession } from "@/lib/auth/session";
import { FairRegistrationClient } from "./fair-registration-client";

async function FairRegistrationContent() {
	await connection();

	const fair = await getActiveFair();

	if (!fair) {
		return (
			<div className="flex flex-1 items-center justify-center p-4">
				<p className="text-muted-foreground">
					No fair is currently active. Check back later.
				</p>
			</div>
		);
	}

	const session = await getSession();
	const roles = await getRolesWithSlots(fair.id);
	const [userRegistrations, contactInfo] = await Promise.all([
		session ? getMyRegistrations() : Promise.resolve([]),
		session ? getContactInfo(fair.id) : Promise.resolve(null),
	]);

	return (
		<FairRegistrationClient
			roles={roles}
			memberAccess={accessTo(session, "member", "/fair-registration").status}
			memberId={actingMemberId(session)}
			userRegistrations={userRegistrations}
			fairStartDate={fair.startDate}
			fairEndDate={fair.endDate}
			fairClosedDates={fair.closedDates}
			fairId={fair.id}
			contactValidated={contactInfo?.contactValidated ?? true}
			initialAddress={contactInfo?.address ?? ""}
			initialPhone={contactInfo?.phone ?? ""}
		/>
	);
}

function FairRegistrationFallback() {
	return (
		<div className="p-4 mx-auto w-full max-w-[1200px] space-y-3">
			<Skeleton className="h-9 w-64" />
			<Skeleton className="h-64 w-full" />
		</div>
	);
}

export default function Page() {
	return (
		<Suspense fallback={<FairRegistrationFallback />}>
			<FairRegistrationContent />
		</Suspense>
	);
}
