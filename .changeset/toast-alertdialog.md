---
"@sdwa/components": minor
---

Add `AlertDialog` and `Toast`, the first components for moving diw off
@sdfwa/ui.

- `AlertDialog`: a blocking confirmation (role="alertdialog") as one
  component: `title`, description as children, `actionLabel`,
  `cancelLabel`, `variant="destructive"`, `onAction`. If `onAction`
  returns a promise, the buttons wait for it; the dialog closes on success
  and stays open on failure. Not dismissable by clicking outside; focus
  starts on cancel.
- `toast.success / error / info / warning(message, { description?,
  timeout? })` plus one `<ToastRegion />`, built on React Aria's toast
  queue (screen-reader announcements, F6 landmark). Same call shape as
  sonner. Success and info close after 5 s, warning 8 s; errors stay until
  dismissed.
