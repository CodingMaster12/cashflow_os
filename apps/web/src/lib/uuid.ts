/** An id from the browser goes into a URL path, so it has to be an id and nothing else. */
export function uuid(v: unknown): string {
  if (typeof v !== "string" || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v)) throw new Error("Not an id");
  return v;
}
