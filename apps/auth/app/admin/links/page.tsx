import { redirect } from "next/navigation";

import { Button, Card, CardContent, Notification } from "@sdwa/components";

import { ADMIN_GROUP, getSessionState, isAdmin } from "@/lib/auth/staff-session";
import { listLinks, listUnlinkedStaff } from "@/lib/link/service";

import { adminUnlinkAction } from "./actions";
import { AdminLinkForm } from "./admin-link-form";

/**
 * /admin/links — staff ↔ member links. Gated to staff in the
 * `digital-services` Workspace group (ADMIN_GROUP). Lists links, unlinks, and
 * manually links staff who can't receive their member email.
 */
export default async function AdminLinksPage() {
  const state = await getSessionState();
  if (state.kind === "signed_out") {
    redirect(`/login?redirect=${encodeURIComponent("/admin/links")}`);
  }
  if (state.kind !== "staff" || !isAdmin(state.staff)) {
    return (
      <main className="mx-auto max-w-xl p-6">
        <Notification
          variant="error"
          title={`This page is only for staff in the ${ADMIN_GROUP} group.`}
        />
      </main>
    );
  }

  const [links, unlinkedStaff] = await Promise.all([
    listLinks(),
    listUnlinkedStaff(),
  ]);

  return (
    <main className="mx-auto max-w-4xl space-y-6 p-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold">Staff ↔ member links</h1>
        <p className="text-muted-foreground text-sm">
          Which member record each staff (@sdfwa.org) account is linked to.
          Staff normally link themselves at <code>/link</code>; use the form
          below for anyone who can&apos;t receive email at their member address.
        </p>
      </header>

      <Card>
        <CardContent className="p-6">
          <h2 className="mb-4 text-lg font-semibold">Links ({links.length})</h2>
          {links.length === 0 ? (
            <p className="text-muted-foreground text-sm">No links yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-muted-foreground text-xs uppercase tracking-wide">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Staff account</th>
                    <th className="py-2 pr-3 font-medium">Member</th>
                    <th className="py-2 pr-3 font-medium">How</th>
                    <th className="py-2 pr-3 font-medium">When</th>
                    <th className="py-2 font-medium" />
                  </tr>
                </thead>
                <tbody>
                  {links.map((l) => (
                    <tr key={l.authUserId} className="border-t align-top">
                      <td className="py-2 pr-3">
                        <div>{l.staffEmail}</div>
                        <div className="text-muted-foreground text-xs">{l.staffName}</div>
                      </td>
                      <td className="py-2 pr-3">
                        <div>{l.memberName ?? "(unknown)"}</div>
                        <div className="text-muted-foreground text-xs">
                          {l.memberId}
                          {l.memberActive === false && " · inactive in ProClass"}
                          {l.memberActive === null && " · not in ProClass mirror"}
                        </div>
                      </td>
                      <td className="py-2 pr-3">
                        {l.method === "admin"
                          ? `Admin (${l.linkedByEmail ?? l.linkedBy})`
                          : l.method === "member_id"
                            ? "Self (email + Member ID)"
                            : l.method === "staff_signin"
                              ? "Self (Google sign-in from member)"
                              : "Self (email link)"}
                      </td>
                      <td className="py-2 pr-3 whitespace-nowrap">
                        {l.linkedAt.toISOString().slice(0, 10)}
                      </td>
                      <td className="py-2 text-right">
                        <form action={adminUnlinkAction}>
                          <input type="hidden" name="staffUserId" value={l.authUserId} />
                          <Button type="submit" variant="destructive">
                            Unlink
                          </Button>
                        </form>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-6">
          <h2 className="mb-1 text-lg font-semibold">Link manually</h2>
          <p className="text-muted-foreground mb-4 text-sm">
            Exact member ID or exact email only. Recorded as an admin link
            under your account.
          </p>
          <AdminLinkForm staff={unlinkedStaff} />
        </CardContent>
      </Card>
    </main>
  );
}
