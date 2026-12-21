"use client";

import { startCase } from 'lodash-es';
import { usePathname } from "next/navigation";
import { Breadcrumb, Breadcrumbs } from "@sdwa/components";

function buildBreadcrumbs(crumbs: { label: string; segment: string }[]) {
	return crumbs.reduce((acc, { label, segment }, index) => {
		const href = crumbs.slice(0, index + 1).map(c => c.segment).join("/");

		return [...acc, { label, href: "/fair-registration/admin/" + href }];
	}, [] as { label: string; href: string }[]);
}

export function AdminLayoutClient({
	children,
	breadcrumbOverrides,
}: {
	children: React.ReactNode;
	breadcrumbOverrides?: Record<string, string>;
}) {
	const pathname = usePathname();
	const segments = pathname
		.replace("/fair-registration/admin", "")
		.split("/")
		.filter(Boolean)
		.map(segment => ({ segment, label: breadcrumbOverrides?.[segment] ?? startCase(segment) }));

	const isRoot = segments.length === 0;
	const crumbs = buildBreadcrumbs(segments);

	return (
		<div className="flex flex-1 flex-col min-w-0">
			{!isRoot && segments.length > 0 && (
				<div className="border-b px-4 py-3">
					<div className="mx-auto w-full max-w-[1200px]">
						<Breadcrumbs>
							<Breadcrumb href="/fair-registration/admin">Dashboard</Breadcrumb>
							{crumbs.map((crumb, i) => (
								<Breadcrumb
									key={crumb.href}
									href={i === crumbs.length - 1 ? undefined : crumb.href}
								>
									{crumb.label}
								</Breadcrumb>
							))}
						</Breadcrumbs>
					</div>
				</div>
			)}
			<div className="flex flex-1 flex-col p-4 min-w-0">
				<div className="mx-auto w-full max-w-[1200px] min-w-0">{children}</div>
			</div>
		</div>
	);
}
