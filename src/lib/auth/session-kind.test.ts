import { describe, expect, it } from "vitest";

import { PATIENT_SESSION, PATIENT_SESSION_FIELD, withPatientSession } from "./session-kind";

function parsed(body: string) {
  return JSON.parse(body) as Record<string, unknown>;
}

describe("withPatientSession", () => {
  it("asks for a patient session on a body that does not name one", () => {
    const body = withPatientSession(JSON.stringify({ phone: "+201012345678", code: "123456" }));

    expect(parsed(body)).toEqual({
      phone: "+201012345678",
      code: "123456",
      [PATIENT_SESSION_FIELD]: PATIENT_SESSION,
    });
  });

  it("replaces a value the caller chose, so the site never asks for a staff session", () => {
    const body = withPatientSession(JSON.stringify({ phone: "+201012345678", [PATIENT_SESSION_FIELD]: "staff" }));

    expect(parsed(body)[PATIENT_SESSION_FIELD]).toBe(PATIENT_SESSION);
  });

  it("leaves a body that is not a JSON object to the API", () => {
    expect(withPatientSession("not json")).toBe("not json");
    expect(withPatientSession("[]")).toBe("[]");
    expect(withPatientSession("null")).toBe("null");
  });
});
