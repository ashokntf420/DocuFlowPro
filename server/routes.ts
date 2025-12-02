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

      // Create workflow stages (legacy support)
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

      // Create workflow nodes (graph-based workflow)
      if (req.body.nodes && Array.isArray(req.body.nodes)) {
        for (const nodeData of req.body.nodes) {
          await storage.createWorkflowNode({
            id: nodeData.id, // Use the frontend-provided ID
            workflowId: workflow.id,
            type: nodeData.type,
            name: nodeData.name,
            description: nodeData.description,
            position: nodeData.position,
            config: nodeData.config,
            approverRole: nodeData.approverRole,
            escalationHours: nodeData.escalationHours,
          });
        }
      }

      // Create workflow connections (graph-based workflow)
      if (req.body.connections && Array.isArray(req.body.connections)) {
        for (const connData of req.body.connections) {
          await storage.createWorkflowConnection({
            workflowId: workflow.id,
            sourceNodeId: connData.sourceNodeId,
            targetNodeId: connData.targetNodeId,
            label: connData.label,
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
      const nodes = await storage.getWorkflowNodes(workflow.id);
      const connections = await storage.getWorkflowConnections(workflow.id);
      
      res.json({ ...workflow, stages, nodes, connections });
    } catch (error) {
      console.error("Error fetching workflow:", error);
      res.status(500).json({ message: "Failed to fetch workflow" });
    }
  });

  app.put("/api/workflows/:id", isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      const userId = req.user?.claims?.sub;
      
      // Check if user is admin
      const currentUser = await storage.getUser(userId);
      if (currentUser?.role !== "admin") {
        return res.status(403).json({ message: "Only admins can modify workflows" });
      }

      // Update basic workflow properties
      const { nodes, connections, stages, ...workflowData } = req.body;
      if (Object.keys(workflowData).length > 0) {
        await storage.updateWorkflow(id, workflowData);
      }

      // Handle workflow nodes if provided
      if (nodes && Array.isArray(nodes)) {
        const existingNodes = await storage.getWorkflowNodes(id);
        const existingNodeMap = new Map(existingNodes.map(node => [node.id, node]));
        const incomingNodeIds = new Set(nodes.map(node => node.id));
        
        // Delete nodes that are no longer present
        for (const existingNode of existingNodes) {
          if (!incomingNodeIds.has(existingNode.id)) {
            await storage.deleteWorkflowNode(existingNode.id);
          }
        }
        
        // Upsert nodes (update existing, create new)
        for (const nodeData of nodes) {
          const existingNode = existingNodeMap.get(nodeData.id);
          
          if (existingNode) {
            // Update existing node
            await storage.updateWorkflowNode(nodeData.id, {
              type: nodeData.type,
              name: nodeData.name,
              description: nodeData.description,
              position: nodeData.position,
              config: nodeData.config,
              approverRole: nodeData.approverRole,
              escalationHours: nodeData.escalationHours,
            });
          } else {
            // Create new node with the provided ID
            await storage.createWorkflowNode({
              id: nodeData.id, // Use the frontend-provided ID
              workflowId: id,
              type: nodeData.type,
              name: nodeData.name,
              description: nodeData.description,
              position: nodeData.position,
              config: nodeData.config,
              approverRole: nodeData.approverRole,
              escalationHours: nodeData.escalationHours,
            });
          }
        }
      }

      // Handle workflow connections if provided
      if (connections && Array.isArray(connections)) {
        const existingConnections = await storage.getWorkflowConnections(id);
        
        // Delete existing connections
        for (const conn of existingConnections) {
          await storage.deleteWorkflowConnection(conn.id);
        }
        
        // Create new connections
        for (const connData of connections) {
          await storage.createWorkflowConnection({
            workflowId: id,
            sourceNodeId: connData.sourceNodeId,
            targetNodeId: connData.targetNodeId,
            label: connData.label,
            condition: connData.condition,
          });
        }
      }

      // Get updated workflow with all relations
      const updatedWorkflow = await storage.getWorkflowById(id);
      const updatedStages = await storage.getWorkflowStages(id);
      const updatedNodes = await storage.getWorkflowNodes(id);
      const updatedConnections = await storage.getWorkflowConnections(id);
      
      // Create audit log
      await storage.createAuditLog({
        entityType: "workflow",
        entityId: id,
        action: "updated",
        userId,
        changes: { name: updatedWorkflow?.name },
      });
      
      res.json({ ...updatedWorkflow, stages: updatedStages, nodes: updatedNodes, connections: updatedConnections });
    } catch (error) {
      console.error("Error updating workflow:", error);
      res.status(500).json({ message: "Failed to update workflow" });
    }
  });

  app.patch("/api/workflows/:id/status", isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      const { status } = req.body;
      const userId = req.user?.claims?.sub;
      
      // Check if user is admin
      const currentUser = await storage.getUser(userId);
      if (currentUser?.role !== "admin") {
        return res.status(403).json({ message: "Only admins can modify workflow status" });
      }

      // Validate status value
      if (!['draft', 'published', 'active', 'inactive'].includes(status)) {
        return res.status(400).json({ message: "Invalid status value" });
      }

      // Update workflow status
      const updatedWorkflow = await storage.updateWorkflow(id, { status });
      
      // Create audit log
      await storage.createAuditLog({
        entityType: "workflow",
        entityId: id,
        action: "status_updated",
        userId,
        changes: { status },
      });
      
      res.json({ success: true, workflow: updatedWorkflow });
    } catch (error) {
      console.error("Error updating workflow status:", error);
      res.status(500).json({ message: "Failed to update workflow status" });
    }
  });

  // Workflow nodes API
  app.post("/api/workflows/:workflowId/nodes", isAuthenticated, async (req: any, res) => {
    try {
      const { workflowId } = req.params;
      const userId = req.user?.claims?.sub;
      
      // Check if user is admin
      const currentUser = await storage.getUser(userId);
      if (currentUser?.role !== "admin") {
        return res.status(403).json({ message: "Only admins can modify workflows" });
      }

      const nodeData = {
        workflowId,
        ...req.body,
      };

      const node = await storage.createWorkflowNode(nodeData);
      res.json(node);
    } catch (error) {
      console.error("Error creating workflow node:", error);
      res.status(500).json({ message: "Failed to create workflow node" });
    }
  });

  app.put("/api/workflows/:workflowId/nodes/:nodeId", isAuthenticated, async (req: any, res) => {
    try {
      const { nodeId } = req.params;
      const userId = req.user?.claims?.sub;
      
      // Check if user is admin
      const currentUser = await storage.getUser(userId);
      if (currentUser?.role !== "admin") {
        return res.status(403).json({ message: "Only admins can modify workflows" });
      }

      const node = await storage.updateWorkflowNode(nodeId, req.body);
      res.json(node);
    } catch (error) {
      console.error("Error updating workflow node:", error);
      res.status(500).json({ message: "Failed to update workflow node" });
    }
  });

  app.delete("/api/workflows/:workflowId/nodes/:nodeId", isAuthenticated, async (req: any, res) => {
    try {
      const { nodeId } = req.params;
      const userId = req.user?.claims?.sub;
      
      // Check if user is admin
      const currentUser = await storage.getUser(userId);
      if (currentUser?.role !== "admin") {
        return res.status(403).json({ message: "Only admins can modify workflows" });
      }

      await storage.deleteWorkflowNode(nodeId);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting workflow node:", error);
      res.status(500).json({ message: "Failed to delete workflow node" });
    }
  });

  // Workflow connections API
  app.post("/api/workflows/:workflowId/connections", isAuthenticated, async (req: any, res) => {
    try {
      const { workflowId } = req.params;
      const userId = req.user?.claims?.sub;
      
      // Check if user is admin
      const currentUser = await storage.getUser(userId);
      if (currentUser?.role !== "admin") {
        return res.status(403).json({ message: "Only admins can modify workflows" });
      }

      const connectionData = {
        workflowId,
        ...req.body,
      };

      const connection = await storage.createWorkflowConnection(connectionData);
      res.json(connection);
    } catch (error) {
      console.error("Error creating workflow connection:", error);
      res.status(500).json({ message: "Failed to create workflow connection" });
    }
  });

  app.put("/api/workflows/:workflowId/connections/:connectionId", isAuthenticated, async (req: any, res) => {
    try {
      const { connectionId } = req.params;
      const userId = req.user?.claims?.sub;
      
      // Check if user is admin
      const currentUser = await storage.getUser(userId);
      if (currentUser?.role !== "admin") {
        return res.status(403).json({ message: "Only admins can modify workflows" });
      }

      const connection = await storage.updateWorkflowConnection(connectionId, req.body);
      res.json(connection);
    } catch (error) {
      console.error("Error updating workflow connection:", error);
      res.status(500).json({ message: "Failed to update workflow connection" });
    }
  });

  app.delete("/api/workflows/:workflowId/connections/:connectionId", isAuthenticated, async (req: any, res) => {
    try {
      const { connectionId } = req.params;
      const userId = req.user?.claims?.sub;
      
      // Check if user is admin
      const currentUser = await storage.getUser(userId);
      if (currentUser?.role !== "admin") {
        return res.status(403).json({ message: "Only admins can modify workflows" });
      }

      await storage.deleteWorkflowConnection(connectionId);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting workflow connection:", error);
      res.status(500).json({ message: "Failed to delete workflow connection" });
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

      // Get submitter for condition context
      const submitter = await storage.getUser(userId);
      const conditionContext = {
        document,
        submitter: submitter || undefined,
        metadata: (document.metadata as Record<string, any>) || {},
      };

      // Try graph-based initialization first (new approach)
      console.log(`[Graph Traversal] Looking for start node in workflow ${document.workflowId}`);
      const startNode = await storage.getStartNode(document.workflowId);
      console.log(`[Graph Traversal] Start node found:`, startNode ? { id: startNode.id, type: startNode.type, name: startNode.name } : null);
      
      if (startNode) {
        // Graph-based workflow - traverse from Start to first approval node
        console.log(`[Graph Traversal] Getting next node from start node ${startNode.id}`);
        let currentNode = await storage.getNextNode(startNode.id, document.workflowId, conditionContext);
        console.log(`[Graph Traversal] Next node after start:`, currentNode ? { id: currentNode.id, type: currentNode.type, name: currentNode.name } : null);
        
        // Auto-advance through condition and action nodes until we reach approval or end
        while (currentNode && (currentNode.type === 'condition' || currentNode.type === 'action')) {
          await storage.createAuditLog({
            entityType: "document",
            entityId: document.id,
            action: `traversed_${currentNode.type}_node`,
            userId,
            changes: { nodeId: currentNode.id, nodeName: currentNode.name },
          });
          currentNode = await storage.getNextNode(currentNode.id, document.workflowId, conditionContext);
        }

        if (currentNode && currentNode.type === 'approval') {
          // Found first approval node - set document to this node
          await storage.updateDocument(document.id, updateDocumentSchema.parse({
            currentNodeId: currentNode.id,
            status: "in_review",
          }));

          // Send notification to approvers for this node's role
          await storage.createEmailNotification({
            recipientId: userId, // This should be users with currentNode.approverRole
            subject: `New Document Pending Approval: ${document.name}`,
            body: `A new document "${document.name}" has been submitted and requires your approval.`,
            type: "task_assignment",
          });
        } else if (currentNode && currentNode.type === 'end') {
          // Workflow has no approval nodes - auto-approve
          await storage.updateDocument(document.id, updateDocumentSchema.parse({
            status: "approved",
          }));
        }
      } else {
        // Fallback to legacy linear stages (backward compatibility)
        const stages = await storage.getWorkflowStages(document.workflowId);
        if (stages.length > 0) {
          const firstStage = stages[0];
          await storage.updateDocument(document.id, updateDocumentSchema.parse({
            currentStageId: firstStage.id,
            status: "in_review",
          }));

          await storage.createEmailNotification({
            recipientId: userId,
            subject: `New Document Pending Approval: ${document.name}`,
            body: `A new document "${document.name}" has been submitted and requires your approval.`,
            type: "task_assignment",
          });
        }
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

  // Document versioning API - Upload new version to existing document
  app.post("/api/documents/:id/versions", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.claims?.sub;
      const documentId = req.params.id;
      const { fileURL } = req.body;

      if (!fileURL) {
        return res.status(400).json({ message: "fileURL is required" });
      }

      // Get existing document
      const document = await storage.getDocumentById(documentId);
      if (!document) {
        return res.status(404).json({ message: "Document not found" });
      }

      // Check authorization - only submitter or admin can upload new versions
      const currentUser = await storage.getUser(userId);
      if (!currentUser) {
        return res.status(401).json({ message: "User not found" });
      }

      const canUploadVersion = currentUser.role === 'admin' || document.submittedBy === userId;
      if (!canUploadVersion) {
        return res.status(403).json({ message: "Only the document submitter or admin can upload new versions" });
      }

      // Get current version count
      const existingVersions = await storage.getDocumentVersions(documentId);
      const nextVersion = existingVersions.length + 1;

      // Set up file path with ACL
      const objectStorageService = new ObjectStorageService();
      const filePath = await objectStorageService.trySetObjectEntityAclPolicy(
        fileURL,
        {
          owner: userId,
          visibility: "private",
        }
      );

      // Create version record
      const version = await storage.createDocumentVersion({
        documentId,
        version: nextVersion,
        filePath,
        uploadedBy: userId,
      });

      // Update the main document's file path to the new version
      await storage.updateDocument(documentId, updateDocumentSchema.parse({
        filePath,
      }));

      // If document was rejected or requires changes, reset to pending for re-review
      if (['rejected', 'requires_changes'].includes(document.status)) {
        // Find the first approval stage/node to restart the workflow
        const startNode = await storage.getStartNode(document.workflowId);
        
        if (startNode && document.currentNodeId) {
          // Graph-based workflow - restart from first approval node
          const conditionContext = {
            document,
            submitter: await storage.getUser(document.submittedBy) || undefined,
            metadata: (document.metadata as Record<string, any>) || {},
          };

          let currentNode = await storage.getNextNode(startNode.id, document.workflowId, conditionContext);
          
          // Auto-advance through condition/action nodes
          while (currentNode && (currentNode.type === 'condition' || currentNode.type === 'action')) {
            currentNode = await storage.getNextNode(currentNode.id, document.workflowId, conditionContext);
          }

          if (currentNode && currentNode.type === 'approval') {
            await storage.updateDocument(documentId, updateDocumentSchema.parse({
              status: "in_review",
              currentNodeId: currentNode.id,
            }));
          }
        } else {
          // Linear workflow - restart from first stage
          const stages = await storage.getWorkflowStages(document.workflowId);
          if (stages.length > 0) {
            await storage.updateDocument(documentId, updateDocumentSchema.parse({
              status: "in_review",
              currentStageId: stages[0].id,
            }));
          }
        }
      }

      // Create audit log
      await storage.createAuditLog({
        entityType: "document",
        entityId: documentId,
        action: "new_version_uploaded",
        userId,
        changes: { version: nextVersion, filePath },
      });

      res.json({ version, message: "New version uploaded successfully" });
    } catch (error) {
      console.error("Error uploading document version:", error);
      res.status(500).json({ message: "Failed to upload document version" });
    }
  });

  // Get document versions
  app.get("/api/documents/:id/versions", isAuthenticated, async (req, res) => {
    try {
      const document = await storage.getDocumentById(req.params.id);
      if (!document) {
        return res.status(404).json({ message: "Document not found" });
      }

      const versions = await storage.getDocumentVersions(document.id);
      res.json(versions);
    } catch (error) {
      console.error("Error fetching document versions:", error);
      res.status(500).json({ message: "Failed to fetch document versions" });
    }
  });

  // Approval routes - Graph-based traversal engine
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
      const hasActiveNode = document.currentNodeId || document.currentStageId;
      if (!hasActiveNode || !['pending', 'in_review'].includes(document.status)) {
        return res.status(400).json({ message: "Document is not in an approvable state" });
      }

      const currentUser = await storage.getUser(userId);
      if (!currentUser) {
        return res.status(401).json({ message: "User not found" });
      }

      // Get submitter for condition evaluation context
      const submitter = await storage.getUser(document.submittedBy);

      // Check authorization based on current node (graph-based) or stage (legacy)
      let currentApproverRole: string | null = null;
      let currentStageId = document.currentStageId;

      if (document.currentNodeId) {
        // Graph-based workflow - get current node
        const nodes = await storage.getWorkflowNodes(document.workflowId);
        const currentNode = nodes.find(n => n.id === document.currentNodeId);
        
        if (currentNode && currentNode.type === 'approval') {
          currentApproverRole = currentNode.approverRole || null;
        }
      } else if (document.currentStageId) {
        // Legacy linear workflow - get current stage
        const stages = await storage.getWorkflowStages(document.workflowId);
        const currentStage = stages.find(s => s.id === document.currentStageId);
        if (currentStage) {
          currentApproverRole = currentStage.approverRole;
        }
      }

      // Admin can approve any stage, otherwise must match required approver role
      const canApprove = currentUser.role === 'admin' || 
        (currentApproverRole && currentUser.role === currentApproverRole);
      
      if (!canApprove) {
        return res.status(403).json({ 
          message: `Only ${currentApproverRole || 'authorized users'} or admin can approve this document` 
        });
      }

      // Create approval record - use nodeId for graph workflows, stageId for legacy
      const approvalData: {
        documentId: string;
        stageId?: string;
        nodeId?: string;
        approverId: string;
        action: string;
        comments?: string;
      } = {
        documentId,
        approverId: userId,
        action,
        comments,
      };
      
      if (document.currentNodeId) {
        approvalData.nodeId = document.currentNodeId;
      } else if (document.currentStageId) {
        approvalData.stageId = document.currentStageId;
      }

      const approval = await storage.createApproval(approvalData);

      // Build condition context for graph traversal
      const conditionContext = {
        document,
        submitter: submitter || undefined,
        metadata: (document.metadata as Record<string, any>) || {},
      };

      // Process approval action with graph traversal
      let newStatus = document.status;
      let newNodeId: string | null = document.currentNodeId;
      let newStageId: string | null = document.currentStageId;

      if (action === "approved") {
        // Use graph-based traversal if currentNodeId exists
        if (document.currentNodeId) {
          // Traverse to next node using graph engine
          let nextNode = await storage.getNextNode(document.currentNodeId, document.workflowId, conditionContext);

          // Auto-advance through condition and action nodes until we hit approval or end
          while (nextNode && (nextNode.type === 'condition' || nextNode.type === 'action')) {
            // Log traversal for audit
            await storage.createAuditLog({
              entityType: "document",
              entityId: documentId,
              action: `traversed_${nextNode.type}_node`,
              userId,
              changes: { nodeId: nextNode.id, nodeName: nextNode.name },
            });

            // Move to the next node
            nextNode = await storage.getNextNode(nextNode.id, document.workflowId, conditionContext);
          }

          if (!nextNode || nextNode.type === 'end') {
            // Reached end of workflow - final approval
            newStatus = "approved";
            newNodeId = null;
            newStageId = null;
          } else if (nextNode.type === 'approval') {
            // Move to next approval node
            newStatus = "in_review";
            newNodeId = nextNode.id;
          }

          await storage.updateDocument(documentId, updateDocumentSchema.parse({
            status: newStatus,
            currentNodeId: newNodeId,
            currentStageId: newStageId,
          }));
        } else {
          // Fallback to legacy linear stage progression
          const stages = await storage.getWorkflowStages(document.workflowId);
          const currentStageIndex = stages.findIndex(s => s.id === document.currentStageId);
          
          if (currentStageIndex < stages.length - 1) {
            const nextStage = stages[currentStageIndex + 1];
            newStageId = nextStage.id;
            await storage.updateDocument(documentId, updateDocumentSchema.parse({
              currentStageId: newStageId,
            }));
          } else {
            newStatus = "approved";
            await storage.updateDocument(documentId, updateDocumentSchema.parse({
              status: newStatus,
              currentStageId: null,
            }));
          }
        }
      } else if (action === "rejected") {
        newStatus = "rejected";
        await storage.updateDocument(documentId, updateDocumentSchema.parse({
          status: newStatus,
          currentNodeId: null,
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
        changes: { status: newStatus, comments, nodeId: newNodeId },
      });

      // Send notification to document submitter
      if (submitter?.email) {
        const approver = await storage.getUser(userId);
        await emailService.sendApprovalNotificationEmail(
          submitter.email,
          document.name,
          action,
          `${approver?.firstName} ${approver?.lastName}`
        );
      }

      res.json({ success: true, approval, newStatus, newNodeId });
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
      const currentUser = await storage.getUser(req.user?.claims?.sub);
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

  // Update user role (admin only)
  app.put("/api/users/:id/role", isAuthenticated, async (req: any, res) => {
    try {
      const currentUser = await storage.getUser(req.user?.claims?.sub);
      if (currentUser?.role !== "admin") {
        return res.status(403).json({ message: "Access denied" });
      }

      const { role } = req.body;
      if (!role || !['admin', 'approver', 'submitter'].includes(role)) {
        return res.status(400).json({ message: "Invalid role. Must be admin, approver, or submitter" });
      }

      const targetUser = await storage.getUser(req.params.id);
      if (!targetUser) {
        return res.status(404).json({ message: "User not found" });
      }

      const updatedUser = await storage.updateUserRole(req.params.id, role);
      
      // Create audit log
      await storage.createAuditLog({
        entityType: "user",
        entityId: req.params.id,
        action: "role_updated",
        userId: req.user?.claims?.sub,
        changes: { oldRole: targetUser.role, newRole: role },
      });

      res.json(updatedUser);
    } catch (error) {
      console.error("Error updating user role:", error);
      res.status(500).json({ message: "Failed to update user role" });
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
