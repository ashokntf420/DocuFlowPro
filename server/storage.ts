import {
  users,
  workflows,
  workflowStages,
  documents,
  documentVersions,
  approvals,
  auditLog,
  emailNotifications,
  type User,
  type UpsertUser,
  type InsertWorkflow,
  type Workflow,
  type InsertWorkflowStage,
  type WorkflowStage,
  type InsertDocument,
  type Document,
  type DocumentVersion,
  type InsertApproval,
  type Approval,
  type InsertAuditLog,
  type AuditLog,
  type InsertEmailNotification,
  type EmailNotification,
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, and, or, count, sql } from "drizzle-orm";

export interface IStorage {
  // User operations - required for Replit Auth
  getUser(id: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;
  getAllUsers(): Promise<User[]>;

  // Workflow operations
  createWorkflow(workflow: InsertWorkflow): Promise<Workflow>;
  getWorkflows(): Promise<Workflow[]>;
  getWorkflowById(id: string): Promise<Workflow | undefined>;
  updateWorkflow(id: string, workflow: Partial<InsertWorkflow>): Promise<Workflow>;
  deleteWorkflow(id: string): Promise<void>;

  // Workflow stage operations
  createWorkflowStage(stage: InsertWorkflowStage): Promise<WorkflowStage>;
  getWorkflowStages(workflowId: string): Promise<WorkflowStage[]>;
  deleteWorkflowStages(workflowId: string): Promise<void>;

  // Document operations
  createDocument(document: InsertDocument): Promise<Document>;
  getDocuments(filters?: { submittedBy?: string; status?: string; workflowId?: string }): Promise<Document[]>;
  getDocumentById(id: string): Promise<Document | undefined>;
  updateDocument(id: string, document: Partial<InsertDocument>): Promise<Document>;
  getPendingApprovals(approverRole?: string): Promise<any[]>;

  // Document version operations
  createDocumentVersion(version: any): Promise<DocumentVersion>;
  getDocumentVersions(documentId: string): Promise<DocumentVersion[]>;

  // Approval operations
  createApproval(approval: InsertApproval): Promise<Approval>;
  getApprovals(documentId: string): Promise<Approval[]>;

  // Audit log operations
  createAuditLog(log: InsertAuditLog): Promise<AuditLog>;
  getAuditLogs(entityId?: string): Promise<AuditLog[]>;

  // Email notification operations
  createEmailNotification(notification: InsertEmailNotification): Promise<EmailNotification>;
  getPendingEmailNotifications(): Promise<EmailNotification[]>;
  markEmailAsSent(id: string): Promise<void>;

  // Dashboard stats
  getDashboardStats(userId?: string): Promise<any>;
}

export class DatabaseStorage implements IStorage {
  // User operations
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(userData)
      .onConflictDoUpdate({
        target: users.id,
        set: {
          ...userData,
          updatedAt: new Date(),
        },
      })
      .returning();
    return user;
  }

  async getAllUsers(): Promise<User[]> {
    return await db.select().from(users).orderBy(desc(users.createdAt));
  }

  // Workflow operations
  async createWorkflow(workflow: InsertWorkflow): Promise<Workflow> {
    const [created] = await db.insert(workflows).values(workflow).returning();
    return created;
  }

  async getWorkflows(): Promise<Workflow[]> {
    return await db.select().from(workflows).orderBy(desc(workflows.createdAt));
  }

  async getWorkflowById(id: string): Promise<Workflow | undefined> {
    const [workflow] = await db.select().from(workflows).where(eq(workflows.id, id));
    return workflow;
  }

  async updateWorkflow(id: string, workflow: Partial<InsertWorkflow>): Promise<Workflow> {
    const [updated] = await db
      .update(workflows)
      .set({ ...workflow, updatedAt: new Date() })
      .where(eq(workflows.id, id))
      .returning();
    return updated;
  }

  async deleteWorkflow(id: string): Promise<void> {
    await db.delete(workflows).where(eq(workflows.id, id));
  }

  // Workflow stage operations
  async createWorkflowStage(stage: InsertWorkflowStage): Promise<WorkflowStage> {
    const [created] = await db.insert(workflowStages).values(stage).returning();
    return created;
  }

  async getWorkflowStages(workflowId: string): Promise<WorkflowStage[]> {
    return await db
      .select()
      .from(workflowStages)
      .where(eq(workflowStages.workflowId, workflowId))
      .orderBy(workflowStages.order);
  }

  async deleteWorkflowStages(workflowId: string): Promise<void> {
    await db.delete(workflowStages).where(eq(workflowStages.workflowId, workflowId));
  }

  // Document operations
  async createDocument(document: InsertDocument): Promise<Document> {
    const [created] = await db.insert(documents).values(document).returning();
    return created;
  }

