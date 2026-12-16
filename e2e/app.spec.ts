import { expect, test } from "@playwright/test";

const ADMIN_USERNAME = process.env.INITIAL_ADMIN_USERNAME ?? "admin";
const ADMIN_PASSWORD = process.env.INITIAL_ADMIN_PASSWORD ?? "Admin@123456";

test.describe("Employee Platform — E2E Critical Flows (TH Default + EN Switch)", () => {
  test("redirects unauthenticated visitors to /login in Thai default and rejects bad credentials", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/login$/);
    await expect(
      page.getByText("ลงชื่อเข้าใช้ด้วยชื่อผู้ใช้และรหัสผ่านของบริษัท")
    ).toBeVisible();

    await page.getByLabel("ชื่อผู้ใช้ (Username)").fill(ADMIN_USERNAME);
    await page.getByLabel("รหัสผ่าน").fill("WrongPassword999!");
    await page.getByRole("button", { name: "เข้าสู่ระบบ" }).click();

    await expect(page.locator(".ant-alert-error")).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
  });

  test("logs in as SUPER_ADMIN, navigates core + Error Reporting modules, switches TH/EN, and logs out cleanly", async ({
    page,
  }) => {
    await page.goto("/login");
    await page.getByLabel("ชื่อผู้ใช้ (Username)").fill(ADMIN_USERNAME);
    await page.getByLabel("รหัสผ่าน").fill(ADMIN_PASSWORD);
    await page.getByRole("button", { name: "เข้าสู่ระบบ" }).click();

    // Dashboard loads in Thai (default)
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByText("พนักงานทั้งหมด")).toBeVisible();
    await expect(page.getByText("ระบบพร้อมใช้งาน")).toBeVisible();

    // Expand Organization group and navigate
    await page.getByText("โครงสร้างองค์กร", { exact: true }).click();

    await page.getByRole("menuitem", { name: "พนักงาน" }).click();
    await expect(page).toHaveURL(/\/employees$/);
    await expect(page.getByRole("heading", { name: "พนักงาน" })).toBeVisible();

    await page.getByRole("menuitem", { name: "แผนก / ทีม" }).click();
    await expect(page).toHaveURL(/\/departments$/);
    await expect(
      page.getByRole("heading", { name: "แผนก / ทีม" })
    ).toBeVisible();

    await page.getByRole("menuitem", { name: "ตำแหน่งงาน" }).click();
    await expect(page).toHaveURL(/\/positions$/);
    await expect(
      page.getByRole("heading", { name: "ตำแหน่งงาน" })
    ).toBeVisible();

    // Expand Operations group and verify Error Reporting module
    await page.getByText("งานปฏิบัติการ", { exact: true }).click();

    await page.getByRole("menuitem", { name: "บันทึกความผิดพลาด" }).click();
    await expect(page).toHaveURL(/\/operations\/error-reports$/);
    await expect(
      page.getByRole("heading", { name: /บันทึกความผิดพลาด/ })
    ).toBeVisible();

    // Switch language from TH -> EN via header LanguageSwitcher
    await page.getByRole("button", { name: "Switch language" }).click();
    await page.getByRole("menuitem", { name: "English (EN)" }).click();
    await expect(
      page.getByRole("heading", { name: "Error Reports" })
    ).toBeVisible();

    // Switch back to Thai (TH)
    await page.getByRole("button", { name: "Switch language" }).click();
    await page.getByRole("menuitem", { name: "ไทย (TH)" }).click();
    await expect(
      page.getByRole("heading", { name: /บันทึกความผิดพลาด/ })
    ).toBeVisible();

    // Expand Access & Security group and navigate through RBAC & Audit Logs
    await page.getByText("สิทธิ์และความปลอดภัย", { exact: true }).click();

    await page.getByRole("menuitem", { name: "บทบาท (Roles)" }).click();
    await expect(page).toHaveURL(/\/roles$/);
    await expect(page.getByText("SUPER_ADMIN")).toBeVisible();

    await page.getByRole("menuitem", { name: "สิทธิ์การใช้งาน (Permissions)" }).click();
    await expect(page).toHaveURL(/\/permissions$/);
    await expect(page.getByText("member.view")).toBeVisible();

    await page.getByRole("menuitem", { name: "ประวัติการใช้งานระบบ" }).click();
    await expect(page).toHaveURL(/\/audit-logs$/);

    await page.getByRole("menuitem", { name: "ตั้งค่าระบบ" }).click();
    await expect(page).toHaveURL(/\/settings$/);

    // Open Notification Bell popover
    await page.getByRole("button", { name: "Notifications" }).click();
    await expect(page.getByText("การแจ้งเตือน").first()).toBeVisible();

    // Sign out via User Profile dropdown
    await page.getByRole("button", { name: /System Administrator/i }).click();
    await page.getByRole("menuitem", { name: "ออกจากระบบ" }).click();
    await expect(page).toHaveURL(/\/login$/);
  });
});
