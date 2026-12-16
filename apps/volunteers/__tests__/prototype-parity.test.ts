/**
 * Checks the ported logic against results recorded from the Django prototype.
 * `fixtures/generate.py` explains how to record them again. Every input is invented.
 */
import { expect, test } from "bun:test";

import { CATEGORIES, suggestCategory } from "@/lib/grouping";
import { estimateHoursPerMonth, monthBounds, monthsBack } from "@/lib/hours";
import { type Candidate, rankCandidates, STARTING_SKILLS, suggestSkills } from "@/lib/skills";

type RankingCase = {
	wanted: string[];
	holders: string[];
	members: (Candidate & { current: boolean })[];
	limit: number | null;
	expected: { memberId: string; has: string[]; likes: string[]; score: number; activeRoles: number }[];
};

const recorded: {
	groups: string[];
	grouping: [title: string, category: string][];
	estimates: [timeCommitment: string, hours: string | null][];
	monthBounds: [year: number, month: number, first: string, last: string][];
	monthsBack: [count: number, today: string, months: [number, number][]][];
	skillNames: string[];
	skills: [texts: [string | null, string | null], skills: string[]][];
	ranking: RankingCase[];
} = await Bun.file(new URL("./fixtures/prototype.json", import.meta.url)).json();

test("categories and the starting skills are the same lists", () => {
	expect(CATEGORIES).toEqual(recorded.groups);
	expect([...STARTING_SKILLS]).toEqual(recorded.skillNames as typeof STARTING_SKILLS[number][]);
});

test("titles get the same category", () => {
	expect(recorded.grouping.map(([title]) => [title, suggestCategory(title)])).toEqual(
		recorded.grouping,
	);
});

test("every category has a recorded example", () => {
	expect(new Set(recorded.grouping.map(([, category]) => category))).toEqual(new Set(CATEGORIES));
});

test("time commitments give the same hours per month", () => {
	expect(recorded.estimates.map(([text]) => [text, estimateHoursPerMonth(text)])).toEqual(
		recorded.estimates,
	);
});

test("month arithmetic is the same", () => {
	for (const [year, month, first, last] of recorded.monthBounds) {
		expect(monthBounds(year, month)).toEqual([first, last]);
	}
	for (const [count, today, months] of recorded.monthsBack) {
		expect(monthsBack(count, today)).toEqual(months);
	}
});

test("roles get the same suggested skills", () => {
	for (const [[title, description], skills] of recorded.skills) {
		expect([title, description, suggestSkills(title ?? "", description ?? "")]).toEqual([
			title,
			description,
			skills,
		]);
	}
});

test("members are ranked the same for a role", () => {
	for (const { wanted, holders, members, limit, expected } of recorded.ranking) {
		const eligible = members.filter((m) => m.current && !holders.includes(m.memberId));
		const ranked = rankCandidates(wanted, eligible).slice(0, limit ?? undefined);
		expect(
			ranked.map(({ memberId, has, likes, score, activeRoles }) => ({
				memberId,
				has,
				likes,
				score,
				activeRoles,
			})),
		).toEqual(expected);
	}
});

test("a repeat of every 0 weeks gives no estimate instead of dividing by zero", () => {
	expect(estimateHoursPerMonth("2 hours every 0 weeks")).toBeNull();
});
