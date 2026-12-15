// The rules a patient's full name follows, in one place so every field that sets it
// (the booking confirm step and the account settings page) agrees with the API.

/** Longest full name the API accepts (UpdateMeDto: 200 characters). */
export const MAX_NAME_LENGTH = 200;

/** Shortest full name the app accepts, so the website refuses what the app refuses. */
export const MIN_NAME_LENGTH = 2;
