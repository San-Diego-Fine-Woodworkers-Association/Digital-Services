import "dotenv/config";
import { drizzle } from "drizzle-orm/node-postgres";

import * as schema from "./db/schema";

export const db = drizzle(process.env.DATABASE_CONNECTION_STRING!, { schema });
export {
	assignmentTable,
	auditEventTable,
	hoursEntryTable,
	memberInterestTable,
	memberSkillTable,
	roleInterestTable,
	roleSkillTable,
	roleTable,
	skillTable,
} from "./db/schema";
