"use client";

import { useActionState } from "react";

import { Button, FieldGroup, Notification } from "@sdwa/components";

import {
  adminLinkAction,
  adminLookupMemberAction,
  type LinkActionState,
  type LookupState,
  type MemberCandidate,
} from "./actions";

type StaffOption = { userId: string; email: string; name: string | null };

export function AdminLinkForm({ staff }: { staff: StaffOption[] }) {
  const [lookup, lookupAction, lookingUp] = useActionState(
    adminLookupMemberAction,
    { status: "idle" } satisfies LookupState,
  );

  if (staff.length === 0) {
    return (
      <p className="text-muted-foreground text-sm">
        Every staff account that has signed in is already linked.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <form action={lookupAction} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1 text-sm font-medium">
          Staff account
          <select
            name="staffUserId"
            required
            defaultValue=""
            className="rounded-md border bg-background px-3 py-2 text-sm font-normal"
          >
            <option value="" disabled>
              Choose a staff account…
            </option>
            {staff.map((s) => (
              <option key={s.userId} value={s.userId}>
                {s.email}
                {s.name ? ` — ${s.name}` : ""}
              </option>
            ))}
          </select>
        </label>
        <FieldGroup
          label="Member ID or exact member email"
          name="member"
          isRequired
          inputProps={{ autoCapitalize: "none", spellCheck: false }}
        />
        <Button type="submit" variant="secondary" isDisabled={lookingUp}>
          {lookingUp ? "Looking up…" : "Find member"}
        </Button>
      </form>

      {lookup.status === "error" && (
        <Notification variant="error" title={lookup.message} />
      )}
      {lookup.status === "found" && (
        <ul className="flex flex-col gap-2">
          {lookup.candidates.map((c) => (
            <Candidate
              key={`${lookup.staffUserId}:${c.memberId}`}
              staffUserId={lookup.staffUserId}
              candidate={c}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function Candidate({
  staffUserId,
  candidate,
}: {
  staffUserId: string;
  candidate: MemberCandidate;
}) {
  const [state, action, pending] = useActionState(
    adminLinkAction,
    { status: "idle" } satisfies LinkActionState,
  );
  const taken =
    candidate.linkedToStaffUserId !== null &&
    candidate.linkedToStaffUserId !== staffUserId;
  return (
    <li className="flex flex-col gap-2 rounded-md border p-3 text-sm">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="font-medium">{candidate.name ?? "(no name in ProClass)"}</p>
          <p className="text-muted-foreground text-xs">
            Member ID {candidate.memberId}
            {candidate.membership ? ` · ${candidate.membership}` : ""}
          </p>
        </div>
        <form action={action}>
          <input type="hidden" name="staffUserId" value={staffUserId} />
          <input type="hidden" name="memberId" value={candidate.memberId} />
          <Button
            type="submit"
            variant="primary"
            isDisabled={pending || taken || state.status === "done"}
          >
            {pending ? "Linking…" : "Link"}
          </Button>
        </form>
      </div>
      {taken && (
        <p className="text-xs text-muted-foreground">
          Already linked to another staff account — unlink that first.
        </p>
      )}
      {state.status !== "idle" && (
        <Notification
          variant={state.status === "done" ? "success" : "error"}
          title={state.message}
        />
      )}
    </li>
  );
}
