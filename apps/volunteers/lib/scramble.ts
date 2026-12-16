/**
 * Replaces real people with invented ones, for demo and development copies of real data.
 *
 * Every member gets an invented name and member ID, and role text that mentions them follows the same
 * mapping, so the data stays consistent. The same people, in the same order, with the same seed always
 * give the same result.
 *
 * Free text can't be cleaned perfectly. A first name on its own ("ask Dave") is left alone, and so is
 * anyone who was never passed in. Read the output before sharing it.
 */

const FIRST_NAMES = (
	"Alex Avery Bailey Blake Brook Cameron Casey Charlie Dana Devon Drew Eden Ellis Emery Finley Frankie " +
	"Gray Harley Harper Hayden Indigo Jamie Jesse Jordan Jules Kai Kendall Kit Lane Lee Logan Marley " +
	"Max Micah Morgan Nico Noel Oakley Parker Pat Peyton Quinn Reese Remy Riley River Robin Rory " +
	"Sage Sam Sasha Shay Skyler Sydney Tatum Taylor Terry Toby Tory Val Wren Wynn Zion Arden"
).split(" ");
const LAST_NAMES = (
	"Acacia Alder Ash Aspen Balsa Beech Birch Boxwood Briar Catalpa Cedar Cherry Chestnut Cocobolo Cypress Dogwood " +
	"Ebony Elder Elm Fir Ginkgo Hawthorn Hazel Hemlock Hickory Holly Hornbeam Iroko Juniper Larch Laurel Linden " +
	"Locust Magnolia Mahogany Maple Mulberry Myrtle Oak Olive Osage Padauk Pecan Pine Poplar Redwood Rosewood Rowan " +
	"Sapele Sassafras Sequoia Spruce Sycamore Tamarack Teak Tupelo Walnut Wenge Willow Yew Zebrano Banksia Kauri Jarrah"
).split(" ");

