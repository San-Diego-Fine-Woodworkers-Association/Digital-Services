/* eslint-disable turbo/no-undeclared-env-vars -- TZ is set here to prove it has no effect */
import { afterAll, describe, expect, test } from "bun:test";

import { getGoogleCalendarUrl } from "@/lib/calendar-links";
import {
	formatFairDate,
	formatSlotTime,
	formatTimeInput,
	getDatesInRange,
	getFairToday,
	slotTimeToInstant,
	toSlotTime,
} from "@/lib/fair-time";

// ICU separates the time and AM/PM with a narrow no-break space.
const plain = (s: string) => s.replace(/\s/g, " ");

const originalTZ = process.env.TZ;
afterAll(() => {
	if (originalTZ === undefined) delete process.env.TZ;
	else process.env.TZ = originalTZ;
});

describe.each(["UTC", "America/Los_Angeles", "Europe/Berlin", "Pacific/Auckland", "Pacific/Pago_Pago"])(
	"with the runtime in %s",
	(tz) => {
		const inZone = <T>(fn: () => T): T => {
			process.env.TZ = tz;
			return fn();
		};

		test("a slot reads back as the time the admin typed", () => {
			inZone(() => {
				const saved = toSlotTime("2026-06-15", "12:00");
				expect(saved.toISOString()).toBe("2026-06-15T12:00:00.000Z");
				expect(plain(formatSlotTime(saved))).toBe("12:00 PM");
				expect(plain(formatSlotTime(saved.toISOString()))).toBe("12:00 PM");
				expect(plain(formatTimeInput("14:00"))).toBe("2:00 PM");
			});
		});

		test("calendar dates do not shift by a day", () => {
			inZone(() => {
				expect(formatFairDate("2026-06-15", { weekday: "long", month: "long", day: "numeric" })).toBe(
					"Monday, June 15",
				);
				expect(getDatesInRange("2026-06-29", "2026-07-01")).toEqual([
					"2026-06-29",
					"2026-06-30",
					"2026-07-01",
				]);
			});
		});

		test("today is San Diego's date", () => {
			inZone(() => {
				expect(getFairToday(new Date("2026-06-16T06:59:00Z"))).toBe("2026-06-15");
				expect(getFairToday(new Date("2026-06-16T07:00:00Z"))).toBe("2026-06-16");
			});
		});

		test("calendar links carry the real instant", () => {
			inZone(() => {
				const url = getGoogleCalendarUrl({
					title: "Shift",
					date: "2026-06-15",
					startTime: toSlotTime("2026-06-15", "12:00"),
					endTime: toSlotTime("2026-06-15", "14:00"),
				});
				expect(new URL(url).searchParams.get("dates")).toBe("20260615T190000Z/20260615T210000Z");
			});
		});
	},
);

test("slotTimeToInstant follows daylight saving time", () => {
	const instant = (date: string, time: string) =>
		slotTimeToInstant(toSlotTime(date, time)).toISOString();
	expect(instant("2026-01-15", "12:00")).toBe("2026-01-15T20:00:00.000Z");
	// Clocks spring forward at 2 AM on March 8 and fall back at 2 AM on November 1.
	expect(instant("2026-03-08", "01:30")).toBe("2026-03-08T09:30:00.000Z");
	expect(instant("2026-03-08", "03:30")).toBe("2026-03-08T10:30:00.000Z");
	expect(instant("2026-11-01", "00:30")).toBe("2026-11-01T07:30:00.000Z");
	expect(instant("2026-11-01", "02:30")).toBe("2026-11-01T10:30:00.000Z");
});

test("getDatesInRange is empty when a bound is missing", () => {
	expect(getDatesInRange("", "2026-06-15")).toEqual([]);
});
