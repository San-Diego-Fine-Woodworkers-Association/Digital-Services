"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertDialog, Button, Link, toast } from "@sdwa/components";
import { linkUrl, loginUrl, type Access } from "@sdfwa/auth-client";
import { cancelRegistration } from "@/lib/actions/registration";
import { useAppConfig } from "@/lib/app-config";
import { formatFairDate, formatSlotTime } from "@/lib/fair-time";

interface RegisterButtonProps {
	slotId: string;
	isFull: boolean;
	memberAccess: Access["status"];
	isRegistered: boolean;
	registrationId: string | null;
	conflictReason: string | null;
	roleName: string;
	date: string;
	startTime: Date | string;
	endTime: Date | string;
	isRegistering?: boolean;
	onRegisterClick: () => void;
}

function formatDate(d: string) {
	return formatFairDate(d, {
		weekday: "long",
		month: "long",
		day: "numeric",
	});
}

export function RegisterButton({
	slotId,
	isFull,
	memberAccess,
	isRegistered,
	registrationId,
	conflictReason,
	roleName,
	date,
	startTime,
	endTime,
	isRegistering = false,
	onRegisterClick,
}: RegisterButtonProps) {
	const router = useRouter();
	const { authBaseUrl, appBaseUrl } = useAppConfig();
	const [cancelOpen, setCancelOpen] = useState(false);

	const slotLabel = `${roleName} on ${formatDate(date)}, ${formatSlotTime(startTime)} – ${formatSlotTime(endTime)}`;

	async function handleCancel() {
		if (!registrationId) return;
		const result = await cancelRegistration(registrationId);
		if (!result.success) {
			toast.error(result.error || "Cancellation failed.");
		} else {
			toast.success("Registration cancelled.");
			router.refresh();
		}
	}

	let button: React.ReactNode;

	if (isRegistered) {
		button = (
			<Button variant="destructive" onPress={() => setCancelOpen(true)}>
				Cancel
			</Button>
		);
	} else if (isFull) {
		button = (
			<Button isDisabled variant="outline">
				Full
			</Button>
		);
	} else if (conflictReason) {
		// The reason is shown as text, not a tooltip: a disabled button can't
		// be hovered or focused, and phones have no hover at all.
		button = (
			<>
				<Button isDisabled variant="outline" aria-describedby={`conflict-${slotId}`}>
					Conflict
				</Button>
				<p id={`conflict-${slotId}`} className="text-muted-foreground text-xs">
					{conflictReason}
				</p>
			</>
		);
	} else if (memberAccess === "inactive") {
		button = (
			<>
				<Button isDisabled variant="outline" aria-describedby={`inactive-${slotId}`}>
					Register
				</Button>
				<p id={`inactive-${slotId}`} className="text-muted-foreground text-xs">
					Your membership isn&apos;t active in ProClass.
				</p>
			</>
		);
	} else if (memberAccess !== "ok") {
		// Signed out: sign in. Signed in with a staff account not yet linked to
		// a member record: link them. Either way, come back to this slot.
		const returnTo = `${appBaseUrl}/fair-registration?slot=${slotId}`;
		const href =
			memberAccess === "sign_in"
				? loginUrl(returnTo, { authBaseUrl })
				: linkUrl(returnTo, { authBaseUrl, need: "member" });
		button = (
			<Link variant="primary" href={href}>
				Register
			</Link>
		);
	} else {
		button = (
			<Button onPress={onRegisterClick} isDisabled={isRegistering}>
				{isRegistering ? "Registering..." : "Register"}
			</Button>
		);
	}

	return (
		<>
			{button}

			<AlertDialog
				isOpen={cancelOpen}
				onOpenChange={setCancelOpen}
				title="Cancel Registration"
				actionLabel="Cancel Registration"
				cancelLabel="Keep Registration"
				variant="destructive"
				onAction={handleCancel}
			>
				You will be removed from {slotLabel}. Your spot will become available for other volunteers.
			</AlertDialog>
		</>
	);
}
