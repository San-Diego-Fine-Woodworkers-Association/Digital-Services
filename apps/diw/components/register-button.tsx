"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertDialog, Button, Link, toast } from "@sdwa/components";
import { cancelRegistration } from "@/lib/actions/registration";
import { useAppConfig } from "@/lib/app-config";
import { formatFairDate, formatSlotTime } from "@/lib/fair-time";

interface RegisterButtonProps {
	slotId: string;
	isFull: boolean;
	isLoggedIn: boolean;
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
	isLoggedIn,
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
	} else {
		button = !isLoggedIn ? (
			<Link
				variant="primary"
				href={`${authBaseUrl}/login?redirect=${encodeURIComponent(
					`${appBaseUrl}/fair-registration?slot=${slotId}`,
				)}`}
			>
				Register
			</Link>
		) : (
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
