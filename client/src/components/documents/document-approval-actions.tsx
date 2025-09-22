import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { isUnauthorizedError } from "@/lib/authUtils";

interface DocumentApprovalActionsProps {
  documentId: string;
}

export default function DocumentApprovalActions({ documentId }: DocumentApprovalActionsProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [showCommentDialog, setShowCommentDialog] = useState(false);
  const [currentAction, setCurrentAction] = useState<string>("");
  const [comments, setComments] = useState("");

  const approvalMutation = useMutation({
    mutationFn: async ({ action, comments }: { action: string; comments?: string }) => {
      const response = await apiRequest("POST", `/api/documents/${documentId}/approve`, {
        action,
        comments,
      });
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: `Document ${currentAction} successfully`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/pending-approvals"] });
      queryClient.invalidateQueries({ queryKey: ["/api/documents"] });
      setShowCommentDialog(false);
      setComments("");
      setCurrentAction("");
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
        description: `Failed to ${currentAction} document`,
        variant: "destructive",
      });
    },
  });

  const handleAction = (action: string) => {
    setCurrentAction(action);
    if (action === "changes_requested") {
      setShowCommentDialog(true);
    } else {
      approvalMutation.mutate({ action });
    }
  };

  const handleCommentSubmit = () => {
    approvalMutation.mutate({ 
      action: currentAction, 
      comments: comments.trim() || undefined 
    });
  };

  return (
    <>
      <div className="flex items-center space-x-2">
        <Button
          size="sm"
          className="bg-green-600 hover:bg-green-700 text-white"
          onClick={() => handleAction("approved")}
          disabled={approvalMutation.isPending}
          data-testid={`button-approve-${documentId}`}
        >
          <i className="fas fa-check mr-1"></i>
          Approve
        </Button>
        
        <Button
          size="sm"
          className="bg-red-600 hover:bg-red-700 text-white"
          onClick={() => handleAction("rejected")}
          disabled={approvalMutation.isPending}
          data-testid={`button-reject-${documentId}`}
        >
          <i className="fas fa-times mr-1"></i>
          Reject
        </Button>
        
        <Button
          size="sm"
          variant="secondary"
          onClick={() => handleAction("changes_requested")}
          disabled={approvalMutation.isPending}
          data-testid={`button-request-changes-${documentId}`}
        >
          <i className="fas fa-edit mr-1"></i>
          Changes
        </Button>
      </div>

      <Dialog open={showCommentDialog} onOpenChange={setShowCommentDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Request Changes</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-foreground mb-2">
                Comments (optional)
              </label>
              <Textarea
                value={comments}
                onChange={(e) => setComments(e.target.value)}
                placeholder="Explain what changes are needed..."
                rows={4}
                data-testid="textarea-approval-comments"
              />
            </div>
            
            <div className="flex items-center justify-end space-x-4">
              <Button 
                variant="ghost" 
                onClick={() => setShowCommentDialog(false)}
                data-testid="button-cancel-comments"
              >
                Cancel
              </Button>
              <Button 
                onClick={handleCommentSubmit}
                disabled={approvalMutation.isPending}
                data-testid="button-submit-changes-request"
              >
                {approvalMutation.isPending ? "Submitting..." : "Request Changes"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
