// The rules a patient's full name follows, in one place so every field that sets it
// (the booking confirm step and the account settings page) agrees with the API.

/** Longest full name the API accepts (UpdateMeDto: 200 characters). */
export const MAX_NAME_LENGTH = 200;

/** Shortest full name the app accepts, so the website refuses what the app refuses. */
export const MIN_NAME_LENGTH = 2;

/**
 * Whether a name is a number rather than a person's name: nothing but digits (Latin or
 * Arabic-Indic) with spaces and punctuation around them, and at least one digit. The app refuses
 * these where the name is typed (`nameIsOnlyDigits` in the mobile family domain), and so does the
 * API, so the website refuses the same ones with the same sentence.
 */
const DIGITS_AND_PUNCTUATION = /^[0-9\u0660-\u0669\u06F0-\u06F9\s\-+()./]+$/;
const ANY_DIGIT = /[0-9\u0660-\u0669\u06F0-\u06F9]/;

export function nameIsOnlyDigits(name: string): boolean {
  const trimmed = name.trim();
  return DIGITS_AND_PUNCTUATION.test(trimmed) && ANY_DIGIT.test(trimmed);
}
