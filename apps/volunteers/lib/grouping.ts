/**
 * Suggests a role's category from its title. Rules are checked in order and the
 * first match wins. Only a suggestion: a category chosen by hand is kept.
 */
export const OTHER_CATEGORY = "Other";

const RULES: [category: string, pattern: RegExp][] = [
	["Area Stewards", /^area steward/],
	["Special Interest Groups", /\bsig\b/],
	["Instructors & Teaching Assistants", /^instructor|\bta\b|mentor coordinator/],
	["Tool Leads & Equipment Maintenance", /tool lead|maint|mortise jig|blast gate/],
	["Education Administration", /^education|class promotion|proclass|reference manual/],
	[
		"Events & Community",
		/eye opener|holiday gift|^hgs\b|community|general meeting|special projects|online fulfillment/,
	],
	["Cleaning & Recycling", /clean|recycl/],
	["HOST, Safety & Shop Supervision", /\bhost\b|safety|shift supervisor|badge|volunteer shift/],
	["Membership & Volunteer Coordination", /member|volunteer|admissions|provisional/],
	[
		"Marketing & Communications",
		/marketing|social media|newsletter|graphic|photograph|video|web manager|seo|email|mailing list|bulletin|promoting|media|sponsor relations|event calendar/,
	],
	[
		"Administration & Shop Operations",
		/admin|financier|legal|librar|mail handling|lost and found|label|shop log|shop assignments|consumables|where is it|shop projects|shop admin/,
	],
	["IT & Digital Tools", /\bit\b|digital|automation|robot|inventory system|\bav\b/],
];

export const CATEGORIES = [...RULES.map(([category]) => category), OTHER_CATEGORY];

export function suggestCategory(title: string): string {
	const lowered = title.toLowerCase();
	return RULES.find(([, pattern]) => pattern.test(lowered))?.[0] ?? OTHER_CATEGORY;
}
