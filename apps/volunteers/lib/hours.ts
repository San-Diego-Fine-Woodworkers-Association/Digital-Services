/** Hours: the estimate from a role's stated time commitment, and month arithmetic. */

const AMOUNT =
	/(\d+(?:\.\d+)?)(?:\s*(?:-|–|to)\s*(\d+(?:\.\d+)?))?\s*\+?\s*(?:hrs?\b|hours?\b|h\b)/i;
const EVERY = /every\s+(\d+)\s+(month|week)/i;

type Fraction = { num: bigint; den: bigint };

/**
 * The prototype worked these out with Python decimals, which round every step to 28 digits. That
 * decides which way a near-half goes ("4.5 hours every 4 weeks" is 4.87, not 4.88), so the steps here
 * round the same way to keep existing estimates unchanged.
 */
const PRECISION = 28;

/** Divides, sending exact halves to the even neighbor. */
function divideHalfEven(num: bigint, den: bigint): bigint {
	const quotient = num / den;
	const twiceRest = (num % den) * 2n;
	const roundUp = twiceRest > den || (twiceRest === den && quotient % 2n === 1n);
	return roundUp ? quotient + 1n : quotient;
}

function toPrecision({ num, den }: Fraction): Fraction {
	if (num === 0n) return { num, den: 1n };
	let places = Math.max(PRECISION + String(den).length - String(num).length, 1);
	if (String((num * 10n ** BigInt(places)) / den).length > PRECISION) places -= 1;
	const scale = 10n ** BigInt(places);
	return { num: divideHalfEven(num * scale, den), den: scale };
}

const whole = (value: number | bigint): Fraction => ({ num: BigInt(value), den: 1n });
const multiply = (a: Fraction, b: Fraction) =>
	toPrecision({ num: a.num * b.num, den: a.den * b.den });
const divide = (a: Fraction, b: Fraction) =>
	toPrecision({ num: a.num * b.den, den: a.den * b.num });

/** How many of each period fit in a month. Checked in order; the first match wins. */
const PERIODS: [pattern: RegExp, perMonth: Fraction][] = [
	[/week|wk/i, divide(whole(52), whole(12))],
	[/month|mo\b|mth/i, whole(1)],
	[/quarter/i, divide(whole(1), whole(3))],
	[/year|yr|annual/i, divide(whole(1), whole(12))],
];
const MONTHS_PER_WEEK = divide(whole(12), whole(52));

function parseDecimal(text: string): Fraction {
	const [integer = "0", decimals = ""] = text.split(".");
	return { num: BigInt(integer + decimals), den: 10n ** BigInt(decimals.length) };
}

function toTwoDecimals({ num, den }: Fraction): string {
	const cents = divideHalfEven(num * 100n, den);
	return `${cents / 100n}.${String(cents % 100n).padStart(2, "0")}`;
}

/**
 * Estimated hours per month, as a decimal string for the `hours_per_month` column:
 * "2-4 hours/ month" gives "3.00" and "1 hr/week" gives "4.33".
 * Null when the text doesn't give hours per period.
 */
export function estimateHoursPerMonth(timeCommitment: string): string | null {
	const match = AMOUNT.exec(timeCommitment);
	if (!match) return null;

	let amount = parseDecimal(match[1]!);
	if (match[2]) {
		const high = parseDecimal(match[2]);
		amount = {
			num: amount.num * high.den + high.num * amount.den,
			den: amount.den * high.den * 2n,
		};
	}

	const rest = timeCommitment.slice(match.index + match[0].length);
	const every = EVERY.exec(rest);
	if (every) {
		const count = whole(BigInt(every[1]!));
		if (count.num === 0n) return null;
		const months = every[2]!.toLowerCase() === "month" ? count : multiply(count, MONTHS_PER_WEEK);
		return toTwoDecimals(divide(amount, months));
	}

	const perMonth = PERIODS.find(([pattern]) => pattern.test(rest))?.[1];
	return perMonth ? toTwoDecimals(multiply(amount, perMonth)) : null;
}

/** First and last `YYYY-MM-DD` dates of a month. `month` is 1 to 12. */
export function monthBounds(year: number, month: number): [first: string, last: string] {
	const iso = (day: number) => new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10);
	const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
	return [iso(1), iso(daysInMonth)];
}

/** The `count` months ending with the one containing `today` (`YYYY-MM-DD`), oldest first. */
export function monthsBack(count: number, today: string): [year: number, month: number][] {
	const [year, month] = today.split("-").map(Number) as [number, number];
	const latest = year * 12 + (month - 1);
	return Array.from({ length: count }, (_, i) => {
		const index = latest - (count - 1 - i);
		return [Math.floor(index / 12), (index % 12) + 1];
	});
}
