/** Skills: the starting list, which skills a role calls for, and ranking members for a role. */

export const STARTING_SKILLS = [
	"Table saw", "Router", "Lathe / turning", "CNC", "Laser", "Hand tools", "Sharpening", "Finishing",
	"Machine maintenance", "Dust collection", "Building / carpentry", "Teaching / instructing", "Safety",
	"Writing / editing", "Photography", "Video / AV", "Graphic design", "Marketing / social media",
	"IT / web / data", "Event planning", "Hospitality / member relations", "Cleaning / organizing",
	"Finance / bookkeeping", "Legal", "Leadership / coordination",
] as const;

const RULES: [skill: (typeof STARTING_SKILLS)[number], pattern: RegExp][] = [
	["Table saw", /table ?saw|sled/],
	["Router", /router/],
	["Lathe / turning", /lathe|turning/],
	["CNC", /\bcnc\b|shapeoko|vcarve/],
	["Laser", /laser/],
	["Hand tools", /hand tool|hand plane|chisel/],
	["Sharpening", /sharpen/],
	["Finishing", /finishing|spray booth/],
	[
		"Machine maintenance",
		/maint|repair|tool lead|blast gate|mortise|bandsaw|jointer|planer|sander|drill/,
	],
	["Dust collection", /dust/],
	["Building / carpentry", /\bbuild|shop projects|workbench|work benches|cabinet|jigs/],
	[
		"Teaching / instructing",
		/instructor|\bta\b|teach|mentor|education|class\b|classes|training/,
	],
	["Safety", /safety|first aid|\bhost\b|fire extinguisher|shift supervisor/],
	["Writing / editing", /newsletter|writer|editor|manual|bulletin|documentation|draft/],
	["Photography", /photo/],
	["Video / AV", /video|\bav\b|audio/],
	["Graphic design", /graphic|layout|\bsigns?\b|label/],
	["Marketing / social media", /social media|marketing|promot|\bseo\b|publicity/],
	[
		"IT / web / data",
		/\bweb|\bit\b|digital|automation|robot|proclass|database|inventory system|email list|mailing list/,
	],
	[
		"Event planning",
		/\bevents?\b|eye opener|holiday|gift sale|general meeting|\bhgs\b/,
	],
	[
		"Hospitality / member relations",
		/greet|welcome|hostess|member|admission|sponsor|volunteer/,
	],
	["Cleaning / organizing", /clean|recycl|steward|organiz|storage|tidy/],
	["Finance / bookkeeping", /financ|budget|treasur|bookkeep/],
	["Legal", /legal/],
	[
		"Leadership / coordination",
		/director|manager|coordinator|\blead(er)?\b|supervisor|chair|oversee/,
	],
];

/** Names of the starting skills that a role's title and description suggest. */
export function suggestSkills(title: string, description: string): string[] {
	const lowered = `${title} ${description}`.toLowerCase();
	return RULES.filter(([, pattern]) => pattern.test(lowered)).map(([skill]) => skill);
}

export type Candidate = {
	memberId: string;
	/** Display name, looked up from auth. Only used to order members who are otherwise tied. */
	name: string;
	/** Names of the skills the member has. */
	skills: string[];
	/** Names of the skills the member would like to use or learn. */
	interests: string[];
	/** How many roles the member holds now. */
	activeRoles: number;
};

export type RankedCandidate = Candidate & {
	/** The role's skills that the member has. */
	has: string[];
	/** The role's skills that the member is interested in. */
	likes: string[];
	score: number;
};

/** Code point order, so results don't depend on the server's locale. */
const compareText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/**
 * Ranks members for a role: 2 points for each skill it calls for that they have, 1 for each they're
 * interested in. Ties go to whoever holds fewer roles, then by name. Members who match nothing are
 * left out. Pass only current members who don't already hold the role.
 */
export function rankCandidates(roleSkills: string[], candidates: Candidate[]): RankedCandidate[] {
	const wanted = new Set(roleSkills);
	return candidates
		.map((candidate) => {
			const has = candidate.skills.filter((s) => wanted.has(s)).sort(compareText);
			const likes = candidate.interests.filter((s) => wanted.has(s)).sort(compareText);
			return { ...candidate, has, likes, score: 2 * has.length + likes.length };
		})
		.filter((candidate) => candidate.score > 0)
		.sort(
			(a, b) =>
				b.score - a.score || a.activeRoles - b.activeRoles || compareText(a.name, b.name),
		);
}
