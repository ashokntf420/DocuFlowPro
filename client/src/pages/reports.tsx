import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { useEffect } from "react";
import { isUnauthorizedError } from "@/lib/authUtils";
import Sidebar from "@/components/layout/sidebar";
import Header from "@/components/layout/header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';

// Sample data for charts - in real implementation this would come from API
const approvalTimeData = [
  { month: 'Jan', avgHours: 2.1 },
  { month: 'Feb', avgHours: 1.8 },
  { month: 'Mar', avgHours: 2.4 },
  { month: 'Apr', avgHours: 1.9 },
  { month: 'May', avgHours: 2.2 },
  { month: 'Jun', avgHours: 1.7 },
];

const documentStatusData = [
  { name: 'Approved', value: 65, count: 156 },
  { name: 'Pending', value: 20, count: 48 },
  { name: 'Rejected', value: 10, count: 24 },
  { name: 'Changes Required', value: 5, count: 12 },
];

const workflowPerformanceData = [
  { workflow: 'Purchase Orders', completed: 42, avgTime: 1.8 },
  { workflow: 'Contracts', completed: 28, avgTime: 3.2 },
  { workflow: 'Invoices', completed: 65, avgTime: 1.2 },
  { workflow: 'Budget Requests', completed: 19, avgTime: 4.1 },
];

const COLORS = ['#2563eb', '#f59e0b', '#ef4444', '#f97316'];

