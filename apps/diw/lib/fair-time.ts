/**
 * Every date and time in this app is a San Diego wall-clock value. Nothing is
 * ever converted to the time zone of the server or the viewer's browser.
 *
 * Slot times live in `timestamp` (without time zone) columns holding the digits
 * the admin typed. Drizzle reads and writes those columns as if they were UTC,
 * so a slot's `Date` carries the wall-clock time in its *UTC* fields: a noon
 * shift is `...T12:00:00.000Z`. It is not a real instant. Always go through the
 * helpers below; use `slotTimeToInstant` when a real instant is needed.
 */
export const FAIR_TIME_ZONE = "America/Los_Angeles";

const LOCALE = "en-US";

/** Combines a `YYYY-MM-DD` date and `HH:mm` time into a slot time for storage. */
export function toSlotTime(date: string, time: string): Date {
	return new Date(`${date}T${time}Z`);
}

/** Formats a stored slot time, e.g. "12:00 PM". */
export function formatSlotTime(slotTime: Date | string): string {
	return new Date(slotTime).toLocaleTimeString(LOCALE, {
		hour: "numeric",
		minute: "2-digit",
		timeZone: "UTC",
	});
}

/** Formats an `HH:mm` value from a time input exactly as it will show once saved. */
export function formatTimeInput(time: string): string {
	return formatSlotTime(toSlotTime("2000-01-01", time));
}

/** Formats a `YYYY-MM-DD` calendar date. */
export function formatFairDate(
	date: string,
	options: Pick<Intl.DateTimeFormatOptions, "weekday" | "year" | "month" | "day">,
): string {
	return new Date(`${date}T00:00:00Z`).toLocaleDateString(LOCALE, {
		...options,
		timeZone: "UTC",
	});
}

/** Every `YYYY-MM-DD` date from start to end, inclusive. */
export function getDatesInRange(startDate: string, endDate: string): string[] {
	if (!startDate || !endDate) return [];
	const dates: string[] = [];
	const current = new Date(`${startDate}T00:00:00Z`);
	const end = new Date(`${endDate}T00:00:00Z`);
	while (current <= end) {
		dates.push(current.toISOString().slice(0, 10));
		current.setUTCDate(current.getUTCDate() + 1);
	}
	return dates;
}

/** Today's `YYYY-MM-DD` date in San Diego. */
export function getFairToday(now: Date = new Date()): string {
	return toWallClock(now).toISOString().slice(0, 10);
}

/** Converts a stored slot time to the real instant it happens, for calendar exports. */
export function slotTimeToInstant(slotTime: Date | string): Date {
	const wallClock = new Date(slotTime).getTime();
	const offsetAt = (instant: number) => toWallClock(new Date(instant)).getTime() - instant;
	// The first pass can read the offset from the wrong side of a DST change; the second settles it.
	const estimate = wallClock - offsetAt(wallClock);
	return new Date(wallClock - offsetAt(estimate));
}

/** San Diego's wall clock at a real instant, carried in the UTC fields of a Date. */
function toWallClock(instant: Date): Date {
	const parts = new Intl.DateTimeFormat(LOCALE, {
		timeZone: FAIR_TIME_ZONE,
		hourCycle: "h23",
		year: "numeric",
		month: "numeric",
		day: "numeric",
		hour: "numeric",
		minute: "numeric",
		second: "numeric",
	}).formatToParts(instant);
	const get = (type: Intl.DateTimeFormatPartTypes) =>
		Number(parts.find((part) => part.type === type)!.value);
	return new Date(
		Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second")),
	);
}
