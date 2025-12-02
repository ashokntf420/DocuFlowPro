import { sql, relations } from "drizzle-orm";
import {
  index,
  jsonb,
  pgTable,
  timestamp,
  varchar,
  text,
  pgEnum,
  integer,
  boolean,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Session storage table - required for Replit Auth
export const sessions = pgTable(
  "sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: jsonb("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)],
);

// User roles enum
export const userRoleEnum = pgEnum("user_role", ["admin", "approver", "submitter"]);

// Document status enum
export const documentStatusEnum = pgEnum("document_status", [
  "pending",
  "in_review",
  "approved",
  "rejected",
  "requires_changes"
]);

// Workflow status enum
export const workflowStatusEnum = pgEnum("workflow_status", ["draft", "published", "active", "inactive"]);

// Priority enum
export const priorityEnum = pgEnum("priority", ["low", "medium", "high"]);

// Workflow node types enum
export const nodeTypeEnum = pgEnum("node_type", [
  "start",
  "approval", 
  "condition",
  "action",
  "end"
]);

// Condition types enum
export const conditionTypeEnum = pgEnum("condition_type", [
  "field_equals",
  "field_contains",
  "user_role",
  "document_type",
  "priority_level",
  "department",
  "custom"
]);

// Users table - required for Replit Auth
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: varchar("email").unique(),
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  profileImageUrl: varchar("profile_image_url"),
  role: userRoleEnum("role").default("submitter").notNull(),
  department: varchar("department"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Workflows table
export const workflows = pgTable("workflows", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: varchar("name").notNull(),
  description: text("description"),
  department: varchar("department"),
  status: workflowStatusEnum("status").default("draft").notNull(),
  createdBy: varchar("created_by").references(() => users.id).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Workflow stages table
export const workflowStages = pgTable("workflow_stages", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  workflowId: varchar("workflow_id").references(() => workflows.id, { onDelete: "cascade" }).notNull(),
  name: varchar("name").notNull(),
  order: integer("order").notNull(),
  approverRole: userRoleEnum("approver_role").notNull(),
  escalationHours: integer("escalation_hours").default(24),
  createdAt: timestamp("created_at").defaultNow(),
});

// Documents table
export const documents = pgTable("documents", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: varchar("name").notNull(),
  type: varchar("type").notNull(),
  filePath: varchar("file_path").notNull(),
  fileSize: integer("file_size"),
  mimeType: varchar("mime_type"),
  workflowId: varchar("workflow_id").references(() => workflows.id).notNull(),
  submittedBy: varchar("submitted_by").references(() => users.id).notNull(),
  status: documentStatusEnum("status").default("pending").notNull(),
  priority: priorityEnum("priority").default("medium").notNull(),
  currentStageId: varchar("current_stage_id").references(() => workflowStages.id),
  currentNodeId: varchar("current_node_id").references(() => workflowNodes.id), // Graph-based traversal (new)
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Document versions table for version control
export const documentVersions = pgTable("document_versions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  documentId: varchar("document_id").references(() => documents.id, { onDelete: "cascade" }).notNull(),
  version: integer("version").notNull(),
  filePath: varchar("file_path").notNull(),
  uploadedBy: varchar("uploaded_by").references(() => users.id).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// Approvals table for tracking approval actions
export const approvals = pgTable("approvals", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  documentId: varchar("document_id").references(() => documents.id, { onDelete: "cascade" }).notNull(),
  stageId: varchar("stage_id").references(() => workflowStages.id), // Optional for legacy workflows
  nodeId: varchar("node_id").references(() => workflowNodes.id), // Optional for graph-based workflows
  approverId: varchar("approver_id").references(() => users.id).notNull(),
  action: varchar("action").notNull(), // "approved", "rejected", "changes_requested"
  comments: text("comments"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Audit log for tracking all actions
export const auditLog = pgTable("audit_log", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  entityType: varchar("entity_type").notNull(), // "document", "workflow", "user"
  entityId: varchar("entity_id").notNull(),
  action: varchar("action").notNull(),
  userId: varchar("user_id").references(() => users.id).notNull(),
  changes: jsonb("changes"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Email notifications queue
export const emailNotifications = pgTable("email_notifications", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  recipientId: varchar("recipient_id").references(() => users.id).notNull(),
  subject: varchar("subject").notNull(),
  body: text("body").notNull(),
  type: varchar("type").notNull(), // "task_assignment", "approval_request", "status_update"
  sent: boolean("sent").default(false),
  sentAt: timestamp("sent_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Workflow nodes for visual workflow designer
export const workflowNodes = pgTable("workflow_nodes", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  workflowId: varchar("workflow_id").references(() => workflows.id, { onDelete: "cascade" }).notNull(),
  type: nodeTypeEnum("type").notNull(),
  name: varchar("name").notNull(),
  description: text("description"),
  position: jsonb("position"), // {x: number, y: number}
  config: jsonb("config"), // node-specific configuration
  approverRole: userRoleEnum("approver_role"), // for approval nodes
  escalationHours: integer("escalation_hours").default(24),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Workflow connections between nodes
export const workflowConnections = pgTable("workflow_connections", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  workflowId: varchar("workflow_id").references(() => workflows.id, { onDelete: "cascade" }).notNull(),
  sourceNodeId: varchar("source_node_id").references(() => workflowNodes.id, { onDelete: "cascade" }).notNull(),
  targetNodeId: varchar("target_node_id").references(() => workflowNodes.id, { onDelete: "cascade" }).notNull(),
  label: varchar("label"), // "Yes", "No", "Approved", etc.
  condition: jsonb("condition"), // conditional logic for this connection
  createdAt: timestamp("created_at").defaultNow(),
});

// Workflow conditions for decision nodes
export const workflowConditions = pgTable("workflow_conditions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  nodeId: varchar("node_id").references(() => workflowNodes.id, { onDelete: "cascade" }).notNull(),
  type: conditionTypeEnum("type").notNull(),
  field: varchar("field"), // field to check
  operator: varchar("operator").notNull(), // "equals", "contains", "greater_than", etc.
  value: varchar("value").notNull(), // value to compare against
  logicOperator: varchar("logic_operator").default("AND"), // "AND" or "OR" for multiple conditions
  createdAt: timestamp("created_at").defaultNow(),
});

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  submittedDocuments: many(documents, { relationName: "submitter" }),
  approvals: many(approvals),
  createdWorkflows: many(workflows),
  auditLogs: many(auditLog),
  emailNotifications: many(emailNotifications),
}));

export const workflowsRelations = relations(workflows, ({ one, many }) => ({
  creator: one(users, {
    fields: [workflows.createdBy],
    references: [users.id],
  }),
  stages: many(workflowStages),
  documents: many(documents),
  nodes: many(workflowNodes),
  connections: many(workflowConnections),
}));

export const workflowStagesRelations = relations(workflowStages, ({ one, many }) => ({
  workflow: one(workflows, {
    fields: [workflowStages.workflowId],
    references: [workflows.id],
  }),
  approvals: many(approvals),
}));

export const documentsRelations = relations(documents, ({ one, many }) => ({
  submitter: one(users, {
    fields: [documents.submittedBy],
    references: [users.id],
    relationName: "submitter",
  }),
  workflow: one(workflows, {
    fields: [documents.workflowId],
    references: [workflows.id],
  }),
  currentStage: one(workflowStages, {
    fields: [documents.currentStageId],
    references: [workflowStages.id],
  }),
  currentNode: one(workflowNodes, {
    fields: [documents.currentNodeId],
    references: [workflowNodes.id],
  }),
  versions: many(documentVersions),
  approvals: many(approvals),
}));

export const documentVersionsRelations = relations(documentVersions, ({ one }) => ({
  document: one(documents, {
    fields: [documentVersions.documentId],
    references: [documents.id],
  }),
  uploader: one(users, {
    fields: [documentVersions.uploadedBy],
    references: [users.id],
  }),
}));

export const approvalsRelations = relations(approvals, ({ one }) => ({
  document: one(documents, {
    fields: [approvals.documentId],
    references: [documents.id],
  }),
  stage: one(workflowStages, {
    fields: [approvals.stageId],
    references: [workflowStages.id],
  }),
  approver: one(users, {
    fields: [approvals.approverId],
    references: [users.id],
  }),
}));

export const auditLogRelations = relations(auditLog, ({ one }) => ({
  user: one(users, {
    fields: [auditLog.userId],
    references: [users.id],
  }),
}));

export const emailNotificationsRelations = relations(emailNotifications, ({ one }) => ({
  recipient: one(users, {
    fields: [emailNotifications.recipientId],
    references: [users.id],
  }),
}));

export const workflowNodesRelations = relations(workflowNodes, ({ one, many }) => ({
  workflow: one(workflows, {
    fields: [workflowNodes.workflowId],
    references: [workflows.id],
  }),
  sourceConnections: many(workflowConnections, { relationName: "sourceNode" }),
  targetConnections: many(workflowConnections, { relationName: "targetNode" }),
  conditions: many(workflowConditions),
}));

export const workflowConnectionsRelations = relations(workflowConnections, ({ one }) => ({
  workflow: one(workflows, {
    fields: [workflowConnections.workflowId],
    references: [workflows.id],
  }),
  sourceNode: one(workflowNodes, {
    fields: [workflowConnections.sourceNodeId],
    references: [workflowNodes.id],
    relationName: "sourceNode",
  }),
  targetNode: one(workflowNodes, {
    fields: [workflowConnections.targetNodeId],
    references: [workflowNodes.id],
    relationName: "targetNode",
  }),
}));

export const workflowConditionsRelations = relations(workflowConditions, ({ one }) => ({
  node: one(workflowNodes, {
    fields: [workflowConditions.nodeId],
    references: [workflowNodes.id],
  }),
}));

// Insert schemas
export const upsertUserSchema = createInsertSchema(users).pick({
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  profileImageUrl: true,
  role: true,
  department: true,
});

export const insertWorkflowSchema = createInsertSchema(workflows).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertWorkflowStageSchema = createInsertSchema(workflowStages).omit({
  id: true,
  createdAt: true,
});

export const insertDocumentSchema = createInsertSchema(documents).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  currentStageId: true,
});

export const updateDocumentSchema = createInsertSchema(documents).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).partial();

export const insertApprovalSchema = createInsertSchema(approvals).omit({
  id: true,
  createdAt: true,
});

export const insertAuditLogSchema = createInsertSchema(auditLog).omit({
  id: true,
  createdAt: true,
});

export const insertEmailNotificationSchema = createInsertSchema(emailNotifications).omit({
  id: true,
  sent: true,
  sentAt: true,
  createdAt: true,
});

export const insertWorkflowNodeSchema = createInsertSchema(workflowNodes).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertWorkflowConnectionSchema = createInsertSchema(workflowConnections).omit({
  id: true,
  createdAt: true,
});

export const insertWorkflowConditionSchema = createInsertSchema(workflowConditions).omit({
  id: true,
  createdAt: true,
});

// Types
export type UpsertUser = z.infer<typeof upsertUserSchema>;
export type User = typeof users.$inferSelect;
export type InsertWorkflow = z.infer<typeof insertWorkflowSchema>;
export type Workflow = typeof workflows.$inferSelect;
export type InsertWorkflowStage = z.infer<typeof insertWorkflowStageSchema>;
export type WorkflowStage = typeof workflowStages.$inferSelect;
export type InsertDocument = z.infer<typeof insertDocumentSchema>;
export type Document = typeof documents.$inferSelect;
export type DocumentVersion = typeof documentVersions.$inferSelect;
export type InsertApproval = z.infer<typeof insertApprovalSchema>;
export type Approval = typeof approvals.$inferSelect;
export type InsertAuditLog = z.infer<typeof insertAuditLogSchema>;
export type AuditLog = typeof auditLog.$inferSelect;
export type InsertEmailNotification = z.infer<typeof insertEmailNotificationSchema>;
export type EmailNotification = typeof emailNotifications.$inferSelect;
export type InsertWorkflowNode = z.infer<typeof insertWorkflowNodeSchema>;
export type WorkflowNode = typeof workflowNodes.$inferSelect;
export type InsertWorkflowConnection = z.infer<typeof insertWorkflowConnectionSchema>;
export type WorkflowConnection = typeof workflowConnections.$inferSelect;
export type InsertWorkflowCondition = z.infer<typeof insertWorkflowConditionSchema>;
export type WorkflowCondition = typeof workflowConditions.$inferSelect;