const EMAIL = /[\p{L}\p{N}_.+%'-]+@[\p{L}\p{N}_-]+(?:\.[\p{L}\p{N}_-]+)+/gu;
const PHONE =
	/(?<!\d)(?:(?:\+?1[-.\s]?)?(?:\(\d{3}\)\s*|\d{3}[-.\s]?)\d{3}[-.\s]?\d{4}|\d{3}[-.]\d{4})(?!\d)/g;
const NAME_SUFFIX = /[\s,]+(?:jr|sr|ii|iii|iv)\.?$/i;
/** Shorter surnames, such as "An" or "Do", are also everyday words, so they need a first name beside them. */
const MIN_LONE_SURNAME = 3;

const NOT_AFTER_WORD = "(?<![\\p{L}\\p{N}_])";
const NOT_BEFORE_WORD = "(?![\\p{L}\\p{N}_])";

export type PersonName = { first: string; last: string };

export type ScramblerOptions = {
	seed?: number;
	/** Full names to leave exactly as they are. */
	keep?: string[];
};

/** The members who share a surname. */
type SurnameHolder = { first: string; fake: PersonName };

const words = (name: string) => name.replaceAll('"', " ").split(/\s+/).filter(Boolean);
const toKey = (name: string) => words(name).join(" ").toLowerCase();
const fullName = ({ first, last }: PersonName) => `${first} ${last}`;
const withoutSuffix = (last: string) => last.trim().replace(NAME_SUFFIX, "");
const isCapitalized = (text: string) => /^\p{Lu}/u.test(text);
const escapeRegExp = (text: string) => text.replace(/[\\^$.*+?()[\]{}|/]/g, "\\$&");
/** Longest first, so "Ann Smith-Jones" is tried before "Ann Smith". */
const alternatives = (texts: Iterable<string>) =>
	[...texts]
		.sort((a, b) => b.length - a.length)
		.map((text) => text.split(" ").map(escapeRegExp).join("\\s+"))
		.join("|");

/** Seeded random numbers in [0, 1) (mulberry32). */
function seededRandom(seed: number): () => number {
	let state = seed | 0;
	return () => {
		state = (state + 0x6d2b79f5) | 0;
		let t = Math.imul(state ^ (state >>> 15), 1 | state);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

export class Scrambler {
	private readonly keep: Set<string>;
	private readonly pool: PersonName[];
	private readonly people = new Map<string, PersonName>();
	private readonly surnames = new Map<string, SurnameHolder[]>();
	private readonly memberIds = new Map<string, string>();
	private patterns: { fullNames: RegExp; surnames: RegExp } | null = null;

	/** Pass every real person up front, so that text mentioning any of them can be cleaned. */
	constructor(realPeople: PersonName[], { seed = 1982, keep = [] }: ScramblerOptions = {}) {
		this.keep = new Set(keep.map(toKey));

		// An invented person never borrows a real surname, so any that shows up in the output is a leak.
		const realSurnames = new Set(realPeople.map((p) => toKey(withoutSuffix(p.last))));
		this.pool = LAST_NAMES.filter((last) => !realSurnames.has(last.toLowerCase())).flatMap((last) =>
			FIRST_NAMES.map((first) => ({ first, last })),
		);
		const random = seededRandom(seed);
		for (let i = this.pool.length - 1; i > 0; i--) {
			const j = Math.floor(random() * (i + 1));
			[this.pool[i], this.pool[j]] = [this.pool[j]!, this.pool[i]!];
		}

		for (const person of realPeople) this.person(person.first, person.last);
	}

	/** The invented name for a member. Kept names come back unchanged. */
	person(first: string, last: string): PersonName {
		// `Robert "Bob"` Smith can appear in text as Robert Smith, Bob Smith or Robert Bob Smith.
		const keys = new Set(
			[first, ...words(first)].flatMap((f) => [
				toKey(`${f} ${last}`),
				toKey(`${f} ${withoutSuffix(last)}`),
			]),
		);
		if ([...keys].some((key) => this.keep.has(key))) return { first, last };

		const known = [...keys].map((key) => this.people.get(key)).find(Boolean);
		if (known && [...keys].every((key) => this.people.has(key))) return known;

		const fake = known ?? this.nextFake();
		for (const key of keys) if (!this.people.has(key)) this.people.set(key, fake);
		const surname = toKey(withoutSuffix(last));
		if (surname && toKey(first)) {
			const holders = this.surnames.get(surname) ?? [];
			this.surnames.set(surname, [...holders, { first: toKey(first), fake }]);
		}
		this.patterns = null;
		return fake;
	}

	/** The invented full name for a name typed as one string, such as a supervisor's. */
	name(full: string): string {
		const key = toKey(full);
		if (!key || this.keep.has(key)) return full.trim();
		let fake = this.people.get(key);
		if (!fake) {
			fake = this.nextFake();
			this.people.set(key, fake);
			this.patterns = null;
		}
		return fullName(fake);
	}

	/** The invented member ID for a real one. */
	memberId(realId: string): string {
		let id = this.memberIds.get(realId);
		if (!id) {
			id = String(100001 + this.memberIds.size);
			this.memberIds.set(realId, id);
		}
		return id;
	}

	/** Replaces every known person's name, and every e-mail address and phone number, in free text. */
	text(value: string): string {
		this.patterns ??= this.buildPatterns();

		// Full names are set aside under markers first. Otherwise a kept "Pat Smith" would lose its
		// surname to the second pass when some other Smith is being replaced.
		const setAside: string[] = [];
		const marked = value
			.replace(/[]/g, "")
			.replace(EMAIL, "volunteer@example.org")
			.replace(PHONE, "555-0100")
			.replace(this.patterns.fullNames, (match) => {
				const key = toKey(match);
				const lastNameFirst = toKey(match.split(",").reverse().join(" "));
				const fake = this.people.get(key) ?? this.people.get(lastNameFirst);
				setAside.push(this.keep.has(key) || !fake ? match : fullName(fake));
				return `${setAside.length - 1}`;
			});

		return marked
			.replace(this.patterns.surnames, (match, before: string | undefined, last: string) =>
				this.replaceSurname(match, before, last),
			)
			.replace(/(\d+)/g, (_, index) => setAside[Number(index)]!);
	}

	/** "Dave Hubbard" is David Hubbard shortened; a lone "Hubbard" is whichever Hubbard came first. */
	private replaceSurname(match: string, before: string | undefined, last: string): string {
		// Many surnames, such as Wood or Carpenter, are also plain words, so only capitalized ones count.
		if (!isCapitalized(last)) return match;
		const holders = this.surnames.get(toKey(last))!;
		if (before && isCapitalized(before)) {
			const initial = before[0]!.toLowerCase();
			const person = holders.find((holder) => holder.first.startsWith(initial));
			if (person) return fullName(person.fake);
		}
		if (last.length < MIN_LONE_SURNAME) return match;
		// The word before can be another surname: "the Lopez Hubbard shift".
		const lead = before && isCapitalized(before) ? this.surnames.get(toKey(before)) : undefined;
		return `${lead ? `${lead[0]!.fake.last} ` : (before ?? "")}${holders[0]!.fake.last}`;
	}

	private buildPatterns() {
		const names = new Set([...this.keep, ...this.people.keys()]);
		for (const [surname, holders] of this.surnames) {
			for (const { first } of holders) {
				for (const f of [first, ...first.split(" ")]) names.add(`${surname}, ${f}`);
			}
		}
		const never = "(?!)";
		return {
			fullNames: new RegExp(
				`${NOT_AFTER_WORD}(?:${alternatives(names) || never})${NOT_BEFORE_WORD}`,
				"giu",
			),
			surnames: new RegExp(
				`${NOT_AFTER_WORD}(\\p{L}{1,8}\\.?\\s+)?(${alternatives(this.surnames.keys()) || never})${NOT_BEFORE_WORD}`,
				"giu",
			),
		};
	}

	private nextFake(): PersonName {
		for (let fake = this.pool.pop(); fake; fake = this.pool.pop()) {
			if (!this.keep.has(toKey(fullName(fake)))) return fake;
		}
		throw new Error("Ran out of invented names.");
	}
}
