import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { isUnauthorizedError } from "@/lib/authUtils";

const workflowSchema = z.object({
  name: z.string().min(1, "Workflow name is required"),
  description: z.string().optional(),
  department: z.string().min(1, "Department is required"),
});

interface WorkflowStage {
  id: string;
  name: string;
  approverRole: string;
  escalationHours: number;
}

interface WorkflowCreationModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function WorkflowCreationModal({ open, onOpenChange }: WorkflowCreationModalProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [stages, setStages] = useState<WorkflowStage[]>([
    {
      id: "1",
      name: "Initial Review",
      approverRole: "approver",
      escalationHours: 24,
    },
    {
      id: "2", 
      name: "Final Approval",
      approverRole: "admin",
      escalationHours: 48,
    },
  ]);

  const form = useForm<z.infer<typeof workflowSchema>>({
    resolver: zodResolver(workflowSchema),
    defaultValues: {
      name: "",
      description: "",
      department: "",
    },
  });

  const createWorkflowMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await apiRequest("POST", "/api/workflows", data);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Workflow created successfully",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/workflows"] });
      onOpenChange(false);
      form.reset();
      setStages([
        {
          id: "1",
          name: "Initial Review", 
          approverRole: "approver",
          escalationHours: 24,
        },
        {
          id: "2",
          name: "Final Approval",
          approverRole: "admin", 
          escalationHours: 48,
        },
      ]);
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
        description: "Failed to create workflow",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: z.infer<typeof workflowSchema>) => {
    createWorkflowMutation.mutate({
      ...data,
      stages: stages.map(stage => ({
        name: stage.name,
        approverRole: stage.approverRole,
        escalationHours: stage.escalationHours,
      })),
    });
  };

  const addStage = () => {
    const newStage: WorkflowStage = {
      id: Date.now().toString(),
      name: `Stage ${stages.length + 1}`,
      approverRole: "approver",
      escalationHours: 24,
    };
    setStages([...stages, newStage]);
  };

  const removeStage = (id: string) => {
    if (stages.length > 1) {
      setStages(stages.filter(stage => stage.id !== id));
    }
  };

  const updateStage = (id: string, field: keyof WorkflowStage, value: string | number) => {
    setStages(stages.map(stage => 
      stage.id === id ? { ...stage, [field]: value } : stage
    ));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Create New Workflow</DialogTitle>
        </DialogHeader>
        
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Workflow Name</FormLabel>
                    <FormControl>
                      <Input 
                        placeholder="e.g., Purchase Order Approval" 
                        {...field}
                        data-testid="input-workflow-name"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <FormField
                control={form.control}
                name="department"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Department</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-department">
                          <SelectValue placeholder="Select Department" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="finance">Finance</SelectItem>
                        <SelectItem value="hr">HR</SelectItem>
                        <SelectItem value="operations">Operations</SelectItem>
                        <SelectItem value="it">IT</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description</FormLabel>
                  <FormControl>
                    <Textarea 
                      placeholder="Describe the purpose of this workflow..."
                      {...field}
                      data-testid="textarea-workflow-description"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            
            <div>
              <FormLabel className="text-base font-medium mb-4 block">Approval Stages</FormLabel>
              <div className="space-y-4">
                {stages.map((stage, index) => (
                  <div key={stage.id} className="border border-border rounded-lg p-4" data-testid={`workflow-stage-${index}`}>
                    <div className="flex items-center justify-between mb-3">
                      <h4 className="font-medium text-foreground">
                        Stage {index + 1}: {stage.name}
                      </h4>
                      {stages.length > 1 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => removeStage(stage.id)}
                          className="text-destructive hover:text-destructive/80"
                          data-testid={`button-remove-stage-${index}`}
                        >
                          <i className="fas fa-trash text-sm"></i>
                        </Button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <FormLabel className="text-sm font-medium text-muted-foreground mb-1 block">
                          Stage Name
                        </FormLabel>
                        <Input
                          value={stage.name}
                          onChange={(e) => updateStage(stage.id, "name", e.target.value)}
                          data-testid={`input-stage-name-${index}`}
                        />
                      </div>
                      <div>
                        <FormLabel className="text-sm font-medium text-muted-foreground mb-1 block">
                          Approver Role
                        </FormLabel>
                        <Select 
                          value={stage.approverRole} 
                          onValueChange={(value) => updateStage(stage.id, "approverRole", value)}
                        >
                          <SelectTrigger data-testid={`select-approver-role-${index}`}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="submitter">Submitter</SelectItem>
                            <SelectItem value="approver">Approver</SelectItem>
                            <SelectItem value="admin">Admin</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <FormLabel className="text-sm font-medium text-muted-foreground mb-1 block">
                          Escalation (hours)
                        </FormLabel>
                        <Input
                          type="number"
                          value={stage.escalationHours}
                          onChange={(e) => updateStage(stage.id, "escalationHours", parseInt(e.target.value) || 24)}
                          data-testid={`input-escalation-hours-${index}`}
                        />
                      </div>
                    </div>
                  </div>
                ))}
                
                <Button 
                  type="button" 
                  variant="outline"
                  className="w-full border-dashed"
                  onClick={addStage}
                  data-testid="button-add-stage"
                >
                  <i className="fas fa-plus mr-2"></i>
                  Add Approval Stage
                </Button>
              </div>
            </div>
            
            <div className="flex items-center justify-end space-x-4 pt-6 border-t border-border">
              <Button 
                type="button" 
                variant="ghost"
                onClick={() => onOpenChange(false)}
                data-testid="button-cancel-workflow"
              >
                Cancel
              </Button>
              <Button 
                type="submit" 
                disabled={createWorkflowMutation.isPending}
                data-testid="button-create-workflow"
              >
                {createWorkflowMutation.isPending ? "Creating..." : "Create Workflow"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
