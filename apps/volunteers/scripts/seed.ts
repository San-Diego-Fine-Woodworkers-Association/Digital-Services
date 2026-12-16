/**
 * Fills a local, empty database with invented roles and volunteers.
 *
 *     bun run db:migrate && bun run db:seed
 *
 * Everything here is made up. This app doesn't store names, so volunteers are only member IDs, in the
 * same 100001+ range that the scrambler gives out.
 */
import { db, assignmentTable, hoursEntryTable, memberInterestTable, memberSkillTable, roleInterestTable, roleSkillTable, roleTable, skillTable } from "@/lib/db";
import { suggestCategory } from "@/lib/grouping";
import { estimateHoursPerMonth } from "@/lib/hours";
import { STARTING_SKILLS, suggestSkills } from "@/lib/skills";

type SeedRole = {
	title: string;
	description: string;
	timeCommitment: string;
	/** Title of the supervising role. It has to come earlier in the list. */
	parent?: string;
	seatsWanted?: number;
	recruiting?: boolean;
	autoApproveHours?: boolean;
	/** How many invented members hold it. */
	holders: number;
};

const ROLES: SeedRole[] = [
	{ title: "Volunteer Director", description: "Oversees every volunteer area.", timeCommitment: "10 hours/week", holders: 1 },
	{ title: "Education Director", description: "Plans classes and looks after instructors.", timeCommitment: "8 hours/week", parent: "Volunteer Director", holders: 1 },
	{ title: "Shop Operations Manager", description: "Keeps the shop running day to day.", timeCommitment: "8 hours/week", parent: "Volunteer Director", holders: 2 },
	{ title: "TA Turning", description: "Helps the instructor in lathe classes.", timeCommitment: "2-4 hours/month", parent: "Education Director", seatsWanted: 4, holders: 2 },
	{ title: "TA Joinery", description: "Helps the instructor in hand tool classes.", timeCommitment: "4 hours/month", parent: "Education Director", seatsWanted: 2, holders: 2 },
	{ title: "Mentor Coordinator", description: "Pairs new members with mentors.", timeCommitment: "1 hr/week", parent: "Education Director", recruiting: true, holders: 1 },
	{ title: "Shift Supervisor", description: "Opens the shop and keeps it safe during a shift.", timeCommitment: "4 hours every 2 weeks", parent: "Shop Operations Manager", seatsWanted: 8, autoApproveHours: true, holders: 6 },
	{ title: "HOST", description: "Welcomes members at the front desk.", timeCommitment: "4 hours/month", parent: "Shift Supervisor", seatsWanted: 10, autoApproveHours: true, holders: 7 },
	{ title: "Area Steward - Lathes", description: "Keeps the turning area tidy and stocked.", timeCommitment: "3 hours/month", parent: "Shop Operations Manager", holders: 1 },
	{ title: "Bandsaw Tool Lead", description: "Maintains the bandsaws and changes blades.", timeCommitment: "Variable, on call as needed", parent: "Shop Operations Manager", holders: 0 },
	{ title: "Newsletter Editor", description: "Edits the monthly newsletter and its photos.", timeCommitment: "6 hours/month", parent: "Volunteer Director", holders: 1 },
	{ title: "CNC SIG Leader", description: "Runs the monthly CNC meeting.", timeCommitment: "10 hours per quarter", parent: "Education Director", seatsWanted: 0, holders: 1 },
];

const MEMBER_COUNT = 20;
const memberId = (index: number) => String(100001 + (index % MEMBER_COUNT));
const pick = <T>(items: T[], index: number) => items[index % items.length]!;

function checkDatabaseIsLocal() {
	const { hostname } = new URL(process.env.DATABASE_CONNECTION_STRING ?? "postgres://unset");
	if (!["localhost", "127.0.0.1", "[::1]"].includes(hostname)) {
		throw new Error(`Refusing to seed "${hostname}": this is only for a local database.`);
	}
}

async function seed() {
	checkDatabaseIsLocal();

	return db.transaction(async (tx) => {
		if ((await tx.$count(roleTable)) > 0 || (await tx.$count(skillTable)) > 0) {
			throw new Error("This database already has data. Seed an empty one.");
		}

		const skills = await tx
			.insert(skillTable)
			.values(STARTING_SKILLS.map((name) => ({ name })))
			.returning();
		const skillIds = new Map(skills.map((s) => [s.name, s.id]));

		const roleIds = new Map<string, string>();
		const assignments: (typeof assignmentTable.$inferInsert)[] = [];
		for (const { parent, holders, ...role } of ROLES) {
			const [{ id } = { id: "" }] = await tx
				.insert(roleTable)
				.values({
					...role,
					category: suggestCategory(role.title),
					hoursPerMonth: estimateHoursPerMonth(role.timeCommitment),
					parentRoleId: parent ? roleIds.get(parent)! : null,
				})
				.returning({ id: roleTable.id });
			roleIds.set(role.title, id);

			const called = suggestSkills(role.title, role.description);
			if (called.length > 0) {
				await tx
					.insert(roleSkillTable)
					.values(called.map((name) => ({ roleId: id, skillId: skillIds.get(name)! })));
			}
			for (let i = 0; i < holders; i++) {
				assignments.push({ roleId: id, memberId: memberId(assignments.length), startDate: "2026-01-15" });
			}
		}
		// Someone who stepped down, so there's history to show.
		assignments.push({
			roleId: roleIds.get("Bandsaw Tool Lead")!,
			memberId: memberId(3),
			startDate: "2025-02-01",
			endDate: "2026-03-31",
		});
		await tx.insert(assignmentTable).values(assignments);

		const members = Array.from({ length: MEMBER_COUNT }, (_, i) => i);
		await tx.insert(memberSkillTable).values(
			members.flatMap((i) => [
				{ memberId: memberId(i), skillId: pick(skills, i).id },
				{ memberId: memberId(i), skillId: pick(skills, i + 7).id },
			]),
		);
		await tx
			.insert(memberInterestTable)
			.values(members.map((i) => ({ memberId: memberId(i), skillId: pick(skills, i + 3).id })));

		await tx.insert(roleInterestTable).values([
			{ roleId: roleIds.get("TA Turning")!, memberId: memberId(15), message: "I turn bowls most weekends." },
			{ roleId: null, memberId: memberId(16), message: "Happy to help wherever needed." },
			{ roleId: roleIds.get("HOST")!, memberId: memberId(17), status: "contacted", handlerNotes: "Left a message." },
		]);

		const decided = { decidedBy: "seed-staff-user", decidedAt: new Date("2026-06-20T17:00:00Z") };
		await tx.insert(hoursEntryTable).values([
			...assignments.slice(0, 12).map((a, i) => ({
				memberId: a.memberId,
				roleId: a.roleId,
				dateWorked: `2026-06-${String(i + 1).padStart(2, "0")}`,
				hours: String(1 + (i % 4)),
				status: "approved" as const,
				...decided,
			})),
			{ memberId: memberId(2), roleId: null, dateWorked: "2026-06-14", hours: "2.50", note: "Helped at the open house." },
			{ memberId: memberId(5), roleId: roleIds.get("TA Turning")!, dateWorked: "2026-06-15", hours: "20", status: "rejected" as const, ...decided },
		]);

		return { roles: ROLES.length, assignments: assignments.length, members: MEMBER_COUNT };
	});
}

try {
	const { roles, assignments, members } = await seed();
	console.log(`Seeded ${roles} roles and ${assignments} assignments for ${members} invented members.`);
} finally {
	await db.$client.end();
}
