import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { useEffect } from "react";
import { isUnauthorizedError } from "@/lib/authUtils";
import Sidebar from "@/components/layout/sidebar";
import Header from "@/components/layout/header";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import DocumentApprovalActions from "@/components/documents/document-approval-actions";
import WorkflowCreationModal from "@/components/workflow/workflow-creation-modal";
import { useState } from "react";

export default function Dashboard() {
  const { toast } = useToast();
  const { isAuthenticated, isLoading } = useAuth();
  const [showWorkflowModal, setShowWorkflowModal] = useState(false);

  // Redirect to login if not authenticated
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

  const { data: stats } = useQuery({
    queryKey: ["/api/dashboard/stats"],
    retry: false,
  });

  const { data: pendingApprovals } = useQuery({
    queryKey: ["/api/dashboard/pending-approvals"],
    retry: false,
  });

  const { data: recentActivity } = useQuery({
    queryKey: ["/api/dashboard/recent-activity"],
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
          title="Dashboard"
          subtitle="Welcome back! Here's what needs your attention."
          actions={
            <Button 
              onClick={() => setShowWorkflowModal(true)}
              className="bg-primary text-primary-foreground hover:bg-primary/90"
              data-testid="button-new-workflow"
            >
              <i className="fas fa-plus text-sm mr-2"></i>
              New Workflow
            </Button>
          }
        />
        
        <main className="flex-1 overflow-auto p-6">
          {/* Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-muted-foreground text-sm font-medium">Pending Approvals</p>
                    <p className="text-3xl font-bold text-foreground" data-testid="stat-pending-approvals">
                      {stats?.pendingApprovals || 0}
                    </p>
                  </div>
                  <div className="bg-orange-100 dark:bg-orange-900 p-3 rounded-full">
                    <i className="fas fa-clock text-orange-600 dark:text-orange-400"></i>
                  </div>
                </div>
                <div className="mt-4 flex items-center text-sm">
                  <span className="text-orange-600 font-medium">+2 from yesterday</span>
                </div>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-muted-foreground text-sm font-medium">Approved Today</p>
                    <p className="text-3xl font-bold text-foreground" data-testid="stat-approved-today">
                      {stats?.approvedToday || 0}
                    </p>
                  </div>
                  <div className="bg-green-100 dark:bg-green-900 p-3 rounded-full">
                    <i className="fas fa-check-circle text-green-600 dark:text-green-400"></i>
                  </div>
                </div>
                <div className="mt-4 flex items-center text-sm">
                  <span className="text-green-600 font-medium">+5 from yesterday</span>
                </div>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-muted-foreground text-sm font-medium">Active Workflows</p>
                    <p className="text-3xl font-bold text-foreground" data-testid="stat-active-workflows">
                      {stats?.activeWorkflows || 0}
                    </p>
                  </div>
                  <div className="bg-blue-100 dark:bg-blue-900 p-3 rounded-full">
                    <i className="fas fa-project-diagram text-blue-600 dark:text-blue-400"></i>
                  </div>
                </div>
                <div className="mt-4 flex items-center text-sm">
                  <span className="text-muted-foreground">Across 6 departments</span>
                </div>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-muted-foreground text-sm font-medium">Avg. Approval Time</p>
                    <p className="text-3xl font-bold text-foreground" data-testid="stat-avg-approval-time">
                      {stats?.avgApprovalTime || "N/A"}
                    </p>
                  </div>
                  <div className="bg-purple-100 dark:bg-purple-900 p-3 rounded-full">
                    <i className="fas fa-stopwatch text-purple-600 dark:text-purple-400"></i>
                  </div>
                </div>
                <div className="mt-4 flex items-center text-sm">
                  <span className="text-green-600 font-medium">-0.8h from last week</span>
                </div>
              </CardContent>
            </Card>
          </div>
          
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Pending Approvals Table */}
            <div className="lg:col-span-2 bg-card rounded-lg border border-border">
              <div className="p-6 border-b border-border">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold text-foreground">Pending Approvals</h3>
                  <div className="flex items-center space-x-2">
                    <Input 
                      placeholder="Search documents..." 
                      className="w-48"
                      data-testid="input-search-documents"
                    />
                    <Select>
                      <SelectTrigger className="w-40" data-testid="select-document-type">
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
                      <th className="text-left py-3 px-6 text-sm font-medium text-muted-foreground">Status</th>
                      <th className="text-left py-3 px-6 text-sm font-medium text-muted-foreground">Priority</th>
                      <th className="text-left py-3 px-6 text-sm font-medium text-muted-foreground">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {pendingApprovals?.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-muted-foreground">
                          No pending approvals
                        </td>
                      </tr>
                    ) : (
                      pendingApprovals?.map((approval: any) => (
                        <tr key={approval.id} className="hover:bg-accent">
                          <td className="py-4 px-6">
                            <div className="flex items-center space-x-3">
                              <i className={`fas ${
                                approval.type === 'pdf' ? 'fa-file-pdf text-red-500' :
                                approval.type === 'docx' ? 'fa-file-word text-blue-500' :
                                'fa-file-excel text-green-500'
                              }`}></i>
                              <div>
                                <p className="text-sm font-medium text-foreground" data-testid={`document-name-${approval.id}`}>
                                  {approval.name}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  Submitted {new Date(approval.createdAt).toLocaleDateString()}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-4 px-6">
                            <span className="status-badge bg-blue-100 text-blue-800" data-testid={`document-type-${approval.id}`}>
                              {approval.type}
                            </span>
                          </td>
                          <td className="py-4 px-6">
                            <div className="flex items-center space-x-2">
                              <div className="w-6 h-6 bg-secondary rounded-full flex items-center justify-center">
                                <span className="text-xs font-medium text-secondary-foreground">
                                  {approval.submitter?.firstName?.[0]}{approval.submitter?.lastName?.[0]}
                                </span>
                              </div>
                              <span className="text-sm text-foreground" data-testid={`submitter-name-${approval.id}`}>
                                {approval.submitter?.firstName} {approval.submitter?.lastName}
                              </span>
                            </div>
                          </td>
                          <td className="py-4 px-6">
                            <span className={`status-badge status-${approval.status}`} data-testid={`document-status-${approval.id}`}>
                              {approval.status.replace('_', ' ')}
                            </span>
                          </td>
                          <td className="py-4 px-6">
                            <span className={`priority-${approval.priority}`}>
                              <i className={`fas ${
                                approval.priority === 'high' ? 'fa-exclamation-triangle' :
                                approval.priority === 'medium' ? 'fa-minus-circle' :
                                'fa-circle'
                              } text-sm`}></i>
                              <span className="ml-1 text-sm font-medium" data-testid={`document-priority-${approval.id}`}>
                                {approval.priority}
                              </span>
                            </span>
                          </td>
                          <td className="py-4 px-6">
                            <DocumentApprovalActions documentId={approval.id} />
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
            
            <div className="space-y-6">
              {/* Recent Activity */}
              <Card>
                <div className="p-6 border-b border-border">
                  <h3 className="text-lg font-semibold text-foreground">Recent Activity</h3>
                </div>
                <div className="p-6 space-y-4">
                  {recentActivity?.length === 0 ? (
                    <p className="text-center text-muted-foreground">No recent activity</p>
                  ) : (
                    recentActivity?.slice(0, 5).map((activity: any, index: number) => (
                      <div key={activity.id || index} className="flex items-start space-x-3">
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                          activity.action === 'approved' ? 'bg-green-100 dark:bg-green-900' :
                          activity.action === 'submitted' ? 'bg-blue-100 dark:bg-blue-900' :
                          activity.action === 'rejected' ? 'bg-red-100 dark:bg-red-900' :
                          'bg-orange-100 dark:bg-orange-900'
                        }`}>
                          <i className={`fas ${
                            activity.action === 'approved' ? 'fa-check text-green-600 dark:text-green-400' :
                            activity.action === 'submitted' ? 'fa-upload text-blue-600 dark:text-blue-400' :
                            activity.action === 'rejected' ? 'fa-times text-red-600 dark:text-red-400' :
                            'fa-edit text-orange-600 dark:text-orange-400'
                          } text-sm`}></i>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm text-foreground">
                            <span className="font-medium">User</span> {activity.action} document
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {new Date(activity.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </Card>
              
              {/* Quick Actions */}
              <Card>
                <div className="p-6 border-b border-border">
                  <h3 className="text-lg font-semibold text-foreground">Quick Actions</h3>
                </div>
                <div className="p-6 space-y-3">
                  <Button 
                    variant="ghost" 
                    className="w-full justify-start h-auto p-3"
                    onClick={() => window.location.href = '/submit-document'}
                    data-testid="button-submit-document"
                  >
                    <div className="w-8 h-8 bg-primary/10 rounded-lg flex items-center justify-center mr-3">
                      <i className="fas fa-file-upload text-primary text-sm"></i>
                    </div>
                    <div className="text-left">
                      <p className="text-sm font-medium text-foreground">Submit Document</p>
                      <p className="text-xs text-muted-foreground">Upload a new document for approval</p>
                    </div>
                  </Button>
                  
                  <Button 
                    variant="ghost" 
                    className="w-full justify-start h-auto p-3"
                    onClick={() => setShowWorkflowModal(true)}
                    data-testid="button-create-workflow"
                  >
                    <div className="w-8 h-8 bg-green-100 dark:bg-green-900 rounded-lg flex items-center justify-center mr-3">
                      <i className="fas fa-project-diagram text-green-600 dark:text-green-400 text-sm"></i>
                    </div>
                    <div className="text-left">
                      <p className="text-sm font-medium text-foreground">Create Workflow</p>
                      <p className="text-xs text-muted-foreground">Design a new approval workflow</p>
                    </div>
                  </Button>
                  
                  <Button 
                    variant="ghost" 
                    className="w-full justify-start h-auto p-3"
                    onClick={() => window.location.href = '/reports'}
                    data-testid="button-view-reports"
                  >
                    <div className="w-8 h-8 bg-blue-100 dark:bg-blue-900 rounded-lg flex items-center justify-center mr-3">
                      <i className="fas fa-chart-line text-blue-600 dark:text-blue-400 text-sm"></i>
                    </div>
                    <div className="text-left">
                      <p className="text-sm font-medium text-foreground">View Reports</p>
                      <p className="text-xs text-muted-foreground">Analyze workflow performance</p>
                    </div>
                  </Button>
                </div>
              </Card>
            </div>
          </div>
        </main>
      </div>
      
      <WorkflowCreationModal 
        open={showWorkflowModal} 
        onOpenChange={setShowWorkflowModal} 
      />
    </div>
  );
}
