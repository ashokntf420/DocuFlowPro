import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { useEffect, useState } from "react";
import { isUnauthorizedError } from "@/lib/authUtils";
import Sidebar from "@/components/layout/sidebar";
import Header from "@/components/layout/header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function Documents() {
  const { toast } = useToast();
  const { isAuthenticated, isLoading, user } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");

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

  const { data: allDocuments, isLoading: documentsLoading } = useQuery({
    queryKey: ["/api/documents"],
    retry: false,
  });

  const { data: myDocuments, isLoading: myDocumentsLoading } = useQuery({
    queryKey: ["/api/documents", { submittedBy: user?.id }],
    retry: false,
  });

  const getStatusBadgeVariant = (status: string) => {
    switch (status) {
      case "approved": return "default";
      case "rejected": return "destructive";
      case "pending": return "secondary";
      case "in_review": return "outline";
      case "requires_changes": return "secondary";
      default: return "secondary";
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "high": return "text-red-600";
      case "medium": return "text-yellow-600";
      case "low": return "text-green-600";
      default: return "text-gray-600";
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const DocumentTable = ({ documents, loading }: { documents: any[], loading: boolean }) => (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <Input
            placeholder="Search documents..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-64"
            data-testid="input-search-documents"
          />
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-40" data-testid="select-status-filter">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="in_review">In Review</SelectItem>
              <SelectItem value="approved">Approved</SelectItem>
              <SelectItem value="rejected">Rejected</SelectItem>
              <SelectItem value="requires_changes">Requires Changes</SelectItem>
            </SelectContent>
          </Select>
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="w-40" data-testid="select-type-filter">
              <SelectValue placeholder="Type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              <SelectItem value="purchase-order">Purchase Orders</SelectItem>
              <SelectItem value="invoice">Invoices</SelectItem>
              <SelectItem value="contract">Contracts</SelectItem>
              <SelectItem value="budget">Budgets</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <Button 
          onClick={() => window.location.href = '/submit-document'}
          data-testid="button-new-document"
        >
          <i className="fas fa-plus mr-2"></i>
          New Document
        </Button>
      </div>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-muted">
              <tr>
                <th className="text-left py-3 px-6 text-sm font-medium text-muted-foreground">Document</th>
                <th className="text-left py-3 px-6 text-sm font-medium text-muted-foreground">Type</th>
                <th className="text-left py-3 px-6 text-sm font-medium text-muted-foreground">Status</th>
                <th className="text-left py-3 px-6 text-sm font-medium text-muted-foreground">Priority</th>
                <th className="text-left py-3 px-6 text-sm font-medium text-muted-foreground">Submitted</th>
                <th className="text-left py-3 px-6 text-sm font-medium text-muted-foreground">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-muted-foreground">
                    Loading documents...
                  </td>
                </tr>
              ) : !documents || documents.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-muted-foreground">
                    No documents found
                  </td>
                </tr>
              ) : (
                documents.map((document: any) => (
                  <tr key={document.id} className="hover:bg-accent">
                    <td className="py-4 px-6">
                      <div className="flex items-center space-x-3">
                        <i className={`fas ${
                          document.type?.includes('pdf') || document.mimeType?.includes('pdf') ? 'fa-file-pdf text-red-500' :
                          document.type?.includes('doc') || document.mimeType?.includes('word') ? 'fa-file-word text-blue-500' :
                          document.type?.includes('excel') || document.mimeType?.includes('sheet') ? 'fa-file-excel text-green-500' :
                          'fa-file text-gray-500'
                        }`}></i>
                        <div>
                          <p className="text-sm font-medium text-foreground" data-testid={`document-name-${document.id}`}>
                            {document.name}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {document.fileSize ? `${Math.round(document.fileSize / 1024)} KB` : ''}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-4 px-6">
                      <Badge variant="outline" data-testid={`document-type-${document.id}`}>
                        {document.type}
                      </Badge>
                    </td>
                    <td className="py-4 px-6">
                      <Badge 
                        variant={getStatusBadgeVariant(document.status)}
                        data-testid={`document-status-${document.id}`}
                      >
                        {document.status?.replace('_', ' ')}
                      </Badge>
                    </td>
                    <td className="py-4 px-6">
                      <span className={`flex items-center ${getPriorityColor(document.priority)}`}>
                        <i className={`fas ${
                          document.priority === 'high' ? 'fa-exclamation-triangle' :
                          document.priority === 'medium' ? 'fa-minus-circle' :
                          'fa-circle'
                        } text-sm mr-1`}></i>
                        <span className="text-sm font-medium capitalize" data-testid={`document-priority-${document.id}`}>
                          {document.priority}
                        </span>
                      </span>
                    </td>
                    <td className="py-4 px-6">
                      <span className="text-sm text-muted-foreground" data-testid={`document-date-${document.id}`}>
                        {formatDate(document.createdAt)}
                      </span>
                    </td>
                    <td className="py-4 px-6">
                      <div className="flex items-center space-x-2">
                        <Button 
                          variant="ghost" 
                          size="sm"
                          data-testid={`button-view-${document.id}`}
                        >
                          <i className="fas fa-eye mr-1"></i>
                          View
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="sm"
                          data-testid={`button-download-${document.id}`}
                        >
                          <i className="fas fa-download mr-1"></i>
                          Download
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );

  if (isLoading || !isAuthenticated) {
    return <div>Loading...</div>;
  }

  return (
    <div className="flex h-screen bg-background">
      <Sidebar />
      
      <div className="flex-1 flex flex-col overflow-hidden">
        <Header 
          title="Documents"
          subtitle="Manage and track all your documents"
          actions={
            <Button 
              onClick={() => window.location.href = '/submit-document'}
              data-testid="button-submit-new-document"
            >
              <i className="fas fa-plus mr-2"></i>
              Submit Document
            </Button>
          }
        />
        
        <main className="flex-1 overflow-auto p-6">
          <Tabs defaultValue="all" className="space-y-6">
            <TabsList>
              <TabsTrigger value="all" data-testid="tab-all-documents">All Documents</TabsTrigger>
              <TabsTrigger value="mine" data-testid="tab-my-documents">My Documents</TabsTrigger>
            </TabsList>
            
            <TabsContent value="all" className="space-y-0">
              <DocumentTable documents={allDocuments || []} loading={documentsLoading} />
            </TabsContent>
            
            <TabsContent value="mine" className="space-y-0">
              <DocumentTable documents={myDocuments || []} loading={myDocumentsLoading} />
            </TabsContent>
          </Tabs>
        </main>
      </div>
    </div>
  );
}
