import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "../Atoms/Button.js";
import { ToastRegion, toast } from "./Toast.js";

const meta: Meta<typeof ToastRegion> = {
  component: ToastRegion,
};

export default meta;
type Story = StoryObj<typeof ToastRegion>;

/**
 * One `<ToastRegion />` per app (inside AppLayout); `toast.success(...)`
 * etc. from anywhere. Success and info close after 5 s, warning after 8 s;
 * errors stay until dismissed. Up to three show at once.
 */
export const Playground: Story = {
  render: () => (
    <div className="flex flex-wrap gap-2">
      <Button onPress={() => toast.success("Slot added.")}>Success</Button>
      <Button
        variant="destructive"
        onPress={() => toast.error("Registration failed.")}
      >
        Error
      </Button>
      <Button
        variant="secondary"
        onPress={() =>
          toast.info("Registration opens Monday.", {
            description: "You'll get an email when it does.",
          })
        }
      >
        Info with description
      </Button>
      <Button
        variant="quiet"
        onPress={() => toast.warning("Only 2 slots left on Saturday.")}
      >
        Warning
      </Button>
      <ToastRegion />
    </div>
  ),
};
