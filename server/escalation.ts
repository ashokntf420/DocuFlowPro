import { storage } from "./storage";
import { sendEmail } from "./emailService";
import { db } from "./db";
import { documents, workflowStages, workflowNodes, users } from "@shared/schema";
import { eq, and, or, sql, lt } from "drizzle-orm";

export async function runEscalationCheck(): Promise<void> {
  console.log("[Escalation] Running SLA violation check...");
  
  try {
    const now = new Date();
    
    // Find documents with pending/in_review status that may have exceeded SLA
    const pendingDocs = await db
      .select({
        docId: documents.id,
        docName: documents.name,
        docStatus: documents.status,
        docUpdatedAt: documents.updatedAt,
        submittedBy: documents.submittedBy,
        workflowId: documents.workflowId,
        currentStageId: documents.currentStageId,
        currentNodeId: documents.currentNodeId,
        stageEscalationHours: workflowStages.escalationHours,
        nodeEscalationHours: workflowNodes.escalationHours,
      })
      .from(documents)
      .leftJoin(workflowStages, eq(documents.currentStageId, workflowStages.id))
      .leftJoin(workflowNodes, eq(documents.currentNodeId, workflowNodes.id))
      .where(
        and(
          or(
            eq(documents.status, "pending"),
            eq(documents.status, "in_review")
          ),
          or(
            sql`${documents.currentStageId} IS NOT NULL`,
            sql`${documents.currentNodeId} IS NOT NULL`
          )
        )
      );

    let escalatedCount = 0;

    for (const doc of pendingDocs) {
      // Determine escalation hours (from node or stage)
      const escalationHours = doc.nodeEscalationHours || doc.stageEscalationHours || 24;
      const updatedAt = doc.docUpdatedAt ? new Date(doc.docUpdatedAt) : now;
      const hoursSinceUpdate = (now.getTime() - updatedAt.getTime()) / (1000 * 60 * 60);

      if (hoursSinceUpdate > escalationHours) {
        // SLA violated - trigger escalation
        console.log(`[Escalation] Document ${doc.docId} (${doc.docName}) exceeded SLA of ${escalationHours} hours`);

        // Create audit log for escalation (use submitter as the reference user since system actions don't have a user)
        if (doc.submittedBy) {
          await storage.createAuditLog({
            entityType: "document",
            entityId: doc.docId,
            action: "escalated",
            userId: doc.submittedBy, // Use submitter for audit trail since escalation is system-initiated
            changes: {
              reason: "SLA_EXCEEDED",
              hoursSinceUpdate: Math.round(hoursSinceUpdate),
              escalationHours,
              systemInitiated: true,
            },
          });
        }

        // Get admins to notify about escalation
        const allUsers = await storage.getAllUsers();
        const admins = allUsers.filter(u => u.role === "admin");

        // Send escalation notification to admins
        for (const admin of admins) {
          if (admin.email) {
            await storage.createEmailNotification({
              recipientId: admin.id,
              subject: `[URGENT] Document Escalation: ${doc.docName}`,
              body: `Document "${doc.docName}" has been pending approval for ${Math.round(hoursSinceUpdate)} hours, exceeding the SLA of ${escalationHours} hours. Please review immediately.`,
              type: "escalation",
            });

            // Send immediate email
            try {
              await sendEmail({
                to: admin.email,
                subject: `[URGENT] Document Escalation: ${doc.docName}`,
                html: `
                  <h2>Document Escalation Alert</h2>
                  <p>Document <strong>"${doc.docName}"</strong> has been pending approval for <strong>${Math.round(hoursSinceUpdate)} hours</strong>.</p>
                  <p>This exceeds the configured SLA of ${escalationHours} hours.</p>
                  <p><strong>Please review and take action immediately.</strong></p>
                `,
              });
            } catch (emailError) {
              console.error(`[Escalation] Failed to send escalation email to ${admin.email}:`, emailError);
            }
          }
        }

        // Also notify the document submitter
        if (doc.submittedBy) {
          const submitter = await storage.getUser(doc.submittedBy);
          if (submitter?.email) {
            await storage.createEmailNotification({
              recipientId: submitter.id,
              subject: `Your document "${doc.docName}" has been escalated`,
              body: `Your document "${doc.docName}" has been pending approval for ${Math.round(hoursSinceUpdate)} hours. It has been escalated to administrators for urgent review.`,
              type: "status_update",
            });
          }
        }

        escalatedCount++;
      }
    }

    console.log(`[Escalation] Check complete. ${escalatedCount} document(s) escalated.`);
  } catch (error) {
    console.error("[Escalation] Error running escalation check:", error);
  }
}

export function startEscalationCron(): void {
  console.log("[Escalation] Starting escalation cron job (runs every hour)");
  
  // Run immediately on startup
  runEscalationCheck();
  
  // Then run every hour (3600000 ms)
  setInterval(() => {
    runEscalationCheck();
  }, 60 * 60 * 1000);
}
