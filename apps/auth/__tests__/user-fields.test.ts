import { describe, expect, test } from "bun:test";
import { parseUserInput } from "better-auth/db";

import { USER_ADDITIONAL_FIELDS } from "@/lib/auth/user-fields";

// Better-Auth's POST /api/auth/update-user feeds the request body through
// parseUserInput(..., "update"). These tests pin that a signed-in user cannot
// grant themselves claims, groups, a member id or a linked member that way.
const options = { user: { additionalFields: USER_ADDITIONAL_FIELDS } };

describe("user additional fields are server-only", () => {
  test("every declared field is input: false", () => {
    for (const [name, field] of Object.entries(USER_ADDITIONAL_FIELDS)) {
      expect({ name, input: field.input }).toEqual({ name, input: false });
    }
  });

  test.each(Object.keys(USER_ADDITIONAL_FIELDS))(
    "update-user rejects a client-supplied %s",
    (key) => {
      expect(() =>
        parseUserInput(options as never, { [key]: "attacker-value" }, "update"),
      ).toThrow();
    },
  );

  test("name (a core field) is still accepted, unaffected", () => {
    expect(parseUserInput(options as never, {}, "update")).toEqual({});
  });
});
