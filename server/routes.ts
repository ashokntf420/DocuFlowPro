import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { setupAuth, isAuthenticated } from "./replitAuth";
import { ObjectStorageService, ObjectNotFoundError } from "./objectStorage";
import { ObjectPermission } from "./objectAcl";
import { emailService, sendEmail } from "./emailService";
import { z } from "zod";
import { insertWorkflowSchema, insertWorkflowStageSchema, insertDocumentSchema, insertApprovalSchema, updateDocumentSchema } from "@shared/schema";

export async function registerRoutes(app: Express): Promise<Server> {
  // Auth middleware
  await setupAuth(app);

  // Auth routes
  app.get('/api/auth/user', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.claims?.sub;
      const user = await storage.getUser(userId);
      res.json(user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  // Object storage routes for protected file uploading
  app.get("/objects/:objectPath(*)", isAuthenticated, async (req: any, res) => {
    const userId = req.user?.claims?.sub;
    const objectStorageService = new ObjectStorageService();
    try {
      const objectFile = await objectStorageService.getObjectEntityFile(req.path);
      const canAccess = await objectStorageService.canAccessObjectEntity({
        objectFile,
        userId: userId,
        requestedPermission: ObjectPermission.READ,
      });
      if (!canAccess) {
        return res.sendStatus(401);
      }
      objectStorageService.downloadObject(objectFile, res);
    } catch (error) {
      console.error("Error checking object access:", error);
      if (error instanceof ObjectNotFoundError) {
        return res.sendStatus(404);
      }
      return res.sendStatus(500);
    }
  });

  app.post("/api/objects/upload", isAuthenticated, async (req, res) => {
    const objectStorageService = new ObjectStorageService();
    try {
      const uploadURL = await objectStorageService.getObjectEntityUploadURL();
      res.json({ uploadURL });
    } catch (error) {
      console.error("Error getting upload URL:", error);
      res.status(500).json({ error: "Failed to get upload URL" });
    }
  });

  // Workflow routes
  app.get("/api/workflows", isAuthenticated, async (req, res) => {
    try {
      const workflows = await storage.getWorkflows();
      res.json(workflows);
    } catch (error) {
      console.error("Error fetching workflows:", error);
      res.status(500).json({ message: "Failed to fetch workflows" });
    }
  });

  app.post("/api/workflows", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.claims?.sub;
      
      // Check if user is admin
      const currentUser = await storage.getUser(userId);
      if (currentUser?.role !== "admin") {
        return res.status(403).json({ message: "Only admins can create workflows" });
      }
      const workflowData = insertWorkflowSchema.parse({
        ...req.body,
        createdBy: userId,
      });

      const workflow = await storage.createWorkflow(workflowData);

      // Create workflow stages
      if (req.body.stages && Array.isArray(req.body.stages)) {
        for (let i = 0; i < req.body.stages.length; i++) {
          const stage = req.body.stages[i];
          await storage.createWorkflowStage({
            workflowId: workflow.id,
            name: stage.name,
            order: i + 1,
            approverRole: stage.approverRole,
            escalationHours: stage.escalationHours || 24,
          });
        }
      }

      // Create audit log
      await storage.createAuditLog({
        entityType: "workflow",
        entityId: workflow.id,
        action: "created",
        userId,
        changes: { name: workflow.name },
      });

      res.json(workflow);
    } catch (error) {
      console.error("Error creating workflow:", error);
      res.status(500).json({ message: "Failed to create workflow" });
    }
  });

  app.get("/api/workflows/:id", isAuthenticated, async (req, res) => {
    try {
      const workflow = await storage.getWorkflowById(req.params.id);
      if (!workflow) {
        return res.status(404).json({ message: "Workflow not found" });
      }
      
      const stages = await storage.getWorkflowStages(workflow.id);
      res.json({ ...workflow, stages });
    } catch (error) {
      console.error("Error fetching workflow:", error);
      res.status(500).json({ message: "Failed to fetch workflow" });
    }
  });

  // Document routes
  app.get("/api/documents", isAuthenticated, async (req, res) => {
    try {
      const { status, submittedBy, workflowId } = req.query;
      const filters: any = {};
      
      if (status) filters.status = status as string;
      if (submittedBy) filters.submittedBy = submittedBy as string;
      if (workflowId) filters.workflowId = workflowId as string;

      const documents = await storage.getDocuments(filters);
      res.json(documents);
    } catch (error) {
      console.error("Error fetching documents:", error);
      res.status(500).json({ message: "Failed to fetch documents" });
    }
  });

  app.post("/api/documents", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.claims?.sub;
      
      if (!req.body.fileURL) {
        return res.status(400).json({ error: "fileURL is required" });
      }

      const objectStorageService = new ObjectStorageService();
      const filePath = await objectStorageService.trySetObjectEntityAclPolicy(
        req.body.fileURL,
        {
          owner: userId,
          visibility: "private",
        }
      );

      const documentData = insertDocumentSchema.parse({
        ...req.body,
        filePath,
        submittedBy: userId,
      });

      const document = await storage.createDocument(documentData);

      // Get workflow and its first stage
      const stages = await storage.getWorkflowStages(document.workflowId);
      if (stages.length > 0) {
        const firstStage = stages[0];
        await storage.updateDocument(document.id, updateDocumentSchema.parse({
          currentStageId: firstStage.id,
          status: "in_review",
        }));

        // Send notification to approvers (simplified - would need user lookup by role)
        await storage.createEmailNotification({
          recipientId: userId, // This should be the actual approver
          subject: `New Document Pending Approval: ${document.name}`,
          body: `A new document "${document.name}" has been submitted and requires your approval.`,
          type: "task_assignment",
        });
      }

      // Create audit log
      await storage.createAuditLog({
        entityType: "document",
        entityId: document.id,
        action: "submitted",
        userId,
        changes: { name: document.name, status: document.status },
      });

      res.json({ document, filePath });
    } catch (error) {
      console.error("Error creating document:", error);
      res.status(500).json({ message: "Failed to create document" });
    }
  });

  app.get("/api/documents/:id", isAuthenticated, async (req, res) => {
    try {
      const document = await storage.getDocumentById(req.params.id);
      if (!document) {
        return res.status(404).json({ message: "Document not found" });
      }

      const versions = await storage.getDocumentVersions(document.id);
      const approvals = await storage.getApprovals(document.id);
      
      res.json({ ...document, versions, approvals });
    } catch (error) {
      console.error("Error fetching document:", error);
      res.status(500).json({ message: "Failed to fetch document" });
    }
  });

  // Approval routes
  app.post("/api/documents/:id/approve", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.claims?.sub;
      const documentId = req.params.id;
      const { action, comments } = req.body; // "approved", "rejected", "changes_requested"

      const document = await storage.getDocumentById(documentId);
      if (!document) {
        return res.status(404).json({ message: "Document not found" });
      }

      // Validate document is in approvable state
      if (!document.currentStageId || !['pending', 'in_review'].includes(document.status)) {
        return res.status(400).json({ message: "Document is not in an approvable state" });
      }

      // Get the current stage to check required approver role
      const stages = await storage.getWorkflowStages(document.workflowId);
      const currentStage = stages.find(s => s.id === document.currentStageId);
      if (!currentStage) {
        return res.status(404).json({ message: "Current approval stage not found" });
      }

      // Check if user is authorized for this specific stage
      const currentUser = await storage.getUser(userId);
      if (!currentUser) {
        return res.status(401).json({ message: "User not found" });
      }

      // Admin can approve any stage, otherwise must match stage's required approver role
      const canApprove = currentUser.role === 'admin' || currentUser.role === currentStage.approverRole;
      if (!canApprove) {
        return res.status(403).json({ 
          message: `Only ${currentStage.approverRole} role or admin can approve this stage` 
        });
      }

      // Create approval record
      const approval = await storage.createApproval({
        documentId,
        stageId: document.currentStageId!,
        approverId: userId,
        action,
        comments,
      });

      // Update document status
      let newStatus = document.status;
      if (action === "approved") {
        // Check if there are more stages
        const stages = await storage.getWorkflowStages(document.workflowId);
        const currentStageIndex = stages.findIndex(s => s.id === document.currentStageId);
        
        if (currentStageIndex < stages.length - 1) {
          // Move to next stage
          const nextStage = stages[currentStageIndex + 1];
          await storage.updateDocument(documentId, updateDocumentSchema.parse({
            currentStageId: nextStage.id,
          }));
        } else {
          // Final approval
          newStatus = "approved";
          await storage.updateDocument(documentId, updateDocumentSchema.parse({
            status: newStatus,
            currentStageId: null,
          }));
        }
      } else if (action === "rejected") {
        newStatus = "rejected";
        await storage.updateDocument(documentId, updateDocumentSchema.parse({
          status: newStatus,
          currentStageId: null,
        }));
      } else if (action === "changes_requested") {
        newStatus = "requires_changes";
        await storage.updateDocument(documentId, updateDocumentSchema.parse({
          status: newStatus,
        }));
      }

      // Create audit log
      await storage.createAuditLog({
        entityType: "document",
        entityId: documentId,
        action: `${action}_by_approver`,
        userId,
        changes: { status: newStatus, comments },
      });

      // Send notification to document submitter
      const submitter = await storage.getUser(document.submittedBy);
      if (submitter?.email) {
        const approver = await storage.getUser(userId);
        await emailService.sendApprovalNotificationEmail(
          submitter.email,
          document.name,
          action,
          `${approver?.firstName} ${approver?.lastName}`
        );
      }

      res.json({ success: true, approval });
    } catch (error) {
      console.error("Error processing approval:", error);
      res.status(500).json({ message: "Failed to process approval" });
    }
  });

  // Dashboard routes
  app.get("/api/dashboard/stats", isAuthenticated, async (req, res) => {
    try {
      const userId = req.user?.claims?.sub;
      const stats = await storage.getDashboardStats(userId);
      res.json(stats);
    } catch (error) {
      console.error("Error fetching dashboard stats:", error);
      res.status(500).json({ message: "Failed to fetch dashboard stats" });
    }
  });

  app.get("/api/dashboard/pending-approvals", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.claims?.sub;
      const currentUser = await storage.getUser(userId);
      
      if (!currentUser) {
        return res.status(401).json({ message: "User not found" });
      }

      // Admin can see all pending approvals, others only see ones they can approve
      const pendingApprovals = await storage.getPendingApprovals(
        currentUser.role === 'admin' ? undefined : currentUser.role
      );
      res.json(pendingApprovals);
    } catch (error) {
      console.error("Error fetching pending approvals:", error);
      res.status(500).json({ message: "Failed to fetch pending approvals" });
    }
  });

  app.get("/api/dashboard/recent-activity", isAuthenticated, async (req, res) => {
    try {
      const recentActivity = await storage.getAuditLogs();
      res.json(recentActivity);
    } catch (error) {
      console.error("Error fetching recent activity:", error);
      res.status(500).json({ message: "Failed to fetch recent activity" });
    }
  });

  // User management routes (admin only)
  app.get("/api/users", isAuthenticated, async (req: any, res) => {
    try {
      const currentUser = await storage.getUser((req.user as any).claims.sub);
      if (currentUser?.role !== "admin") {
        return res.status(403).json({ message: "Access denied" });
      }

      const allUsers = await storage.getAllUsers();
      res.json(allUsers);
    } catch (error) {
      console.error("Error fetching users:", error);
      res.status(500).json({ message: "Failed to fetch users" });
    }
  });

  // Email notification processing (background job)
  app.post("/api/process-emails", isAuthenticated, async (req: any, res) => {
    try {
      const pendingEmails = await storage.getPendingEmailNotifications();
      
      for (const email of pendingEmails) {
        // Get recipient's actual email address
        const recipient = await storage.getUser(email.recipientId);
        if (!recipient?.email) {
          console.log('Skipping email notification - no recipient email for user:', email.recipientId);
          continue;
        }
        
        console.log('Processing email notification:', {
          id: email.id,
          to: recipient.email,
          subject: email.subject,
          type: email.type
        });
        
        const success = await sendEmail({
          to: recipient.email,
          from: process.env.FROM_EMAIL || "noreply@example.com",
          subject: email.subject,
          html: email.body,
        });

        if (success) {
          console.log('Email sent successfully, marking as sent:', email.id);
          await storage.markEmailAsSent(email.id);
        } else {
          console.error('Email failed to send, leaving as pending:', email.id);
        }
      }

      const successCount = await storage.getPendingEmailNotifications().then(emails => pendingEmails.length - emails.length);
      console.log(`Email processing completed. Processed: ${pendingEmails.length}, Success: ${successCount}`);
      res.json({ processed: pendingEmails.length, successful: successCount });
    } catch (error) {
      console.error("Error processing emails:", error);
      res.status(500).json({ message: "Failed to process emails" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
