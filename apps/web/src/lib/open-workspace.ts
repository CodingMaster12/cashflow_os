import "server-only";
import { cookies } from "next/headers";
import { cookieOptions } from "./cookies";
import { uuid } from "./uuid";

/** Remembers which workspace this browser has open. The API still checks membership on every request. */
export async function openWorkspace(id: string) {
  (await cookies()).set("workspace", uuid(id), { ...cookieOptions, maxAge: 31536000 });
}
