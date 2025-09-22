import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { useEffect } from "react";
import { isUnauthorizedError } from "@/lib/authUtils";
import Sidebar from "@/components/layout/sidebar";
import Header from "@/components/layout/header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { FileUploader } from "@/components/FileUploader";
import { apiRequest } from "@/lib/queryClient";

const documentSchema = z.object({
  name: z.string().min(1, "Document name is required"),
  type: z.string().min(1, "Document type is required"),
  workflowId: z.string().min(1, "Workflow is required"),
  priority: z.enum(["low", "medium", "high"]),
  metadata: z.object({
    description: z.string().optional(),
    tags: z.string().optional(),
  }).optional(),
});

export default function SubmitDocument() {
  const { toast } = useToast();
  const { isAuthenticated, isLoading } = useAuth();
  const queryClient = useQueryClient();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [isUploading, setIsUploading] = useState(false);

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

  const { data: workflows = [] } = useQuery<any[]>({
    queryKey: ["/api/workflows"],
    retry: false,
  });

  const form = useForm<z.infer<typeof documentSchema>>({
    resolver: zodResolver(documentSchema),
    defaultValues: {
      name: "",
      type: "",
      workflowId: "",
      priority: "medium",
      metadata: {
        description: "",
        tags: "",
      },
    },
  });

  const submitDocumentMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await apiRequest("POST", "/api/documents", data);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Document submitted successfully",
      });
      form.reset();
      setSelectedFile(null);
      setUploadProgress(0);
      setIsUploading(false);
      queryClient.invalidateQueries({ queryKey: ["/api/documents"] });
      // Redirect to documents page
      window.location.href = "/documents";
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
        description: "Failed to submit document",
        variant: "destructive",
      });
    },
  });

  const handleFileSelected = (file: File) => {
    setSelectedFile(file);
  };

  const handleFileRemoved = () => {
    setSelectedFile(null);
  };

  const uploadFileToStorage = async (file: File): Promise<string> => {
    try {
      setUploadProgress(25);
      
      // Get upload URL from backend
      const uploadResponse = await apiRequest("POST", "/api/objects/upload");
      const { uploadURL } = await uploadResponse.json();
      
      setUploadProgress(50);
      
      // Upload file directly to object storage
      const fileUploadResponse = await fetch(uploadURL, {
        method: "PUT",
        body: file,
        headers: {
          "Content-Type": file.type || "application/octet-stream",
        },
      });
      
      if (!fileUploadResponse.ok) {
        throw new Error("Failed to upload file to storage");
      }
      
      setUploadProgress(75);
      
      // Return the upload URL as the file reference
      return uploadURL.split('?')[0]; // Remove query parameters to get clean URL
    } catch (error) {
      console.error("File upload error:", error);
      throw error;
    }
  };

  const onSubmit = async (data: z.infer<typeof documentSchema>) => {
    if (!selectedFile) {
      toast({
        title: "Error",
        description: "Please select a file first",
        variant: "destructive",
      });
      return;
    }

    try {
      setIsUploading(true);
      setUploadProgress(0);
      
      // Upload file to object storage first
      const fileURL = await uploadFileToStorage(selectedFile);
      
      setUploadProgress(90);
      
      // Submit document metadata with file URL
      const documentData = {
        ...data,
        fileURL,
      };
      
      await submitDocumentMutation.mutateAsync(documentData);
      
      setUploadProgress(100);
      
    } catch (error) {
      console.error('Document submission error:', error);
      if (!submitDocumentMutation.isError) {
        toast({
          title: "Error",
          description: "Failed to submit document",
          variant: "destructive",
        });
      }
    } finally {
      setIsUploading(false);
    }
  };

  if (isLoading || !isAuthenticated) {
    return <div>Loading...</div>;
  }

  return (
    <div className="flex h-screen bg-background">
      <Sidebar />
      
      <div className="flex-1 flex flex-col overflow-hidden">
        <Header 
          title="Submit Document"
          subtitle="Upload a new document for approval"
        />
        
        <main className="flex-1 overflow-auto p-6">
          <div className="max-w-4xl mx-auto">
            <Card>
              <CardHeader>
                <CardTitle>Document Submission</CardTitle>
              </CardHeader>
              <CardContent>
                <Form {...form}>
                  <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <FormField
                        control={form.control}
                        name="name"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Document Name</FormLabel>
                            <FormControl>
                              <Input 
                                placeholder="e.g., Purchase Order Q1 2024" 
                                {...field}
                                data-testid="input-document-name"
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="type"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Document Type</FormLabel>
                            <Select onValueChange={field.onChange} defaultValue={field.value}>
                              <FormControl>
                                <SelectTrigger data-testid="select-document-type">
                                  <SelectValue placeholder="Select document type" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                <SelectItem value="purchase-order">Purchase Order</SelectItem>
                                <SelectItem value="invoice">Invoice</SelectItem>
                                <SelectItem value="contract">Contract</SelectItem>
                                <SelectItem value="budget">Budget</SelectItem>
                                <SelectItem value="policy">Policy</SelectItem>
                                <SelectItem value="other">Other</SelectItem>
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <FormField
                        control={form.control}
                        name="workflowId"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Workflow</FormLabel>
                            <Select onValueChange={field.onChange} defaultValue={field.value}>
                              <FormControl>
                                <SelectTrigger data-testid="select-workflow">
                                  <SelectValue placeholder="Select workflow" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                {workflows?.map((workflow: any) => (
                                  <SelectItem key={workflow.id} value={workflow.id}>
                                    {workflow.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="priority"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Priority</FormLabel>
                            <Select onValueChange={field.onChange} defaultValue={field.value}>
                              <FormControl>
                                <SelectTrigger data-testid="select-priority">
                                  <SelectValue placeholder="Select priority" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                <SelectItem value="low">Low</SelectItem>
                                <SelectItem value="medium">Medium</SelectItem>
                                <SelectItem value="high">High</SelectItem>
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    <FormField
                      control={form.control}
                      name="metadata.description"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Description (Optional)</FormLabel>
                          <FormControl>
                            <Textarea 
                              placeholder="Brief description of the document..."
                              {...field}
                              data-testid="textarea-document-description"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="metadata.tags"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Tags (Optional)</FormLabel>
                          <FormControl>
                            <Input 
                              placeholder="e.g., urgent, quarterly, finance (comma-separated)"
                              {...field}
                              data-testid="input-document-tags"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <div>
                      <FormLabel className="text-base font-medium mb-4 block">
                        Document File
                      </FormLabel>
                      <FileUploader
                        onFileSelected={handleFileSelected}
                        onFileRemoved={handleFileRemoved}
                        accept=".pdf,.doc,.docx,.xls,.xlsx"
                        maxFileSize={50 * 1024 * 1024} // 50MB
                        currentFileName={selectedFile?.name}
                        uploadProgress={uploadProgress}
                        isUploading={isUploading}
                        disabled={isUploading}
                      />
                    </div>

                    <div className="flex items-center justify-end space-x-4 pt-6 border-t border-border">
                      <Button 
                        type="button" 
                        variant="ghost"
                        onClick={() => window.history.back()}
                        data-testid="button-cancel-submit"
                      >
                        Cancel
                      </Button>
                      <Button 
                        type="submit" 
                        disabled={submitDocumentMutation.isPending || !selectedFile || isUploading}
                        data-testid="button-submit-document"
                      >
                        {submitDocumentMutation.isPending || isUploading ? "Submitting..." : "Submit Document"}
                      </Button>
                    </div>
                  </form>
                </Form>
              </CardContent>
            </Card>
          </div>
        </main>
      </div>
    </div>
  );
}
