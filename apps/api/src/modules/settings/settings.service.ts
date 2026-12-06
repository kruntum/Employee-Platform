import type { SystemSettingsData } from "@employee-platform/shared";
import type { UpdateSystemSettingsInput } from "@employee-platform/validation";
import * as schema from "../../../../../drizzle/schema";
import { db } from "../../lib/db";
import type { RequestMeta } from "../../shared/request-meta";

const SETTING_KEYS = {
  COMPANY_NAME: "company.name",
  TIMEZONE: "company.timezone",
  DATE_FORMAT: "company.dateFormat",
  NOTIFICATIONS_ENABLED: "notifications.enabled",
} as const;

const DEFAULTS: SystemSettingsData = {
  companyName: "Employee Platform",
  timezone: "Asia/Bangkok",
  dateFormat: "YYYY-MM-DD",
  notificationsEnabled: true,
  updatedAt: null,
};

export async function getSystemSettings(): Promise<SystemSettingsData> {
  const rows = await db.select().from(schema.systemSettings);
  const map = new Map(rows.map((r) => [r.key, r]));

  let latestUpdated: Date | null = null;
  for (const row of rows) {
    if (!latestUpdated || row.updatedAt > latestUpdated) {
      latestUpdated = row.updatedAt;
    }
  }

  return {
    companyName:
      typeof map.get(SETTING_KEYS.COMPANY_NAME)?.value === "string"
        ? (map.get(SETTING_KEYS.COMPANY_NAME)!.value as string)
        : DEFAULTS.companyName,
    timezone:
      typeof map.get(SETTING_KEYS.TIMEZONE)?.value === "string"
        ? (map.get(SETTING_KEYS.TIMEZONE)!.value as string)
        : DEFAULTS.timezone,
    dateFormat:
      typeof map.get(SETTING_KEYS.DATE_FORMAT)?.value === "string"
        ? (map.get(SETTING_KEYS.DATE_FORMAT)!.value as string)
        : DEFAULTS.dateFormat,
    notificationsEnabled:
      typeof map.get(SETTING_KEYS.NOTIFICATIONS_ENABLED)?.value === "boolean"
        ? (map.get(SETTING_KEYS.NOTIFICATIONS_ENABLED)!.value as boolean)
        : DEFAULTS.notificationsEnabled,
    updatedAt: latestUpdated ? latestUpdated.toISOString() : null,
  };
}

export async function updateSystemSettings(
  input: UpdateSystemSettingsInput,
  actorUserId: string,
  reqMeta: RequestMeta
): Promise<SystemSettingsData> {
  const entries: Array<{ key: string; value: unknown; description: string }> = [
    {
      key: SETTING_KEYS.COMPANY_NAME,
      value: input.companyName,
      description: "Organization display name",
    },
    {
      key: SETTING_KEYS.TIMEZONE,
      value: input.timezone,
      description: "Default company timezone",
    },
    {
      key: SETTING_KEYS.DATE_FORMAT,
      value: input.dateFormat,
      description: "Preferred date display format",
    },
    {
      key: SETTING_KEYS.NOTIFICATIONS_ENABLED,
      value: input.notificationsEnabled,
      description: "Enable or disable in-app notifications",
    },
  ];

  await db.transaction(async (tx) => {
    for (const entry of entries) {
      await tx
        .insert(schema.systemSettings)
        .values({
          key: entry.key,
          value: entry.value,
          description: entry.description,
          updatedBy: actorUserId,
        })
        .onConflictDoUpdate({
          target: schema.systemSettings.key,
          set: {
            value: entry.value,
            description: entry.description,
            updatedBy: actorUserId,
          },
        });
    }

    await tx.insert(schema.auditLogs).values({
      actorUserId,
      action: "system.settings_updated",
      resourceType: "system_settings",
      summary: `Updated system settings (companyName='${input.companyName}', timezone='${input.timezone}')`,
      metadata: {
        companyName: input.companyName,
        timezone: input.timezone,
        dateFormat: input.dateFormat,
        notificationsEnabled: input.notificationsEnabled,
      },
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
    });
  });

  return getSystemSettings();
}
