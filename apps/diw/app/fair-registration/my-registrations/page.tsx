import { redirect } from "next/navigation";
import { accessTo, getSession } from "@/lib/auth/session";
import { getMyRegistrations } from "@/lib/actions/registration";
import { MyRegistrationsClient } from "./my-registrations-client";
import { MembershipInactive } from "@/components/membership-inactive";

export default async function Page() {
	const session = await getSession();
	const access = accessTo(session, "member", "/fair-registration/my-registrations");

	// Signed out: sign in. A staff account not linked to a member record yet:
	// link it. Both come back here.
	if (access.status === "sign_in" || access.status === "link") {
		redirect(access.url);
	}
	if (access.status === "inactive") {
		return <MembershipInactive title="My Registrations" />;
	}

	const registrations = await getMyRegistrations();

	return <MyRegistrationsClient registrations={registrations} />;
}
