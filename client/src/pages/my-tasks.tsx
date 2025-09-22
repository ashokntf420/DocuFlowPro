import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { useEffect } from "react";
import { isUnauthorizedError } from "@/lib/authUtils";
import Sidebar from "@/components/layout/sidebar";
import Header from "@/components/layout/header";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import DocumentApprovalActions from "@/components/documents/document-approval-actions";

export default function MyTasks() {
  const { toast } = useToast();
  const { isAuthenticated, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      toast({
        title: "Unauthorized",
        description: "You are logged out. Logging in again...",
        variant: "destructive",
      });
      setTimeout(() => {
        window.location.href = "/api/login";
      }, 500);
      return;
    }
  }, [isAuthenticated, isLoading, toast]);

  const { data: pendingTasks, isLoading: tasksLoading } = useQuery({
    queryKey: ["/api/dashboard/pending-approvals"],
    retry: false,
  });

  if (isLoading || !isAuthenticated) {
    return <div>Loading...</div>;
  }

  return (
    <div className="flex h-screen bg-background">
      <Sidebar />
      
      <div className="flex-1 flex flex-col overflow-hidden">
        <Header 
          title="My Tasks"
          subtitle="Documents pending your approval"
        />
        
        <main className="flex-1 overflow-auto p-6">
          <Card>
            <div className="p-6 border-b border-border">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-foreground">Pending Approvals</h3>
                <div className="flex items-center space-x-2">
                  <Input 
                    placeholder="Search documents..." 
                    className="w-48"
                    data-testid="input-search-tasks"
                  />
                  <Select>
                    <SelectTrigger className="w-40" data-testid="select-task-type">
                      <SelectValue placeholder="All Types" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Types</SelectItem>
                      <SelectItem value="purchase-orders">Purchase Orders</SelectItem>
                      <SelectItem value="contracts">Contracts</SelectItem>
                      <SelectItem value="invoices">Invoices</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
            
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-muted">
                  <tr>
                    <th className="text-left py-3 px-6 text-sm font-medium text-muted-foreground">Document</th>
                    <th className="text-left py-3 px-6 text-sm font-medium text-muted-foreground">Type</th>
                    <th className="text-left py-3 px-6 text-sm font-medium text-muted-foreground">Submitter</th>
                    <th className="text-left py-3 px-6 text-sm font-medium text-muted-foreground">Priority</th>
                    <th className="text-left py-3 px-6 text-sm font-medium text-muted-foreground">Submitted</th>
                    <th className="text-left py-3 px-6 text-sm font-medium text-muted-foreground">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {tasksLoading ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-muted-foreground">
                        Loading tasks...
                      </td>
                    </tr>
                  ) : !pendingTasks || pendingTasks.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-muted-foreground">
                        No pending tasks
                      </td>
                    </tr>
                  ) : (
                    pendingTasks.map((task: any) => (
                      <tr key={task.id} className="hover:bg-accent">
                        <td className="py-4 px-6">
                          <div className="flex items-center space-x-3">
                            <i className={`fas ${
                              task.type?.includes('pdf') ? 'fa-file-pdf text-red-500' :
                              task.type?.includes('doc') ? 'fa-file-word text-blue-500' :
                              'fa-file-excel text-green-500'
                            }`}></i>
                            <div>
                              <p className="text-sm font-medium text-foreground" data-testid={`task-name-${task.id}`}>
                                {task.name}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                In {task.workflow?.name || 'Unknown Workflow'}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-4 px-6">
                          <span className="status-badge bg-blue-100 text-blue-800" data-testid={`task-type-${task.id}`}>
                            {task.type}
                          </span>
                        </td>
                        <td className="py-4 px-6">
                          <div className="flex items-center space-x-2">
                            <div className="w-6 h-6 bg-secondary rounded-full flex items-center justify-center">
                              <span className="text-xs font-medium text-secondary-foreground">
                                {task.submitter?.firstName?.[0]}{task.submitter?.lastName?.[0]}
                              </span>
                            </div>
                            <span className="text-sm text-foreground" data-testid={`task-submitter-${task.id}`}>
                              {task.submitter?.firstName} {task.submitter?.lastName}
                            </span>
                          </div>
                        </td>
                        <td className="py-4 px-6">
                          <span className={`priority-${task.priority}`}>
                            <i className={`fas ${
                              task.priority === 'high' ? 'fa-exclamation-triangle' :
                              task.priority === 'medium' ? 'fa-minus-circle' :
                              'fa-circle'
                            } text-sm`}></i>
                            <span className="ml-1 text-sm font-medium" data-testid={`task-priority-${task.id}`}>
                              {task.priority}
                            </span>
                          </span>
                        </td>
                        <td className="py-4 px-6">
                          <span className="text-sm text-muted-foreground" data-testid={`task-date-${task.id}`}>
                            {new Date(task.createdAt).toLocaleDateString()}
                          </span>
                        </td>
                        <td className="py-4 px-6">
                          <DocumentApprovalActions documentId={task.id} />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </main>
      </div>
    </div>
  );
}
