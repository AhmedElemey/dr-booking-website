// Which session a sign-in asks for. The website is a patient surface: its sign-in always asks for a
// patient session, so a doctor's number that signs in here is an ordinary patient, never a clinic
// user (dr-booking-backend#290, CS0). The API keeps the kind in the token and on the refresh token.

/** The optional field `POST /auth/otp/verify` reads. Absent means today's behaviour, unchanged. */
export const PATIENT_SESSION_FIELD = "session";

export const PATIENT_SESSION = "patient";

/**
 * Adds the patient-session field to an OTP verify body, replacing any value a caller sent: a browser
 * cannot ask the website's own proxy for a staff session.
 *
 * A body that is not a JSON object is forwarded untouched, so the API answers its own validation
 * error instead of the proxy inventing one.
 */
export function withPatientSession(body: string): string {
  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch {
    return body;
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return body;
  return JSON.stringify({
    ...(parsed as Record<string, unknown>),
    [PATIENT_SESSION_FIELD]: PATIENT_SESSION,
  });
}