export default function Reports() {
  const { toast } = useToast();
  const { isAuthenticated, isLoading, user } = useAuth();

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

  if (isLoading || !isAuthenticated) {
    return <div>Loading...</div>;
  }

  return (
    <div className="flex h-screen bg-background">
      <Sidebar />
      
      <div className="flex-1 flex flex-col overflow-hidden">
        <Header 
          title="Reports & Analytics"
          subtitle="Analyze workflow performance and trends"
          actions={
            <div className="flex items-center space-x-2">
              <Select defaultValue="30days">
                <SelectTrigger className="w-40" data-testid="select-time-period">
                  <SelectValue placeholder="Time Period" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="7days">Last 7 days</SelectItem>
                  <SelectItem value="30days">Last 30 days</SelectItem>
                  <SelectItem value="90days">Last 90 days</SelectItem>
                  <SelectItem value="1year">Last year</SelectItem>
                </SelectContent>
              </Select>
              <Button data-testid="button-export-report">
                <i className="fas fa-download mr-2"></i>
                Export
              </Button>
            </div>
          }
        />
        
        <main className="flex-1 overflow-auto p-6">
          <div className="space-y-8">
            {/* Key Metrics */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-muted-foreground">Total Documents</p>
                      <p className="text-3xl font-bold text-foreground" data-testid="metric-total-documents">
                        240
                      </p>
                    </div>
                    <div className="p-3 bg-blue-100 dark:bg-blue-900 rounded-full">
                      <i className="fas fa-file-alt text-blue-600 dark:text-blue-400"></i>
                    </div>
                  </div>
                  <div className="mt-4">
                    <div className="flex items-center text-sm text-green-600">
                      <i className="fas fa-arrow-up mr-1"></i>
                      <span>12% from last month</span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-muted-foreground">Avg Approval Time</p>
                      <p className="text-3xl font-bold text-foreground" data-testid="metric-avg-approval-time">
                        {stats?.avgApprovalTime || "2.4h"}
                      </p>
                    </div>
                    <div className="p-3 bg-green-100 dark:bg-green-900 rounded-full">
                      <i className="fas fa-clock text-green-600 dark:text-green-400"></i>
                    </div>
                  </div>
                  <div className="mt-4">
                    <div className="flex items-center text-sm text-green-600">
                      <i className="fas fa-arrow-down mr-1"></i>
                      <span>8% faster than last month</span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-muted-foreground">Approval Rate</p>
                      <p className="text-3xl font-bold text-foreground" data-testid="metric-approval-rate">
                        87%
                      </p>
                    </div>
                    <div className="p-3 bg-emerald-100 dark:bg-emerald-900 rounded-full">
                      <i className="fas fa-check-circle text-emerald-600 dark:text-emerald-400"></i>
                    </div>
                  </div>
                  <div className="mt-4">
                    <Progress value={87} className="h-2" />
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-muted-foreground">Active Workflows</p>
                      <p className="text-3xl font-bold text-foreground" data-testid="metric-active-workflows">
                        {stats?.activeWorkflows || 24}
                      </p>
                    </div>
                    <div className="p-3 bg-purple-100 dark:bg-purple-900 rounded-full">
                      <i className="fas fa-project-diagram text-purple-600 dark:text-purple-400"></i>
                    </div>
                  </div>
                  <div className="mt-4">
                    <div className="flex items-center text-sm text-muted-foreground">
                      <span>Across 6 departments</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Charts Row 1 */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>Average Approval Time Trend</CardTitle>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <LineChart data={approvalTimeData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="month" />
                      <YAxis />
                      <Tooltip />
                      <Legend />
                      <Line 
                        type="monotone" 
                        dataKey="avgHours" 
                        stroke="#2563eb" 
                        strokeWidth={2}
                        name="Avg Hours"
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Document Status Distribution</CardTitle>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                      <Pie
                        data={documentStatusData}
                        cx="50%"
                        cy="50%"
                        labelLine={false}
                        label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                        outerRadius={80}
                        fill="#8884d8"
                        dataKey="value"
                      >
                        {documentStatusData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </div>

            {/* Workflow Performance */}
            <Card>
              <CardHeader>
                <CardTitle>Workflow Performance</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={400}>
                  <BarChart data={workflowPerformanceData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="workflow" />
                    <YAxis yAxisId="left" />
                    <YAxis yAxisId="right" orientation="right" />
                    <Tooltip />
                    <Legend />
                    <Bar yAxisId="left" dataKey="completed" fill="#2563eb" name="Completed Documents" />
                    <Line yAxisId="right" dataKey="avgTime" stroke="#f59e0b" name="Avg Time (hours)" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Detailed Tables */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>Top Bottlenecks</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium">Contract Approvals</p>
                        <p className="text-sm text-muted-foreground">Finance Department</p>
                      </div>
                      <div className="text-right">
                        <p className="font-medium text-red-600">4.2h avg</p>
                        <p className="text-sm text-muted-foreground">12 pending</p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium">Budget Requests</p>
                        <p className="text-sm text-muted-foreground">Operations</p>
                      </div>
                      <div className="text-right">
                        <p className="font-medium text-orange-600">3.8h avg</p>
                        <p className="text-sm text-muted-foreground">8 pending</p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium">Purchase Orders</p>
                        <p className="text-sm text-muted-foreground">Procurement</p>
                      </div>
                      <div className="text-right">
                        <p className="font-medium text-yellow-600">2.9h avg</p>
                        <p className="text-sm text-muted-foreground">15 pending</p>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Most Active Approvers</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <div className="w-8 h-8 bg-blue-100 dark:bg-blue-900 rounded-full flex items-center justify-center">
                          <span className="text-sm font-medium">JD</span>
                        </div>
                        <div>
                          <p className="font-medium">John Doe</p>
                          <p className="text-sm text-muted-foreground">Finance Manager</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-medium">42 approvals</p>
                        <p className="text-sm text-muted-foreground">1.8h avg</p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <div className="w-8 h-8 bg-green-100 dark:bg-green-900 rounded-full flex items-center justify-center">
                          <span className="text-sm font-medium">SM</span>
                        </div>
                        <div>
                          <p className="font-medium">Sarah Miller</p>
                          <p className="text-sm text-muted-foreground">Operations Head</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-medium">38 approvals</p>
                        <p className="text-sm text-muted-foreground">2.1h avg</p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <div className="w-8 h-8 bg-purple-100 dark:bg-purple-900 rounded-full flex items-center justify-center">
                          <span className="text-sm font-medium">MJ</span>
                        </div>
                        <div>
                          <p className="font-medium">Mike Johnson</p>
                          <p className="text-sm text-muted-foreground">IT Director</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-medium">31 approvals</p>
                        <p className="text-sm text-muted-foreground">1.5h avg</p>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
