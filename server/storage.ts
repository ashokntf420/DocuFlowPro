import {
  users,
  workflows,
  workflowStages,
  workflowNodes,
  workflowConnections,
  workflowConditions,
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
  type InsertWorkflowNode,
  type WorkflowNode,
  type InsertWorkflowConnection,
  type WorkflowConnection,
  type InsertWorkflowCondition,
  type WorkflowCondition,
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
  updateUserRole(id: string, role: string): Promise<User>;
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

  // Workflow node operations
  createWorkflowNode(node: InsertWorkflowNode & { id?: string }): Promise<WorkflowNode>;
  getWorkflowNodes(workflowId: string): Promise<WorkflowNode[]>;
  updateWorkflowNode(id: string, node: Partial<InsertWorkflowNode>): Promise<WorkflowNode>;
  deleteWorkflowNode(id: string): Promise<void>;

  // Workflow connection operations
  createWorkflowConnection(connection: InsertWorkflowConnection): Promise<WorkflowConnection>;
  getWorkflowConnections(workflowId: string): Promise<WorkflowConnection[]>;
  updateWorkflowConnection(id: string, connection: Partial<InsertWorkflowConnection>): Promise<WorkflowConnection>;
  deleteWorkflowConnection(id: string): Promise<void>;

  // Workflow condition operations
  createWorkflowCondition(condition: InsertWorkflowCondition): Promise<WorkflowCondition>;
  getWorkflowConditions(nodeId: string): Promise<WorkflowCondition[]>;
  deleteWorkflowConditions(nodeId: string): Promise<void>;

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

  // Graph traversal operations for workflow engine
  getWorkflowGraph(workflowId: string): Promise<WorkflowGraph>;
  evaluateConditions(conditions: WorkflowCondition[], context: ConditionContext): boolean;
  getNextNode(currentNodeId: string, workflowId: string, context: ConditionContext): Promise<WorkflowNode | null>;
  getStartNode(workflowId: string): Promise<WorkflowNode | null>;
}

// Types for graph traversal engine
export interface WorkflowGraph {
  nodes: Map<string, WorkflowNode>;
  connections: WorkflowConnection[];
  conditionsByNode: Map<string, WorkflowCondition[]>;
}

export interface ConditionContext {
  document: Document;
  submitter?: User;
  metadata?: Record<string, any>;
}

export class DatabaseStorage implements IStorage {
  // User operations
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    // Check if this is a new user by trying to find them first
    const existingUser = await this.getUser(userData.id);
    
    // Auto-promote first user to admin if no admins exist
    let roleToSet = userData.role;
    if (!existingUser) {
      const adminCount = await db
        .select({ count: count() })
        .from(users)
        .where(eq(users.role, 'admin'));
      
      if (adminCount[0].count === 0) {
        console.log(`[Auth] No admins exist. Promoting first user ${userData.id} to admin role.`);
        roleToSet = 'admin';
      }
    }

    const [user] = await db
      .insert(users)
      .values({ ...userData, role: roleToSet || undefined })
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