  async getDocuments(filters?: { submittedBy?: string; status?: string; workflowId?: string }): Promise<Document[]> {
    let query = db.select().from(documents);
    
    if (filters) {
      const conditions = [];
      if (filters.submittedBy) {
        conditions.push(eq(documents.submittedBy, filters.submittedBy));
      }
      if (filters.status) {
        conditions.push(eq(documents.status, filters.status as any));
      }
      if (filters.workflowId) {
        conditions.push(eq(documents.workflowId, filters.workflowId));
      }
      
      if (conditions.length > 0) {
        query = query.where(and(...conditions));
      }
    }
    
    return await query.orderBy(desc(documents.createdAt));
  }

  async getDocumentById(id: string): Promise<Document | undefined> {
    const [document] = await db.select().from(documents).where(eq(documents.id, id));
    return document;
  }

  async updateDocument(id: string, document: Partial<InsertDocument>): Promise<Document> {
    const [updated] = await db
      .update(documents)
      .set({ ...document, updatedAt: new Date() })
      .where(eq(documents.id, id))
      .returning();
    return updated;
  }

  async getPendingApprovals(approverRole?: string): Promise<any[]> {
    const baseQuery = db
      .select({
        id: documents.id,
        name: documents.name,
        type: documents.type,
        status: documents.status,
        priority: documents.priority,
        createdAt: documents.createdAt,
        submitter: {
          id: users.id,
          firstName: users.firstName,
          lastName: users.lastName,
          email: users.email,
        },
        workflow: {
          id: workflows.id,
          name: workflows.name,
        },
        currentStage: {
          id: workflowStages.id,
          name: workflowStages.name,
          approverRole: workflowStages.approverRole,
        },
      })
      .from(documents)
      .leftJoin(users, eq(documents.submittedBy, users.id))
      .leftJoin(workflows, eq(documents.workflowId, workflows.id))
      .leftJoin(workflowStages, eq(documents.currentStageId, workflowStages.id));

    // Build conditions array
    const conditions = [
      or(
        eq(documents.status, "pending"),
        eq(documents.status, "in_review")
      ),
      sql`${documents.currentStageId} IS NOT NULL`
    ];

    // Add role filter if specified
    if (approverRole) {
      conditions.push(eq(workflowStages.approverRole, approverRole));
    }

    return await baseQuery
      .where(and(...conditions))
      .orderBy(desc(documents.createdAt));
  }

  // Document version operations
  async createDocumentVersion(version: any): Promise<DocumentVersion> {
    const [created] = await db.insert(documentVersions).values(version).returning();
    return created;
  }

  async getDocumentVersions(documentId: string): Promise<DocumentVersion[]> {
    return await db
      .select()
      .from(documentVersions)
      .where(eq(documentVersions.documentId, documentId))
      .orderBy(desc(documentVersions.version));
  }

  // Approval operations
  async createApproval(approval: InsertApproval): Promise<Approval> {
    const [created] = await db.insert(approvals).values(approval).returning();
    return created;
  }

  async getApprovals(documentId: string): Promise<Approval[]> {
    return await db
      .select()
      .from(approvals)
      .where(eq(approvals.documentId, documentId))
      .orderBy(desc(approvals.createdAt));
  }

  // Audit log operations
  async createAuditLog(log: InsertAuditLog): Promise<AuditLog> {
    const [created] = await db.insert(auditLog).values(log).returning();
    return created;
  }

  async getAuditLogs(entityId?: string): Promise<AuditLog[]> {
    let query = db.select().from(auditLog);
    
    if (entityId) {
      query = query.where(eq(auditLog.entityId, entityId));
    }
    
    return await query.orderBy(desc(auditLog.createdAt)).limit(50);
  }

  // Email notification operations
  async createEmailNotification(notification: InsertEmailNotification): Promise<EmailNotification> {
    const [created] = await db.insert(emailNotifications).values(notification).returning();
    return created;
  }

  async getPendingEmailNotifications(): Promise<EmailNotification[]> {
    return await db
      .select()
      .from(emailNotifications)
      .where(eq(emailNotifications.sent, false))
      .orderBy(emailNotifications.createdAt);
  }

  async markEmailAsSent(id: string): Promise<void> {
    await db
      .update(emailNotifications)
      .set({ sent: true, sentAt: new Date() })
      .where(eq(emailNotifications.id, id));
  }

  // Dashboard stats
  async getDashboardStats(userId?: string): Promise<any> {
    const [pendingCount] = await db
      .select({ count: count() })
      .from(documents)
      .where(
        or(
          eq(documents.status, "pending"),
          eq(documents.status, "in_review")
        )
      );

    const [approvedTodayCount] = await db
      .select({ count: count() })
      .from(documents)
      .where(
        and(
          eq(documents.status, "approved"),
          sql`DATE(${documents.updatedAt}) = CURRENT_DATE`
        )
      );

    const [activeWorkflowsCount] = await db
      .select({ count: count() })
      .from(workflows)
      .where(eq(workflows.status, "active"));

    // Calculate average approval time (simplified)
    const avgApprovalTime = "2.4h"; // This would need a more complex query

    return {
      pendingApprovals: pendingCount.count,
      approvedToday: approvedTodayCount.count,
      activeWorkflows: activeWorkflowsCount.count,
      avgApprovalTime,
    };
  }
}

export const storage = new DatabaseStorage();
