import { MailService } from '@sendgrid/mail';

if (!process.env.SENDGRID_API_KEY) {
  throw new Error("SENDGRID_API_KEY environment variable must be set");
}

const mailService = new MailService();
mailService.setApiKey(process.env.SENDGRID_API_KEY);

interface EmailParams {
  to: string;
  from: string;
  subject: string;
  text?: string;
  html?: string;
}

export async function sendEmail(params: EmailParams): Promise<boolean> {
  try {
    console.log('Attempting to send email:', {
      to: params.to,
      from: params.from || "noreply@flowdocs.com",
      subject: params.subject,
      hasHtml: !!params.html,
      hasText: !!params.text
    });
    
    const emailData = {
      to: params.to,
      from: params.from || "noreply@flowdocs.com",
      subject: params.subject,
      ...(params.html && { html: params.html }),
      ...(params.text && { text: params.text })
    };
    
    await mailService.send(emailData);
    console.log('Email sent successfully to:', params.to);
    return true;
  } catch (error: any) {
    console.error('SendGrid email error details:', {
      message: error.message,
      code: error.code,
      statusCode: error.response?.statusCode,
      body: error.response?.body,
      to: params.to,
      from: params.from || "noreply@flowdocs.com"
    });
    return false;
  }
}

export class EmailService {
  private fromEmail = process.env.FROM_EMAIL || "noreply@flowdocs.com";

  async sendTaskAssignmentEmail(recipientEmail: string, documentName: string, workflowName: string): Promise<boolean> {
    const subject = `New Document Pending Your Approval: ${documentName}`;
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #1f40b3;">Document Approval Required</h2>
        <p>A new document has been submitted and requires your approval:</p>
        <div style="background: #f8f9fa; padding: 16px; border-radius: 8px; margin: 16px 0;">
          <p><strong>Document:</strong> ${documentName}</p>
          <p><strong>Workflow:</strong> ${workflowName}</p>
        </div>
        <p>Please log in to FlowDocs to review and approve this document.</p>
        <a href="${process.env.APP_URL || 'https://flowdocs.com'}/my-tasks" 
           style="display: inline-block; background: #1f40b3; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px;">
          Review Document
        </a>
      </div>
    `;

    return await sendEmail({
      to: recipientEmail,
      from: this.fromEmail,
      subject,
      html,
    });
  }

  async sendApprovalNotificationEmail(recipientEmail: string, documentName: string, action: string, approverName: string): Promise<boolean> {
    const subject = `Document ${action}: ${documentName}`;
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #1f40b3;">Document Status Update</h2>
        <p>Your document has been ${action.toLowerCase()}:</p>
        <div style="background: #f8f9fa; padding: 16px; border-radius: 8px; margin: 16px 0;">
          <p><strong>Document:</strong> ${documentName}</p>
          <p><strong>Action:</strong> ${action}</p>
          <p><strong>Approved by:</strong> ${approverName}</p>
        </div>
        <a href="${process.env.APP_URL || 'https://flowdocs.com'}/documents" 
           style="display: inline-block; background: #1f40b3; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px;">
          View Document
        </a>
      </div>
    `;

    return await sendEmail({
      to: recipientEmail,
      from: this.fromEmail,
      subject,
      html,
    });
  }
}

export const emailService = new EmailService();
