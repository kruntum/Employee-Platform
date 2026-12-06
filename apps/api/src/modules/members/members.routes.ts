import { PERMISSIONS } from "@employee-platform/shared";
import { Hono } from "hono";
import {
  requireAuth,
  requirePermission,
  type AuthVariables,
} from "../../middleware/auth";
import {
  createMemberHandler,
  getMemberHandler,
  listMembersHandler,
  offboardMemberHandler,
  updateMemberHandler,
} from "./members.handler";

export const membersRoutes = new Hono<{ Variables: AuthVariables }>();

membersRoutes.use("*", requireAuth);
membersRoutes.get(
  "/",
  requirePermission(PERMISSIONS.MEMBER_VIEW),
  listMembersHandler
);
membersRoutes.get(
  "/:id",
  requirePermission(PERMISSIONS.MEMBER_VIEW),
  getMemberHandler
);
membersRoutes.post(
  "/",
  requirePermission(PERMISSIONS.MEMBER_CREATE),
  createMemberHandler
);
membersRoutes.patch(
  "/:id",
  requirePermission(PERMISSIONS.MEMBER_UPDATE),
  updateMemberHandler
);
membersRoutes.post(
  "/:id/offboard",
  requirePermission(PERMISSIONS.MEMBER_DELETE),
  offboardMemberHandler
);
