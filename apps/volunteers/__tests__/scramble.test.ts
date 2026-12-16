import { describe, expect, test } from "bun:test";

import { Scrambler } from "@/lib/scramble";

// Every "real" person here is invented for the test.
const PEOPLE = [
	{ first: "David", last: "Hubbard" },
	{ first: 'Robert "Bob"', last: "Quigley" },
	{ first: "Jane", last: "Smith" },
	{ first: "Pat", last: "Smith" },
	{ first: "Wesley", last: "Berneberg" },
	{ first: "Maria", last: "de la Cruz" },
	{ first: "Ann", last: "Smith-Jones" },
	{ first: "José", last: "Núñez" },
	{ first: "Carl", last: "Wood" },
	{ first: "Olga", last: "Ash" }, // also on the list of invented surnames
	{ first: "John", last: "Lopez, Jr." },
	{ first: "Wei", last: "Li" },
	{ first: "Fiona", last: "O'Brien" },
	{ first: "Ewan", last: "McDonald" },
];
const KEEP = ["Pat Smith"];

const REAL_SURNAMES = [
	"Hubbard", "Quigley", "Berneberg", "Cruz", "Jones", "Núñez", "Wood", "Ash", "Lopez", "Li", "O'Brien",
	"McDonald", "Smith",
];

const scrambler = (seed?: number) => new Scrambler(PEOPLE, { seed, keep: KEEP });

/** Real surnames still present as whole words, once kept names are taken out. */
function leakedSurnames(text: string): string[] {
	const rest = KEEP.reduce((t, name) => t.replaceAll(name, ""), text);
	return REAL_SURNAMES.filter((name) =>
		new RegExp(`(?<![\\p{L}\\p{N}])${name}(?![\\p{L}\\p{N}])`, "iu").test(rest),
	);
}

/** Everything one run produces, to compare whole runs. */
function run(seed?: number) {
	const s = scrambler(seed);
	return {
		people: PEOPLE.map((p) => s.person(p.first, p.last)),
		supervisor: s.name("Zelda Outsider"),
		ids: ["9001", "77", "9001"].map((id) => s.memberId(id)),
		text: s.text("David Hubbard and Zelda Outsider run it; ask Jane Smith."),
	};
}

describe("the same seed", () => {
	test("always gives the same people", () => {
		expect(run(5)).toEqual(run(5));
		expect(run()).toEqual(run());
	});

	test("differs from another seed", () => {
		expect(run(5).people).not.toEqual(run(6).people);
	});
});

test("kept names survive everywhere", () => {
	const s = scrambler();
	expect(s.person("Pat", "Smith")).toEqual({ first: "Pat", last: "Smith" });
	expect(s.name("Pat Smith")).toBe("Pat Smith");
	expect(s.text("Ask Pat Smith. PAT SMITH knows Jane Smith.")).toStartWith(
		"Ask Pat Smith. PAT SMITH knows ",
	);
});

test("no invented person has a real name", () => {
	for (let seed = 0; seed < 50; seed++) {
		const s = scrambler(seed);
		const invented = PEOPLE.filter((p) => !KEEP.includes(`${p.first} ${p.last}`)).map((p) => {
			const fake = s.person(p.first, p.last);
			return `${fake.first} ${fake.last}`;
		});
		expect(invented.flatMap(leakedSurnames)).toEqual([]);
		expect(new Set(invented).size).toBe(invented.length);
	}
});

test.each([
	"Contact David Hubbard for access.",
	"DAVID HUBBARD, david  hubbard and David\nHubbard",
	"Hubbard, David",
	"David Hubbard's jigs (see Hubbard)",
	"Dave Hubbard", // shortened
	"Bill Hubbard", // a nickname nothing like the real first name
	"David R. Hubbard, D. Hubbard, Mr. Hubbard",
	'Robert "Bob" Quigley, Bob Quigley, Robert Quigley, Quigley, Bob',
	"Jane Smith, with Smith and SMITH",
	"Ann Smith-Jones",
	"Maria de la Cruz",
	"José Núñez, NÚÑEZ",
	"Carl Wood",
	"Olga Ash",
	"John Lopez, Jr. and John Lopez and John Lopez Jr.",
	"the Lopez Hubbard shift",
	"Wei Li",
	"Fiona O'Brien",
	"Ewan McDonald or Mcdonald",
	"Pat Smith works with Wesley Berneberg/Wes Berneberg",
])("no real name survives in: %s", (text) => {
	for (const seed of [1, 2, 3]) expect(leakedSurnames(scrambler(seed).text(text))).toEqual([]);
});

test("mentions in text match the person's invented name", () => {
	const s = scrambler();
	const { first, last } = s.person("David", "Hubbard");
	expect(s.text("Dave Hubbard or Hubbard, David")).toBe(`${first} ${last} or ${first} ${last}`);
	expect(s.text("Zelda Outsider")).toBe("Zelda Outsider");
	const supervisor = s.name("Zelda Outsider");
	expect(s.text("Zelda Outsider")).toBe(supervisor);
});

test("no e-mail address or phone number survives", () => {
	const emails = [
		"dave@example.com", "d.hubbard+shop@mail.example.co.uk", "someone@sdfwa.org", "O'BRIEN@EXAMPLE.COM",
	];
	const phones = [
		"619-555-1234", "(619) 555-1234", "(619)555-1234", "619.555.1234", "619 555 1234", "6195551234",
		"+1 619 555 1234", "1-619-555-1234", "555-1234",
	];
	const s = scrambler();
	for (const email of emails) {
		expect(s.text(`Write to <${email}>, please.`)).toBe("Write to <volunteer@example.org>, please.");
	}
	for (const phone of phones) {
		expect(s.text(`Call ${phone}, or text.`)).toBe("Call 555-0100, or text.");
	}
});

test("ordinary words, numbers and dates are left alone", () => {
	const text =
		"An instructor cuts wood and ash on 2026-12-16, 2025-2026, for 2-4 hours. Role R042, $1200, 12345.";
	expect(scrambler().text(text)).toBe(text);
});

test("member IDs are replaced consistently and never reused", () => {
	const s = scrambler();
	const ids = ["9001", "77", "512"].map((id) => s.memberId(id));
	expect(new Set(ids).size).toBe(3);
	expect(s.memberId("77")).toBe(ids[1]!);
});

test("running out of invented names is an error, not a repeat", () => {
	const crowd = Array.from({ length: 5000 }, (_, i) => ({ first: `Real${i}`, last: `Person${i}` }));
	expect(() => new Scrambler(crowd)).toThrow("Ran out of invented names.");
});
