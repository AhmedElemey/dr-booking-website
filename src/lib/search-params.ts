/** An id from a query string, kept only when it is a UUID; a truncated or hand-edited one is dropped. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function uuidParam(value: string | undefined) {
  const text = value?.trim();
  return text && UUID.test(text) ? text : undefined;
}
