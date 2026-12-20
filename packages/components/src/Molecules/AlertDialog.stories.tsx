import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { DialogTrigger } from "react-aria-components";
import { Button } from "../Atoms/Button.js";
import { AlertDialog } from "./AlertDialog.js";
import { ToastRegion, toast } from "./Toast.js";

const meta: Meta<typeof AlertDialog> = {
  component: AlertDialog,
};

export default meta;
type Story = StoryObj<typeof AlertDialog>;

/** Inside a DialogTrigger: the Button opens it, no state needed. */
export const Playground: Story = {
  render: () => (
    <DialogTrigger>
      <Button variant="secondary">Reset fair settings</Button>
      <AlertDialog
        title="Reset fair settings?"
        actionLabel="Reset settings"
        onAction={() => {}}
      >
        Dates, hours and slot lengths go back to last year&apos;s values.
      </AlertDialog>
    </DialogTrigger>
  ),
};

/**
 * diw's most common case: confirm a destructive action. `onAction`
 * returns a promise, so both buttons wait for it, then the dialog closes
 * and a toast confirms.
 */
export const Destructive: Story = {
  render: () => (
    <>
      <DialogTrigger>
        <Button variant="destructive">Cancel registration</Button>
        <AlertDialog
          title="Cancel registration?"
          actionLabel="Cancel registration"
          cancelLabel="Keep registration"
          variant="destructive"
          onAction={async () => {
            await new Promise((r) => setTimeout(r, 1200));
            toast.success("Registration cancelled.");
          }}
        >
          You&apos;ll be removed from Saturday, 10 am – 1 pm at the Design in
          Wood booth. Your spot opens up for other volunteers.
        </AlertDialog>
      </DialogTrigger>
      <ToastRegion />
    </>
  ),
};

/** Controlled, for opening from a menu item or a row action. */
export const Controlled: Story = {
  render: function Render() {
    const [isOpen, setIsOpen] = useState(false);
    return (
      <>
        <Button variant="quiet" onPress={() => setIsOpen(true)}>
          Delete slot…
        </Button>
        <AlertDialog
          isOpen={isOpen}
          onOpenChange={setIsOpen}
          title="Delete this slot?"
          actionLabel="Delete slot"
          variant="destructive"
          onAction={() => toast.success("Slot deleted.")}
        >
          Nobody is registered for it yet. This can&apos;t be undone.
        </AlertDialog>
        <ToastRegion />
      </>
    );
  },
};

/** If `onAction` rejects, the dialog stays open and the error is shown. */
export const FailedAction: Story = {
  render: () => (
    <>
      <DialogTrigger>
        <Button variant="destructive">Delete registration</Button>
        <AlertDialog
          title="Delete this registration?"
          actionLabel="Delete"
          variant="destructive"
          onAction={async () => {
            await new Promise((r) => setTimeout(r, 800));
            toast.error("Couldn't delete the registration. Try again.");
            throw new Error("failed");
          }}
        >
          The volunteer won&apos;t be notified.
        </AlertDialog>
      </DialogTrigger>
      <ToastRegion />
    </>
  ),
};
