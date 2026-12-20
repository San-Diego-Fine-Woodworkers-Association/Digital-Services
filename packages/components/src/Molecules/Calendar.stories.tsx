import { type CalendarDate, type DateValue, parseDate } from "@internationalized/date";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { CalendarDays } from "lucide-react";
import { useState } from "react";
import { DialogTrigger, Dialog as RACDialog } from "react-aria-components";
import { Button } from "../Atoms/Button.js";
import { Popover } from "../Atoms/Popover.js";
import { Calendar } from "./Calendar.js";

const meta: Meta<typeof Calendar> = {
  component: Calendar,
};

export default meta;
type Story = StoryObj<typeof Calendar>;

const fairStart = parseDate("2027-06-04");
const fairEnd = parseDate("2027-07-05");
// Days inside the fair with no open volunteer slots.
const full = new Set(["2027-06-07", "2027-06-08", "2027-06-14", "2027-06-21"]);

/**
 * diw's volunteer sidebar: pick a fair day. Days outside the fair are
 * disabled; full days are struck through and can't be picked.
 */
export const PickAFairDay: Story = {
  render: function Render() {
    const [value, setValue] = useState<CalendarDate | null>(parseDate("2027-06-12"));
    return (
      <div className="flex flex-col gap-3">
        <Calendar
          aria-label="Fair day"
          value={value}
          onChange={setValue}
          minValue={fairStart}
          maxValue={fairEnd}
          isDateUnavailable={(d) => full.has(d.toString())}
        />
        <p className="text-muted-foreground text-sm">Selected: {value?.toString() ?? "none"}</p>
      </div>
    );
  },
};

/** diw's "jump to a week" button: the calendar in a popover. */
export const InPopover: Story = {
  render: () => (
    <div className="pb-96">
      <DialogTrigger>
        <Button variant="secondary" aria-label="Jump to a date">
          <CalendarDays aria-hidden="true" className="size-4" />
        </Button>
        <Popover placement="bottom start">
          <RACDialog aria-label="Jump to a date" className="outline-none">
            {({ close }) => (
              <Calendar
                aria-label="Jump to a date"
                autoFocus
                defaultFocusedValue={fairStart}
                minValue={fairStart}
                maxValue={fairEnd}
                isDateUnavailable={(d) => full.has(d.toString())}
                onChange={() => close()}
              />
            )}
          </RACDialog>
        </Popover>
      </DialogTrigger>
    </div>
  ),
};

/**
 * diw's admin fair settings: choose the fair days across two months.
 * Click a day to add or remove it. Side by side on wider screens,
 * stacked on phones.
 */
export const ChooseFairDays: Story = {
  render: function Render() {
    const [days, setDays] = useState<DateValue[]>([
      parseDate("2027-06-04"),
      parseDate("2027-06-05"),
      parseDate("2027-06-06"),
    ]);
    return (
      <div className="flex flex-col gap-3">
        <Calendar
          aria-label="Fair days"
          selectionMode="multiple"
          months={2}
          value={days}
          onChange={(v) => setDays([...v])}
          defaultFocusedValue={parseDate("2027-06-01")}
        />
        <p className="text-muted-foreground text-sm">{days.length} days selected</p>
      </div>
    );
  },
};
