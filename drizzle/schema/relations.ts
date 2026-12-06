import { relations } from "drizzle-orm";
import { account, session, user } from "./auth";
import { departments, employeeProfiles, positions } from "./organization";
import {
  permissions,
  rolePermissions,
  roles,
  userPermissions,
  userRoles,
} from "./rbac";
import { auditLogs, notifications } from "./system";

export const userRelations = relations(user, ({ one, many }) => ({
  sessions: many(session),
  accounts: many(account),
  employeeProfile: one(employeeProfiles, {
    fields: [user.id],
    references: [employeeProfiles.userId],
  }),
  userRoles: many(userRoles),
  userPermissions: many(userPermissions),
  notifications: many(notifications),
  auditLogs: many(auditLogs),
}));

export const sessionRelations = relations(session, ({ one }) => ({
  user: one(user, {
    fields: [session.userId],
    references: [user.id],
  }),
}));

export const accountRelations = relations(account, ({ one }) => ({
  user: one(user, {
    fields: [account.userId],
    references: [user.id],
  }),
}));

export const departmentRelations = relations(departments, ({ many }) => ({
  employees: many(employeeProfiles),
}));

export const positionRelations = relations(positions, ({ many }) => ({
  employees: many(employeeProfiles),
}));

export const employeeProfileRelations = relations(
  employeeProfiles,
  ({ one }) => ({
    user: one(user, {
      fields: [employeeProfiles.userId],
      references: [user.id],
    }),
    department: one(departments, {
      fields: [employeeProfiles.departmentId],
      references: [departments.id],
    }),
    position: one(positions, {
      fields: [employeeProfiles.positionId],
      references: [positions.id],
    }),
  })
);

export const roleRelations = relations(roles, ({ many }) => ({
  rolePermissions: many(rolePermissions),
  userRoles: many(userRoles),
}));

export const permissionRelations = relations(permissions, ({ many }) => ({
  rolePermissions: many(rolePermissions),
  userPermissions: many(userPermissions),
}));

export const rolePermissionRelations = relations(
  rolePermissions,
  ({ one }) => ({
    role: one(roles, {
      fields: [rolePermissions.roleId],
      references: [roles.id],
    }),
    permission: one(permissions, {
      fields: [rolePermissions.permissionId],
      references: [permissions.id],
    }),
  })
);

export const userRoleRelations = relations(userRoles, ({ one }) => ({
  user: one(user, {
    fields: [userRoles.userId],
    references: [user.id],
  }),
  role: one(roles, {
    fields: [userRoles.roleId],
    references: [roles.id],
  }),
}));

export const userPermissionRelations = relations(
  userPermissions,
  ({ one }) => ({
    user: one(user, {
      fields: [userPermissions.userId],
      references: [user.id],
    }),
    permission: one(permissions, {
      fields: [userPermissions.permissionId],
      references: [permissions.id],
    }),
  })
);

export const auditLogRelations = relations(auditLogs, ({ one }) => ({
  actor: one(user, {
    fields: [auditLogs.actorUserId],
    references: [user.id],
  }),
}));

export const notificationRelations = relations(notifications, ({ one }) => ({
  recipient: one(user, {
    fields: [notifications.recipientUserId],
    references: [user.id],
  }),
}));
