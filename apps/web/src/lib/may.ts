import type { Workspace } from "./types";

/** What the page offers. The API decides again on every request. */
export const mayEdit = (w: Pick<Workspace, "role">) => w.role !== "viewer";
export const mayManage = (w: Pick<Workspace, "role">) => w.role === "owner" || w.role === "admin";
