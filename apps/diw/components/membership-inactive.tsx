/** Shown where a page needs an active membership and the session's has lapsed. */
export function MembershipInactive({ title }: { title: string }) {
	return (
		<div className="mx-auto w-full max-w-[1200px] p-4">
			<h1 className="mb-4 text-3xl">{title}</h1>
			<p className="max-w-prose text-muted-foreground">
				Your membership isn&apos;t active in ProClass, so you can&apos;t sign up for
				volunteer slots right now. Renewing in ProClass turns this back on.
			</p>
		</div>
	);
}