  async updateUserRole(id: string, role: string): Promise<User> {
    const [updated] = await db
      .update(users)
      .set({ role: role as any, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning();
    return updated;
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

  // Workflow node operations
  async createWorkflowNode(node: InsertWorkflowNode & { id?: string }): Promise<WorkflowNode> {
    const [created] = await db.insert(workflowNodes).values(node).returning();
    return created;
  }

  async getWorkflowNodes(workflowId: string): Promise<WorkflowNode[]> {
    return await db
      .select()
      .from(workflowNodes)
      .where(eq(workflowNodes.workflowId, workflowId))
      .orderBy(workflowNodes.createdAt);
  }

  async updateWorkflowNode(id: string, node: Partial<InsertWorkflowNode>): Promise<WorkflowNode> {
    const [updated] = await db
      .update(workflowNodes)
      .set({ ...node, updatedAt: new Date() })
      .where(eq(workflowNodes.id, id))
      .returning();
    return updated;
  }

  async deleteWorkflowNode(id: string): Promise<void> {
    await db.delete(workflowNodes).where(eq(workflowNodes.id, id));
  }

  // Workflow connection operations
  async createWorkflowConnection(connection: InsertWorkflowConnection): Promise<WorkflowConnection> {
    const [created] = await db.insert(workflowConnections).values(connection).returning();
    return created;
  }

  async getWorkflowConnections(workflowId: string): Promise<WorkflowConnection[]> {
    return await db
      .select()
      .from(workflowConnections)
      .where(eq(workflowConnections.workflowId, workflowId))
      .orderBy(workflowConnections.createdAt);
  }

  async updateWorkflowConnection(id: string, connection: Partial<InsertWorkflowConnection>): Promise<WorkflowConnection> {
    const [updated] = await db
      .update(workflowConnections)
      .set(connection)
      .where(eq(workflowConnections.id, id))
      .returning();
    return updated;
  }

  async deleteWorkflowConnection(id: string): Promise<void> {
    await db.delete(workflowConnections).where(eq(workflowConnections.id, id));
  }

  // Workflow condition operations
  async createWorkflowCondition(condition: InsertWorkflowCondition): Promise<WorkflowCondition> {
    const [created] = await db.insert(workflowConditions).values(condition).returning();
    return created;
  }

  async getWorkflowConditions(nodeId: string): Promise<WorkflowCondition[]> {
    return await db
      .select()
      .from(workflowConditions)
      .where(eq(workflowConditions.nodeId, nodeId))
      .orderBy(workflowConditions.createdAt);
  }

  async deleteWorkflowConditions(nodeId: string): Promise<void> {
    await db.delete(workflowConditions).where(eq(workflowConditions.nodeId, nodeId));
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
        currentNodeId: documents.currentNodeId,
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
        currentNode: {
          id: workflowNodes.id,
          name: workflowNodes.name,
          approverRole: workflowNodes.approverRole,
        },
      })
      .from(documents)
      .leftJoin(users, eq(documents.submittedBy, users.id))
      .leftJoin(workflows, eq(documents.workflowId, workflows.id))
      .leftJoin(workflowStages, eq(documents.currentStageId, workflowStages.id))
      .leftJoin(workflowNodes, eq(documents.currentNodeId, workflowNodes.id));

    // Build conditions array - support both graph-based (currentNodeId) and linear (currentStageId)
    const conditions = [
      or(
        eq(documents.status, "pending"),
        eq(documents.status, "in_review")
      ),
      or(
        sql`${documents.currentStageId} IS NOT NULL`,
        sql`${documents.currentNodeId} IS NOT NULL`
      )
    ];

    // Add role filter if specified - check both stage and node approver roles
    if (approverRole) {
      conditions.push(
        or(
          eq(workflowStages.approverRole, approverRole),
          eq(workflowNodes.approverRole, approverRole)
        )
      );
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

  // Graph Traversal Engine Implementation

  async getWorkflowGraph(workflowId: string): Promise<WorkflowGraph> {
    // Fetch all nodes, connections, and conditions for the workflow
    const nodesList = await this.getWorkflowNodes(workflowId);
    const connectionsList = await this.getWorkflowConnections(workflowId);
    
    // Build node map
    const nodes = new Map<string, WorkflowNode>();
    for (const node of nodesList) {
      nodes.set(node.id, node);
    }

    // Fetch conditions for all nodes
    const conditionsByNode = new Map<string, WorkflowCondition[]>();
    for (const node of nodesList) {
      if (node.type === 'condition') {
        const conditions = await this.getWorkflowConditions(node.id);
        conditionsByNode.set(node.id, conditions);
      }
    }

    return {
      nodes,
      connections: connectionsList,
      conditionsByNode,
    };
  }

  async getStartNode(workflowId: string): Promise<WorkflowNode | null> {
    const nodes = await this.getWorkflowNodes(workflowId);
    const connections = await this.getWorkflowConnections(workflowId);
    
    // Find start nodes
    const startNodes = nodes.filter(n => n.type === 'start');
    
    if (startNodes.length === 0) {
      return null;
    }
    
    // If there's only one start node, return it
    if (startNodes.length === 1) {
      return startNodes[0];
    }
    
    // If there are multiple start nodes, find one that has outgoing connections
    for (const startNode of startNodes) {
      const hasOutgoingConnections = connections.some(c => c.sourceNodeId === startNode.id);
      if (hasOutgoingConnections) {
        return startNode;
      }
    }
    
    // Fallback to first start node if none have connections
    return startNodes[0];
  }

  evaluateConditions(conditions: WorkflowCondition[], context: ConditionContext): boolean {
    if (!conditions || conditions.length === 0) {
      return true; // No conditions means unconditional pass
    }

    let result = true;
    let currentLogicOp: 'AND' | 'OR' = 'AND';

    for (let i = 0; i < conditions.length; i++) {
      const condition = conditions[i];
      const conditionResult = this.evaluateSingleCondition(condition, context);

      if (i === 0) {
        result = conditionResult;
      } else {
        if (currentLogicOp === 'AND') {
          result = result && conditionResult;
        } else {
          result = result || conditionResult;
        }
      }

      // Set logic operator for next iteration
      currentLogicOp = (condition.logicOperator as 'AND' | 'OR') || 'AND';
    }

    return result;
  }

  private evaluateSingleCondition(condition: WorkflowCondition, context: ConditionContext): boolean {
    const { document, submitter, metadata } = context;
    let fieldValue: any;

    // Determine the field value based on condition type
    switch (condition.type) {
      case 'field_equals':
      case 'field_contains':
        // Check document metadata or direct fields
        if (metadata && condition.field && metadata[condition.field] !== undefined) {
          fieldValue = metadata[condition.field];
        } else if (condition.field && (document as any)[condition.field] !== undefined) {
          fieldValue = (document as any)[condition.field];
        } else {
          fieldValue = undefined;
        }
        break;

      case 'user_role':
        fieldValue = submitter?.role;
        break;

      case 'document_type':
        fieldValue = document.type;
        break;

      case 'priority_level':
        fieldValue = document.priority;
        break;

      case 'department':
        fieldValue = submitter?.department;
        break;

      case 'custom':
        // For custom conditions, check the specified field in metadata
        if (metadata && condition.field) {
          fieldValue = metadata[condition.field];
        }
        break;

      default:
        fieldValue = undefined;
    }

    // Evaluate the operator
    const targetValue = condition.value;
    const stringFieldValue = String(fieldValue ?? '').toLowerCase();
    const stringTargetValue = String(targetValue ?? '').toLowerCase();

    switch (condition.operator) {
      case 'equals':
        return stringFieldValue === stringTargetValue;

      case 'not_equals':
        return stringFieldValue !== stringTargetValue;

      case 'contains':
        return stringFieldValue.includes(stringTargetValue);

      case 'not_contains':
        return !stringFieldValue.includes(stringTargetValue);

      case 'greater_than':
        return parseFloat(String(fieldValue)) > parseFloat(targetValue);

      case 'less_than':
        return parseFloat(String(fieldValue)) < parseFloat(targetValue);

      default:
        return false;
    }
  }

  async getNextNode(currentNodeId: string, workflowId: string, context: ConditionContext): Promise<WorkflowNode | null> {
    const graph = await this.getWorkflowGraph(workflowId);
    const currentNode = graph.nodes.get(currentNodeId);

    if (!currentNode) {
      return null;
    }

    // Find outgoing connections from current node
    const outgoingConnections = graph.connections.filter(c => c.sourceNodeId === currentNodeId);

    if (outgoingConnections.length === 0) {
      return null; // No outgoing connections - end of path
    }

    // If current node is a condition node, evaluate conditions to choose path
    if (currentNode.type === 'condition') {
      const nodeConditions = graph.conditionsByNode.get(currentNodeId) || [];
      
      // Also check conditions stored in node config
      const configConditions = (currentNode.config as any)?.conditions || [];
      const allConditions = [...nodeConditions, ...configConditions];

      const conditionsPassed = this.evaluateConditions(allConditions, context);

      // Find connection labeled "Yes" or "True" if conditions pass, else "No" or "False"
      const targetLabel = conditionsPassed ? ['yes', 'true', 'approved'] : ['no', 'false', 'rejected'];
      
      let targetConnection = outgoingConnections.find(c => 
        c.label && targetLabel.includes(c.label.toLowerCase())
      );

      // Fallback: if no labeled connection, take first connection if passed, or second if failed
      if (!targetConnection) {
        targetConnection = conditionsPassed 
          ? outgoingConnections[0] 
          : (outgoingConnections[1] || outgoingConnections[0]);
      }

      if (targetConnection) {
        return graph.nodes.get(targetConnection.targetNodeId) || null;
      }
    }

    // For non-condition nodes (approval, action, start), follow connections based on:
    // 1. Connection-level conditions (stored in connection.condition)
    // 2. Or just take the first available connection

    for (const connection of outgoingConnections) {
      // Check if connection has conditions
      const connectionCondition = connection.condition as any;
      if (connectionCondition && Array.isArray(connectionCondition.conditions)) {
        const connectionConditions = connectionCondition.conditions as WorkflowCondition[];
        if (this.evaluateConditions(connectionConditions, context)) {
          return graph.nodes.get(connection.targetNodeId) || null;
        }
      } else {
        // No conditions - this is the default path
        return graph.nodes.get(connection.targetNodeId) || null;
      }
    }

    // Fallback to first connection if no conditions matched
    if (outgoingConnections.length > 0) {
      return graph.nodes.get(outgoingConnections[0].targetNodeId) || null;
    }

    return null;
  }
}

export const storage = new DatabaseStorage();
