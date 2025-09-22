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
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";

const notificationSchema = z.object({
  emailNotifications: z.boolean(),
  taskAssignments: z.boolean(),
  approvalRequests: z.boolean(),
  statusUpdates: z.boolean(),
  weeklyReports: z.boolean(),
});

const systemSchema = z.object({
  companyName: z.string().min(1, "Company name is required"),
  defaultWorkflow: z.string().optional(),
  autoEscalationHours: z.number().min(1).max(168),
  requireComments: z.boolean(),
  allowSelfApproval: z.boolean(),
});

export default function Settings() {
  const { toast } = useToast();
  const { isAuthenticated, isLoading, user } = useAuth();
  const queryClient = useQueryClient();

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

  const { data: workflows } = useQuery({
    queryKey: ["/api/workflows"],
    retry: false,
  });

  const notificationForm = useForm<z.infer<typeof notificationSchema>>({
    resolver: zodResolver(notificationSchema),
    defaultValues: {
      emailNotifications: true,
      taskAssignments: true,
      approvalRequests: true,
      statusUpdates: false,
      weeklyReports: true,
    },
  });

  const systemForm = useForm<z.infer<typeof systemSchema>>({
    resolver: zodResolver(systemSchema),
    defaultValues: {
      companyName: "FlowDocs Inc.",
      defaultWorkflow: "",
      autoEscalationHours: 24,
      requireComments: false,
      allowSelfApproval: false,
    },
  });

  const updateNotificationsMutation = useMutation({
    mutationFn: async (data: z.infer<typeof notificationSchema>) => {
      // This would make an API call to update notification preferences
      await new Promise(resolve => setTimeout(resolve, 1000));
      return data;
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Notification preferences updated",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to update notification preferences",
        variant: "destructive",
      });
    },
  });

  const updateSystemMutation = useMutation({
    mutationFn: async (data: z.infer<typeof systemSchema>) => {
      // This would make an API call to update system settings
      await new Promise(resolve => setTimeout(resolve, 1000));
      return data;
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "System settings updated",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to update system settings",
        variant: "destructive",
      });
    },
  });

  const onNotificationsSubmit = (data: z.infer<typeof notificationSchema>) => {
    updateNotificationsMutation.mutate(data);
  };

  const onSystemSubmit = (data: z.infer<typeof systemSchema>) => {
    updateSystemMutation.mutate(data);
  };

  if (isLoading || !isAuthenticated) {
    return <div>Loading...</div>;
  }

  return (
    <div className="flex h-screen bg-background">
      <Sidebar />
      
      <div className="flex-1 flex flex-col overflow-hidden">
        <Header 
          title="Settings"
          subtitle="Manage your preferences and system configuration"
        />
        
        <main className="flex-1 overflow-auto p-6">
          <div className="max-w-4xl mx-auto">
            <Tabs defaultValue="notifications" className="space-y-6">
              <TabsList className="grid w-full grid-cols-4">
                <TabsTrigger value="notifications" data-testid="tab-notifications">Notifications</TabsTrigger>
                <TabsTrigger value="system" data-testid="tab-system">System</TabsTrigger>
                <TabsTrigger value="security" data-testid="tab-security">Security</TabsTrigger>
                <TabsTrigger value="integrations" data-testid="tab-integrations">Integrations</TabsTrigger>
              </TabsList>
              
              {/* Notifications Tab */}
              <TabsContent value="notifications" className="space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle>Notification Preferences</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <Form {...notificationForm}>
                      <form onSubmit={notificationForm.handleSubmit(onNotificationsSubmit)} className="space-y-6">
                        <FormField
                          control={notificationForm.control}
                          name="emailNotifications"
                          render={({ field }) => (
                            <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                              <div className="space-y-0.5">
                                <FormLabel className="text-base">Email Notifications</FormLabel>
                                <FormDescription>
                                  Receive email notifications for important events
                                </FormDescription>
                              </div>
                              <FormControl>
                                <Switch
                                  checked={field.value}
                                  onCheckedChange={field.onChange}
                                  data-testid="switch-email-notifications"
                                />
                              </FormControl>
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={notificationForm.control}
                          name="taskAssignments"
                          render={({ field }) => (
                            <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                              <div className="space-y-0.5">
                                <FormLabel className="text-base">Task Assignments</FormLabel>
                                <FormDescription>
                                  Get notified when documents are assigned to you for approval
                                </FormDescription>
                              </div>
                              <FormControl>
                                <Switch
                                  checked={field.value}
                                  onCheckedChange={field.onChange}
                                  data-testid="switch-task-assignments"
                                />
                              </FormControl>
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={notificationForm.control}
                          name="approvalRequests"
                          render={({ field }) => (
                            <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                              <div className="space-y-0.5">
                                <FormLabel className="text-base">Approval Requests</FormLabel>
                                <FormDescription>
                                  Receive notifications for pending approval requests
                                </FormDescription>
                              </div>
                              <FormControl>
                                <Switch
                                  checked={field.value}
                                  onCheckedChange={field.onChange}
                                  data-testid="switch-approval-requests"
                                />
                              </FormControl>
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={notificationForm.control}
                          name="statusUpdates"
                          render={({ field }) => (
                            <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                              <div className="space-y-0.5">
                                <FormLabel className="text-base">Status Updates</FormLabel>
                                <FormDescription>
                                  Get notified when document status changes
                                </FormDescription>
                              </div>
                              <FormControl>
                                <Switch
                                  checked={field.value}
                                  onCheckedChange={field.onChange}
                                  data-testid="switch-status-updates"
                                />
                              </FormControl>
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={notificationForm.control}
                          name="weeklyReports"
                          render={({ field }) => (
                            <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                              <div className="space-y-0.5">
                                <FormLabel className="text-base">Weekly Reports</FormLabel>
                                <FormDescription>
                                  Receive weekly summary reports of workflow activity
                                </FormDescription>
                              </div>
                              <FormControl>
                                <Switch
                                  checked={field.value}
                                  onCheckedChange={field.onChange}
                                  data-testid="switch-weekly-reports"
                                />
                              </FormControl>
                            </FormItem>
                          )}
                        />

                        <div className="flex justify-end">
                          <Button 
                            type="submit"
                            disabled={updateNotificationsMutation.isPending}
                            data-testid="button-save-notifications"
                          >
                            {updateNotificationsMutation.isPending ? "Saving..." : "Save Preferences"}
                          </Button>
                        </div>
                      </form>
                    </Form>
                  </CardContent>
                </Card>
              </TabsContent>

              {/* System Tab */}
              <TabsContent value="system" className="space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle>System Configuration</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <Form {...systemForm}>
                      <form onSubmit={systemForm.handleSubmit(onSystemSubmit)} className="space-y-6">
                        <FormField
                          control={systemForm.control}
                          name="companyName"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Company Name</FormLabel>
                              <FormControl>
                                <Input {...field} data-testid="input-company-name" />
                              </FormControl>
                              <FormDescription>
                                This will appear in email notifications and reports
                              </FormDescription>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={systemForm.control}
                          name="defaultWorkflow"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Default Workflow</FormLabel>
                              <Select onValueChange={field.onChange} defaultValue={field.value}>
                                <FormControl>
                                  <SelectTrigger data-testid="select-default-workflow">
                                    <SelectValue placeholder="Select default workflow" />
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
                              <FormDescription>
                                Workflow to use when none is specified
                              </FormDescription>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={systemForm.control}
                          name="autoEscalationHours"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Auto-Escalation (Hours)</FormLabel>
                              <FormControl>
                                <Input 
                                  type="number" 
                                  {...field}
                                  onChange={(e) => field.onChange(parseInt(e.target.value))}
                                  data-testid="input-escalation-hours"
                                />
                              </FormControl>
                              <FormDescription>
                                Automatically escalate after this many hours of inactivity
                              </FormDescription>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={systemForm.control}
                          name="requireComments"
                          render={({ field }) => (
                            <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                              <div className="space-y-0.5">
                                <FormLabel className="text-base">Require Comments</FormLabel>
                                <FormDescription>
                                  Require approvers to add comments when rejecting documents
                                </FormDescription>
                              </div>
                              <FormControl>
                                <Switch
                                  checked={field.value}
                                  onCheckedChange={field.onChange}
                                  data-testid="switch-require-comments"
                                />
                              </FormControl>
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={systemForm.control}
                          name="allowSelfApproval"
                          render={({ field }) => (
                            <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                              <div className="space-y-0.5">
                                <FormLabel className="text-base">Allow Self-Approval</FormLabel>
                                <FormDescription>
                                  Allow users to approve their own document submissions
                                </FormDescription>
                              </div>
                              <FormControl>
                                <Switch
                                  checked={field.value}
                                  onCheckedChange={field.onChange}
                                  data-testid="switch-allow-self-approval"
                                />
                              </FormControl>
                            </FormItem>
                          )}
                        />

                        <div className="flex justify-end">
                          <Button 
                            type="submit"
                            disabled={updateSystemMutation.isPending}
                            data-testid="button-save-system-settings"
                          >
                            {updateSystemMutation.isPending ? "Saving..." : "Save Settings"}
                          </Button>
                        </div>
                      </form>
                    </Form>
                  </CardContent>
                </Card>
              </TabsContent>

              {/* Security Tab */}
              <TabsContent value="security" className="space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle>Security Settings</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <div className="space-y-4">
                      <div>
                        <h3 className="text-lg font-medium">Authentication</h3>
                        <p className="text-sm text-muted-foreground">
                          Manage how users authenticate with the system
                        </p>
                      </div>
                      
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <Card>
                          <CardContent className="pt-6">
                            <div className="flex items-center justify-between">
                              <div>
                                <h4 className="font-medium">Two-Factor Authentication</h4>
                                <p className="text-sm text-muted-foreground">Add extra security</p>
                              </div>
                              <Switch data-testid="switch-2fa" />
                            </div>
                          </CardContent>
                        </Card>

                        <Card>
                          <CardContent className="pt-6">
                            <div className="flex items-center justify-between">
                              <div>
                                <h4 className="font-medium">Session Timeout</h4>
                                <p className="text-sm text-muted-foreground">Auto logout inactive users</p>
                              </div>
                              <Switch defaultChecked data-testid="switch-session-timeout" />
                            </div>
                          </CardContent>
                        </Card>
                      </div>
                    </div>

                    <Separator />

                    <div className="space-y-4">
                      <div>
                        <h3 className="text-lg font-medium">Data Retention</h3>
                        <p className="text-sm text-muted-foreground">
                          Configure how long data is stored
                        </p>
                      </div>
                      
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label className="text-sm font-medium">Document Retention (months)</label>
                          <Input type="number" defaultValue="36" className="mt-1" data-testid="input-document-retention" />
                        </div>
                        <div>
                          <label className="text-sm font-medium">Audit Log Retention (months)</label>
                          <Input type="number" defaultValue="24" className="mt-1" data-testid="input-audit-retention" />
                        </div>
                      </div>
                    </div>

                    <div className="flex justify-end">
                      <Button data-testid="button-save-security-settings">Save Security Settings</Button>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              {/* Integrations Tab */}
              <TabsContent value="integrations" className="space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle>Third-party Integrations</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <Card>
                        <CardContent className="pt-6">
                          <div className="flex items-start justify-between">
                            <div className="flex items-center space-x-3">
                              <div className="w-10 h-10 bg-blue-100 dark:bg-blue-900 rounded-lg flex items-center justify-center">
                                <i className="fab fa-google-drive text-blue-600 dark:text-blue-400"></i>
                              </div>
                              <div>
                                <h4 className="font-medium">Google Drive</h4>
                                <p className="text-sm text-muted-foreground">Store documents in Google Drive</p>
                              </div>
                            </div>
                            <Button variant="outline" size="sm" data-testid="button-connect-google-drive">
                              Connect
                            </Button>
                          </div>
                        </CardContent>
                      </Card>

                      <Card>
                        <CardContent className="pt-6">
                          <div className="flex items-start justify-between">
                            <div className="flex items-center space-x-3">
                              <div className="w-10 h-10 bg-blue-100 dark:bg-blue-900 rounded-lg flex items-center justify-center">
                                <i className="fab fa-dropbox text-blue-600 dark:text-blue-400"></i>
                              </div>
                              <div>
                                <h4 className="font-medium">Dropbox</h4>
                                <p className="text-sm text-muted-foreground">Sync with Dropbox</p>
                              </div>
                            </div>
                            <Button variant="outline" size="sm" data-testid="button-connect-dropbox">
                              Connect
                            </Button>
                          </div>
                        </CardContent>
                      </Card>

                      <Card>
                        <CardContent className="pt-6">
                          <div className="flex items-start justify-between">
                            <div className="flex items-center space-x-3">
                              <div className="w-10 h-10 bg-orange-100 dark:bg-orange-900 rounded-lg flex items-center justify-center">
                                <i className="fas fa-envelope text-orange-600 dark:text-orange-400"></i>
                              </div>
                              <div>
                                <h4 className="font-medium">SendGrid</h4>
                                <p className="text-sm text-muted-foreground">Email notifications</p>
                              </div>
                            </div>
                            <Button variant="outline" size="sm" className="bg-green-50 text-green-700" data-testid="button-sendgrid-status">
                              Connected
                            </Button>
                          </div>
                        </CardContent>
                      </Card>

                      <Card>
                        <CardContent className="pt-6">
                          <div className="flex items-start justify-between">
                            <div className="flex items-center space-x-3">
                              <div className="w-10 h-10 bg-purple-100 dark:bg-purple-900 rounded-lg flex items-center justify-center">
                                <i className="fab fa-slack text-purple-600 dark:text-purple-400"></i>
                              </div>
                              <div>
                                <h4 className="font-medium">Slack</h4>
                                <p className="text-sm text-muted-foreground">Team notifications</p>
                              </div>
                            </div>
                            <Button variant="outline" size="sm" data-testid="button-connect-slack">
                              Connect
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    </div>

                    <Separator />

                    <div>
                      <h3 className="text-lg font-medium mb-4">API Access</h3>
                      <div className="space-y-4">
                        <div>
                          <label className="text-sm font-medium">API Key</label>
                          <div className="flex mt-1">
                            <Input 
                              type="password" 
                              value="sk-1234567890abcdef..." 
                              readOnly 
                              className="font-mono"
                              data-testid="input-api-key"
                            />
                            <Button variant="outline" className="ml-2" data-testid="button-regenerate-api-key">
                              Regenerate
                            </Button>
                          </div>
                        </div>
                        <p className="text-sm text-muted-foreground">
                          Use this API key to integrate FlowDocs with your existing systems
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </div>
        </main>
      </div>
    </div>
  );
}
