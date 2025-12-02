# FlowDocs - Document Approval & Workflow Automation SaaS

## Overview

FlowDocs is a cloud-based document approval and workflow automation platform designed for SMBs (Small to Medium Businesses). The system enables teams to create custom approval workflows, manage documents, track approval processes, and automate notifications. The platform eliminates paper-based processes by providing a digital solution for document routing, approval hierarchies, and audit trails.

The application serves as a comprehensive workflow management system where users can submit documents, route them through predefined approval stages, and track their progress in real-time. It includes features for workflow design, document management, user administration, reporting, and compliance tracking.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript using Vite as the build tool
- **UI Library**: Radix UI components with shadcn/ui design system
- **Styling**: Tailwind CSS with CSS variables for theming
- **Routing**: Wouter for client-side routing
- **State Management**: TanStack Query (React Query) for server state management
- **Forms**: React Hook Form with Zod validation
- **Design Pattern**: Component-based architecture with reusable UI components

### Backend Architecture
- **Runtime**: Node.js with Express.js framework
- **Language**: TypeScript with ES modules
- **Database ORM**: Drizzle ORM for type-safe database operations
- **Authentication**: Replit's OIDC authentication with session management
- **API Design**: RESTful endpoints with consistent error handling
- **File Storage**: Google Cloud Storage integration for document storage
- **Email Service**: SendGrid for automated email notifications

### Database Schema Design
- **Primary Tables**: Users, Workflows, WorkflowStages, WorkflowNodes, WorkflowConnections, WorkflowConditions, Documents, DocumentVersions, Approvals, AuditLog
- **User Management**: Role-based access control (admin, approver, submitter)
- **Document Lifecycle**: Status tracking (pending, in_review, approved, rejected, requires_changes)
- **Workflow Engine**: Graph-based traversal engine with conditional routing (replaces linear stages)
- **Audit Trail**: Comprehensive logging of all user actions and system events

### Workflow Graph Engine (New Architecture)
- **Graph-Based Traversal**: Documents now traverse through workflow_nodes and workflow_connections instead of linear workflow_stages
- **Node Types**: start, approval, condition, action, end - each with specific behaviors
- **Condition Evaluation**: Supports field_equals, field_contains, user_role, document_type, priority_level, department, custom conditions
- **Connection Labels**: "Yes"/"No", "Approved"/"Rejected" for conditional branching
- **Backward Compatibility**: Legacy workflow_stages still supported for existing workflows (documents use currentNodeId OR currentStageId)
- **Auto-Advancement**: Condition and action nodes are automatically traversed until an approval or end node is reached
- **Storage Functions**: getWorkflowGraph(), evaluateConditions(), getNextNode(), getStartNode()

### Escalation System
- **Cron Job**: Hourly check for documents exceeding SLA (escalationHours)
- **Notifications**: Automatic email alerts to admins when documents exceed their SLA
- **Audit Logging**: All escalations are recorded in the audit trail

### Document Versioning
- **Version History**: Full version tracking for all documents
- **API Endpoint**: POST /api/documents/:id/versions for uploading new versions
- **Workflow Restart**: Documents with new versions automatically restart approval process if rejected/requires_changes

### Authentication and Authorization
- **Provider**: Replit OIDC authentication
- **Session Management**: PostgreSQL-backed sessions with connect-pg-simple
- **Security**: HTTP-only cookies, CSRF protection, secure session configuration
- **Role-Based Access**: Granular permissions based on user roles and workflow participation

### File Management System
- **Storage**: Google Cloud Storage with object-level access control
- **Security**: Custom ACL (Access Control List) implementation for file permissions
- **Upload**: Secure file upload with size limits and type validation
- **Access**: Protected file serving with authentication checks

### Notification System
- **Email Service**: SendGrid integration for automated notifications
- **Triggers**: Task assignments, approval requests, status updates, escalations
- **Templates**: HTML email templates for professional communication
- **Real-time**: In-app notifications for immediate user feedback

## External Dependencies

### Database
- **PostgreSQL**: Primary database using Neon serverless PostgreSQL
- **Connection**: WebSocket-based connection pooling for serverless compatibility
- **Migration**: Drizzle Kit for database schema management

### Cloud Services
- **Google Cloud Storage**: Document and file storage with enterprise-grade security
- **SendGrid**: Email delivery service for transactional emails and notifications
- **Neon Database**: Serverless PostgreSQL hosting with automatic scaling

### Authentication
- **Replit OIDC**: OpenID Connect authentication provider
- **Session Store**: PostgreSQL-backed session storage for scalability

### Development Tools
- **Vite**: Fast development server and build tool with HMR
- **TypeScript**: Static type checking across frontend and backend
- **ESBuild**: Fast bundling for production builds
- **Replit Integrations**: Development banner, error overlay, and cartographer for enhanced development experience

### UI and Styling
- **Radix UI**: Accessible, unstyled UI primitives
- **shadcn/ui**: Pre-built component library with consistent design
- **Tailwind CSS**: Utility-first CSS framework with custom design tokens
- **Lucide React**: Icon library for consistent iconography

### Form and Validation
- **React Hook Form**: Performant form library with minimal re-renders
- **Zod**: TypeScript-first schema validation
- **Hookform Resolvers**: Integration between React Hook Form and Zod

The architecture emphasizes type safety, developer experience, and scalability while maintaining simplicity for SMB users. The system is designed to handle growing document volumes and user bases through serverless technologies and efficient caching strategies.