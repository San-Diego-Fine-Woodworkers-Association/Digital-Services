import type { DateValue } from "@internationalized/date";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  Button as RACButton,
  Calendar as RACCalendar,
  CalendarCell,
  CalendarGrid,
  CalendarGridBody,
  CalendarGridHeader,
  CalendarHeaderCell,
  type CalendarProps as RACCalendarProps,
  Heading,
} from "react-aria-components";
import { twMerge } from "tailwind-merge";

type SelectionMode = "single" | "multiple";

export interface CalendarProps<
  T extends DateValue,
  M extends SelectionMode = "single",
> extends Omit<RACCalendarProps<T, M>, "visibleDuration" | "className"> {
  /** How many months to show side by side (stacked on phones). Default 1. */
  months?: number;
  className?: string;
}

const navButton =
  "flex size-9 items-center justify-center rounded-md text-foreground outline-none " +
  "data-[hovered]:bg-accent data-[focus-visible]:ring-2 data-[focus-visible]:ring-ring " +
  "data-[disabled]:opacity-30";

const cell =
  "flex size-10 items-center justify-center rounded-md text-sm outline-none cursor-default " +
  "data-[hovered]:bg-accent " +
  "data-[focus-visible]:ring-2 data-[focus-visible]:ring-ring " +
  "data-[selected]:bg-primary data-[selected]:text-primary-foreground data-[selected]:font-medium " +
  "data-[disabled]:text-muted-foreground/50 data-[disabled]:data-[hovered]:bg-transparent " +
  "data-[unavailable]:text-muted-foreground/50 data-[unavailable]:line-through data-[unavailable]:data-[hovered]:bg-transparent " +
  "data-[outside-month]:hidden";

function Month({ offset }: { offset: number }) {
  return (
    <CalendarGrid offset={offset === 0 ? undefined : { months: offset }} className="border-separate border-spacing-0.5">
      <CalendarGridHeader>
        {(day) => (
          <CalendarHeaderCell className="size-10 font-medium text-muted-foreground text-xs">
            {day}
          </CalendarHeaderCell>
        )}
      </CalendarGridHeader>
      <CalendarGridBody>
        {(date) => <CalendarCell date={date} className={cell} />}
      </CalendarGridBody>
    </CalendarGrid>
  );
}

/**
 * A month grid for picking a date (`selectionMode="single"`, the default)
 * or several dates (`selectionMode="multiple"`). Values are
 * `@internationalized/date` objects, e.g. `parseDate("2027-06-12")`.
 * Block dates with `minValue` / `maxValue` (out of range) or
 * `isDateUnavailable` (in range but not choosable, shown struck through).
 * Arrow keys move by day, Page Up/Down by month. Replaces @sdfwa/ui's
 * react-day-picker Calendar.
 */
export function Calendar<
  T extends DateValue,
  M extends SelectionMode = "single",
>({ months = 1, className, ...props }: CalendarProps<T, M>) {
  return (
    <RACCalendar
      {...(props as RACCalendarProps<T, M>)}
      visibleDuration={{ months }}
      className={twMerge("w-fit", className)}
    >
      <header className="mb-2 flex items-center gap-2">
        <RACButton slot="previous" className={navButton} aria-label="Previous month">
          <ChevronLeft aria-hidden="true" className="size-4" />
        </RACButton>
        {/*
          The month label is formatted with Intl on the server and again in
          the browser; their ICU data can differ in the spacing around the
          range dash ("June – July"), which React reports as a hydration
          mismatch. The text is equivalent, so let React keep the client's.
        */}
        <Heading
          className="flex-1 text-center font-medium font-sans text-sm"
          suppressHydrationWarning
        />
        <RACButton slot="next" className={navButton} aria-label="Next month">
          <ChevronRight aria-hidden="true" className="size-4" />
        </RACButton>
      </header>
      <div className="flex flex-col gap-6 sm:flex-row">
        {Array.from({ length: months }, (_, i) => (
          <Month key={i} offset={i} />
        ))}
      </div>
    </RACCalendar>
  );
}
