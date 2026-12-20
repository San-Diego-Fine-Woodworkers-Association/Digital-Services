import type { Meta, StoryObj } from "@storybook/react-vite";
import { CalendarPlus, Info } from "lucide-react";
import { Button } from "./Button.js";
import { Tooltip, TooltipTrigger } from "./Tooltip.js";

const meta: Meta<typeof Tooltip> = {
  component: Tooltip,
};

export default meta;
type Story = StoryObj<typeof Tooltip>;

/** Labels an icon-only button. Hover, or Tab to it. */
export const IconButton: Story = {
  render: () => (
    <div className="flex gap-3 p-12">
      <TooltipTrigger>
        <Button variant="quiet" aria-label="Add to calendar">
          <CalendarPlus aria-hidden="true" className="size-4" />
        </Button>
        <Tooltip>Add to calendar</Tooltip>
      </TooltipTrigger>
      <TooltipTrigger>
        <Button variant="quiet" aria-label="About slot times">
          <Info aria-hidden="true" className="size-4" />
        </Button>
        <Tooltip placement="bottom">Times are Pacific</Tooltip>
      </TooltipTrigger>
    </div>
  ),
};

/**
 * Don't explain a disabled button with a tooltip: it can't be hovered or
 * focused, and phones can't hover at all. Say why next to it instead.
 */
export const DisabledReason: Story = {
  render: () => (
    <div className="flex max-w-xs flex-col gap-1.5">
      <Button isDisabled variant="secondary">
        Conflict
      </Button>
      <p className="text-muted-foreground text-xs">
        You&apos;re already registered for Saturday 10 am – 1 pm, which
        overlaps this slot.
      </p>
    </div>
  ),
};
