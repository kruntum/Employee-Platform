import { expect, test } from "@playwright/test";

const ADMIN_USERNAME = process.env.INITIAL_ADMIN_USERNAME ?? "admin";
const ADMIN_PASSWORD = process.env.INITIAL_ADMIN_PASSWORD ?? "Admin@123456";

test.describe("Employee Platform — E2E Critical Flows", () => {
  test("redirects unauthenticated visitors to /login and rejects bad credentials", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/login$/);
    await expect(
      page.getByText("Sign in with your company username and password")
    ).toBeVisible();

    await page.getByLabel("Username").fill(ADMIN_USERNAME);
    await page.getByLabel("Password").fill("WrongPassword999!");
    await page.getByRole("button", { name: "Sign In" }).click();

    await expect(page.locator(".ant-alert-error")).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
  });

  test("logs in as SUPER_ADMIN, navigates all core modules, and logs out cleanly", async ({
    page,
  }) => {
    await page.goto("/login");
    await page.getByLabel("Username").fill(ADMIN_USERNAME);
    await page.getByLabel("Password").fill(ADMIN_PASSWORD);
    await page.getByRole("button", { name: "Sign In" }).click();

    // Dashboard loads
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByText("Total Employees")).toBeVisible();
    await expect(page.getByText("API & DB Connected")).toBeVisible();

    // Expand Organization group (collapsed by default on Dashboard) and navigate
    await page.getByText("Organization", { exact: true }).click();

    await page.getByRole("menuitem", { name: "Employees" }).click();
    await expect(page).toHaveURL(/\/employees$/);
    await expect(page.getByRole("heading", { name: "Employees" })).toBeVisible();

    await page.getByRole("menuitem", { name: "Departments" }).click();
    await expect(page).toHaveURL(/\/departments$/);
    await expect(
      page.getByRole("heading", { name: "Departments" })
    ).toBeVisible();

    await page.getByRole("menuitem", { name: "Positions" }).click();
    await expect(page).toHaveURL(/\/positions$/);
    await expect(page.getByRole("heading", { name: "Positions" })).toBeVisible();

    // Expand Access & Security group and navigate through RBAC & Audit Logs
    await page.getByText("Access & Security", { exact: true }).click();

    await page.getByRole("menuitem", { name: "Roles" }).click();
    await expect(page).toHaveURL(/\/roles$/);
    await expect(
      page.getByRole("heading", { name: /Roles & Access Matrix/ })
    ).toBeVisible();
    await expect(page.getByText("SUPER_ADMIN")).toBeVisible();

    await page.getByRole("menuitem", { name: "Permissions" }).click();
    await expect(page).toHaveURL(/\/permissions$/);
    await expect(
      page.getByRole("heading", { name: "Permission Registry" })
    ).toBeVisible();
    await expect(page.getByText("member.view")).toBeVisible();

    await page.getByRole("menuitem", { name: "Audit Logs" }).click();
    await expect(page).toHaveURL(/\/audit-logs$/);
    await expect(
      page.getByRole("heading", { name: "Audit Logs" })
    ).toBeVisible();

    await page.getByRole("menuitem", { name: "System Settings" }).click();
    await expect(page).toHaveURL(/\/settings$/);
    await expect(
      page.getByRole("heading", { name: "System Settings" })
    ).toBeVisible();

    // Open Notification Bell popover
    await page.getByRole("button", { name: "Notifications" }).click();
    await expect(page.getByText("Notifications").first()).toBeVisible();

    // Sign out via User Profile dropdown
    await page.getByRole("button", { name: /System Administrator/i }).click();
    await page.getByRole("menuitem", { name: "Sign Out" }).click();
    await expect(page).toHaveURL(/\/login$/);
  });
});
