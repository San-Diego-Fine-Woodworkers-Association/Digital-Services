import { redirect } from "next/navigation";
import { Link } from "@sdwa/components";
import { isStaff, linkUrl } from "@sdfwa/auth-client";
import {
	actingMemberId,
	appUrl,
	authBaseUrl,
	getSession,
	getUser,
	isAdmin as sessionIsAdmin,
	loginUrl,
} from "@/lib/auth/session";

export default async function ProfilePage() {
	const session = await getSession();

	if (!session) {
		redirect(loginUrl("/fair-registration/profile"));
	}

	const currentUser = await getUser();
	const isAdmin = sessionIsAdmin(session);
	// A staff login linked to a member record shows that record.
	const member = currentUser?.member ?? currentUser?.linkedMember ?? null;
	const memberId = actingMemberId(session) ?? session.user.memberId;
	const unlinkedStaff = isStaff(session.user.claims ?? []) && !session.user.linkedMemberId;

	return (
		<div className="p-4 mx-auto w-full max-w-[1200px]">
			<h1 className="text-3xl mb-6">Profile</h1>

			{isAdmin && (
				<span className="inline-block mb-4 rounded-full bg-primary px-3 py-1 text-xs font-medium text-primary-foreground">
					Can manage the fair
				</span>
			)}

			<dl className="space-y-4">
				<div>
					<dt className="text-sm text-muted-foreground">Name</dt>
					<dd className="font-medium">{currentUser?.name ?? session.user.email}</dd>
				</div>
				<div>
					<dt className="text-sm text-muted-foreground">Email</dt>
					<dd className="font-medium">{session.user.email}</dd>
				</div>
				{memberId && (
					<div>
						<dt className="text-sm text-muted-foreground">Member ID</dt>
						<dd className="font-medium">{memberId}</dd>
					</div>
				)}
				{member?.membership && (
					<div>
						<dt className="text-sm text-muted-foreground">Membership</dt>
						<dd className="font-medium">{member.membership}</dd>
					</div>
				)}
				{member?.address && (
					<div>
						<dt className="text-sm text-muted-foreground">Address</dt>
						<dd className="font-medium whitespace-pre-line">{member.address}</dd>
					</div>
				)}
				{member?.phone && (
					<div>
						<dt className="text-sm text-muted-foreground">Phone</dt>
						<dd className="font-medium">{member.phone}</dd>
					</div>
				)}
			</dl>
			{unlinkedStaff && (
				<div className="mt-6 flex max-w-prose flex-col items-start gap-3 rounded-lg border p-4">
					<p className="text-sm">
						You&apos;re signed in with your staff account. Link your member record to it
						to sign up for volunteer slots with this sign-in.
					</p>
					<Link
						variant="outline"
						href={linkUrl(appUrl("/fair-registration/profile"), {
							authBaseUrl: authBaseUrl(),
							need: "member",
						})}
					>
						Link my member record
					</Link>
				</div>
			)}
			<p className="text-sm text-muted-foreground mt-6">
				This information is synced from ProClass. To make changes, update your member record in ProClass.
			</p>
		</div>
	);
}
