import { redirect } from "next/navigation";
import { accessTo, getSession, isAdmin } from "@/lib/auth/session";

export default async function ManageLayout({
	children,
}: {
	children: React.ReactNode;
}) {
	const session = await getSession();
	const access = accessTo(session, "staff", "/fair-registration/manage");

	// Signed out: sign in. Signed in as a member: link a staff account (auth
	// signs them in with Google and links it). Both come back here.
	if (access.status === "sign_in" || access.status === "link") {
		redirect(access.url);
	}

	if (!isAdmin(session)) {
		return (
			<div className="mx-auto w-full max-w-[1200px] p-4">
				<h1 className="mb-4 text-3xl">Manage the fair</h1>
				<p className="max-w-prose text-muted-foreground">
					Your staff account doesn&apos;t have access to Manage yet. Ask{" "}
					<a
						href="mailto:digital-services@sdfwa.org"
						className="font-medium text-foreground underline underline-offset-4"
					>
						digital-services@sdfwa.org
					</a>{" "}
					to add you.
				</p>
			</div>
		);
	}

	return <>{children}</>;
}
