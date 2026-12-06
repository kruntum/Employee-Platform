import type {
  ApiSuccessResponse,
  DashboardSummaryData,
} from "@employee-platform/shared";
import { Hono } from "hono";
import { requireAuth, type AuthVariables } from "../../middleware/auth";
import { getDashboardSummary } from "./dashboard.service";

export const dashboardRoutes = new Hono<{ Variables: AuthVariables }>();

dashboardRoutes.use("*", requireAuth);

dashboardRoutes.get("/summary", async (c) => {
  const authUser = c.get("authUser");
  const data = await getDashboardSummary(authUser);
  const payload: ApiSuccessResponse<DashboardSummaryData> = {
    success: true,
    data,
  };
  return c.json(payload, 200);
});
