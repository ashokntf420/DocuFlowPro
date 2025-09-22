import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { useEffect, useState } from "react";
import { isUnauthorizedError } from "@/lib/authUtils";
import Sidebar from "@/components/layout/sidebar";
import Header from "@/components/layout/header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import WorkflowCreationModal from "@/components/workflow/workflow-creation-modal";
import { apiRequest } from "@/lib/queryClient";
import { Link } from "wouter";
import { Palette } from "lucide-react";

export default function Workflows() {
  const { toast } = useToast();
  const { isAuthenticated, isLoading, user } = useAuth();
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedWorkflow, setSelectedWorkflow] = useState<any>(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);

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

  const { data: workflows, isLoading: workflowsLoading } = useQuery({
    queryKey: ["/api/workflows"],
    retry: false,
  });

  const deleteWorkflowMutation = useMutation({
    mutationFn: async (workflowId: string) => {
      await apiRequest("DELETE", `/api/workflows/${workflowId}`);
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Workflow deleted successfully",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/workflows"] });
    },
    onError: (error) => {
      if (isUnauthorizedError(error)) {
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
      toast({
        title: "Error",
        description: "Failed to delete workflow",
        variant: "destructive",
      });
    },
  });

  const viewWorkflowDetails = async (workflowId: string) => {
    try {
      const response = await apiRequest("GET", `/api/workflows/${workflowId}`);
      const workflowDetails = await response.json();
      setSelectedWorkflow(workflowDetails);
      setShowDetailsModal(true);
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to load workflow details",
        variant: "destructive",
      });
    }
  };

  const filteredWorkflows = workflows?.filter((workflow: any) => {
    const matchesSearch = workflow.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         workflow.description?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === "all" || workflow.status === statusFilter;
    return matchesSearch && matchesStatus;
  }) || [];

  if (isLoading || !isAuthenticated) {
    return <div>Loading...</div>;
  }

  return (
    <div className="flex h-screen bg-background">
      <Sidebar />
      
      <div className="flex-1 flex flex-col overflow-hidden">
        <Header 
          title="Workflows"
          subtitle="Manage your approval workflows"
          actions={
            <Button 
              onClick={() => setShowCreateModal(true)}
              data-testid="button-create-workflow"
            >
              <i className="fas fa-plus mr-2"></i>
              Create Workflow
            </Button>
          }
        />
        
        <main className="flex-1 overflow-auto p-6">
          <div className="space-y-6">
            {/* Filters */}
            <div className="flex items-center space-x-4">
              <Input
                placeholder="Search workflows..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-64"
                data-testid="input-search-workflows"
              />
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-40" data-testid="select-status-filter">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Workflows Grid */}
            {workflowsLoading ? (
              <div className="text-center py-8">Loading workflows...</div>
            ) : filteredWorkflows.length === 0 ? (
              <Card>
                <CardContent className="text-center py-12">
                  <i className="fas fa-project-diagram text-4xl text-muted-foreground mb-4"></i>
                  <h3 className="text-lg font-medium text-foreground mb-2">No workflows found</h3>
                  <p className="text-muted-foreground mb-4">
                    {searchQuery || statusFilter !== "all" 
                      ? "Try adjusting your filters" 
                      : "Create your first workflow to get started"
                    }
                  </p>
                  <Button onClick={() => setShowCreateModal(true)}>
                    <i className="fas fa-plus mr-2"></i>
                    Create Workflow
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredWorkflows.map((workflow: any) => (
                  <Card key={workflow.id} className="hover:shadow-md transition-shadow">
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <CardTitle 
                            className="text-lg mb-1 cursor-pointer hover:text-primary"
                            onClick={() => viewWorkflowDetails(workflow.id)}
                            data-testid={`workflow-title-${workflow.id}`}
                          >
                            {workflow.name}
                          </CardTitle>
                          <Badge 
                            variant={workflow.status === 'active' ? 'default' : 'secondary'}
                            data-testid={`workflow-status-${workflow.id}`}
                          >
                            {workflow.status}
                          </Badge>
                        </div>
                        <div className="flex items-center space-x-2">
                          <Button 
                            variant="ghost" 
                            size="sm"
                            onClick={() => viewWorkflowDetails(workflow.id)}
                            data-testid={`button-view-workflow-${workflow.id}`}
                          >
                            <i className="fas fa-eye"></i>
                          </Button>
                          {user?.role === 'admin' && (
                            <Link href={`/workflow-designer/${workflow.id}`}>
                              <Button 
                                variant="ghost" 
                                size="sm"
                                data-testid={`button-design-workflow-${workflow.id}`}
                              >
                                <Palette className="w-4 h-4" />
                              </Button>
                            </Link>
                          )}
                          {(user?.role === 'admin' || workflow.createdBy === user?.id) && (
                            <Button 
                              variant="ghost" 
                              size="sm"
                              onClick={() => deleteWorkflowMutation.mutate(workflow.id)}
                              disabled={deleteWorkflowMutation.isPending}
                              className="text-destructive hover:text-destructive"
                              data-testid={`button-delete-workflow-${workflow.id}`}
                            >
                              <i className="fas fa-trash"></i>
                            </Button>
                          )}
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-3">
                        {workflow.description && (
                          <p className="text-sm text-muted-foreground" data-testid={`workflow-description-${workflow.id}`}>
                            {workflow.description}
                          </p>
                        )}
                        
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-muted-foreground">Department:</span>
                          <Badge variant="outline" data-testid={`workflow-department-${workflow.id}`}>
                            {workflow.department || 'General'}
                          </Badge>
                        </div>
                        
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-muted-foreground">Created:</span>
                          <span data-testid={`workflow-created-${workflow.id}`}>
                            {new Date(workflow.createdAt).toLocaleDateString()}
                          </span>
                        </div>

                        <div className="pt-2 border-t border-border">
                          <Button 
                            variant="outline" 
                            className="w-full"
                            onClick={() => viewWorkflowDetails(workflow.id)}
                            data-testid={`button-view-details-${workflow.id}`}
                          >
                            View Details
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Create Workflow Modal */}
      <WorkflowCreationModal 
        open={showCreateModal}
        onOpenChange={setShowCreateModal}
      />

      {/* Workflow Details Modal */}
      <Dialog open={showDetailsModal} onOpenChange={setShowDetailsModal}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Workflow Details</DialogTitle>
          </DialogHeader>
          
          {selectedWorkflow && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Name</label>
                  <p className="text-sm font-medium">{selectedWorkflow.name}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Status</label>
                  <div>
                    <Badge variant={selectedWorkflow.status === 'active' ? 'default' : 'secondary'}>
                      {selectedWorkflow.status}
                    </Badge>
                  </div>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Department</label>
                  <p className="text-sm">{selectedWorkflow.department || 'General'}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Created</label>
                  <p className="text-sm">{new Date(selectedWorkflow.createdAt).toLocaleDateString()}</p>
                </div>
              </div>

              {selectedWorkflow.description && (
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Description</label>
                  <p className="text-sm">{selectedWorkflow.description}</p>
                </div>
              )}

              <div>
                <label className="text-sm font-medium text-muted-foreground mb-3 block">Approval Stages</label>
                <div className="space-y-3">
                  {selectedWorkflow.stages?.map((stage: any, index: number) => (
                    <div key={stage.id} className="border border-border rounded-lg p-4">
                      <div className="flex items-center justify-between mb-2">
                        <h4 className="font-medium">
                          Stage {stage.order || index + 1}: {stage.name}
                        </h4>
                        <Badge variant="outline">{stage.approverRole}</Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        Escalation: {stage.escalationHours || 24} hours
                      </p>
                    </div>
                  )) || (
                    <p className="text-sm text-muted-foreground">No stages defined</p>
                  )}
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
