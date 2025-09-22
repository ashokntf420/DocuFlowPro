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
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

export default function Users() {
  const { toast } = useToast();
  const { isAuthenticated, isLoading, user } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");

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

  // Redirect if not admin
  useEffect(() => {
    if (!isLoading && isAuthenticated && user?.role !== "admin") {
      toast({
        title: "Access Denied",
        description: "You don't have permission to access this page",
        variant: "destructive",
      });
      window.location.href = "/";
      return;
    }
  }, [isAuthenticated, isLoading, user, toast]);

  const { data: users, isLoading: usersLoading } = useQuery({
    queryKey: ["/api/users"],
    retry: false,
    enabled: user?.role === "admin",
  });

  const getRoleBadgeVariant = (role: string) => {
    switch (role) {
      case "admin": return "default";
      case "approver": return "secondary";
      case "submitter": return "outline";
      default: return "outline";
    }
  };

  const getUserInitials = (firstName?: string, lastName?: string) => {
    if (firstName && lastName) {
      return `${firstName[0]}${lastName[0]}`;
    }
    return "U";
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  if (isLoading || !isAuthenticated) {
    return <div>Loading...</div>;
  }

  if (user?.role !== "admin") {
    return <div>Redirecting...</div>;
  }

  return (
    <div className="flex h-screen bg-background">
      <Sidebar />
      
      <div className="flex-1 flex flex-col overflow-hidden">
        <Header 
          title="User Management"
          subtitle="Manage users and their permissions"
          actions={
            <Button data-testid="button-invite-user">
              <i className="fas fa-user-plus mr-2"></i>
              Invite User
            </Button>
          }
        />
        
        <main className="flex-1 overflow-auto p-6">
          <div className="space-y-6">
            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center">
                    <div className="p-2 bg-blue-100 dark:bg-blue-900 rounded-lg">
                      <i className="fas fa-users text-blue-600 dark:text-blue-400"></i>
                    </div>
                    <div className="ml-4">
                      <p className="text-sm font-medium text-muted-foreground">Total Users</p>
                      <p className="text-2xl font-bold" data-testid="stat-total-users">
                        {users?.length || 0}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center">
                    <div className="p-2 bg-green-100 dark:bg-green-900 rounded-lg">
                      <i className="fas fa-user-shield text-green-600 dark:text-green-400"></i>
                    </div>
                    <div className="ml-4">
                      <p className="text-sm font-medium text-muted-foreground">Admins</p>
                      <p className="text-2xl font-bold" data-testid="stat-admin-users">
                        {users?.filter((u: any) => u.role === 'admin').length || 0}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center">
                    <div className="p-2 bg-orange-100 dark:bg-orange-900 rounded-lg">
                      <i className="fas fa-user-check text-orange-600 dark:text-orange-400"></i>
                    </div>
                    <div className="ml-4">
                      <p className="text-sm font-medium text-muted-foreground">Approvers</p>
                      <p className="text-2xl font-bold" data-testid="stat-approver-users">
                        {users?.filter((u: any) => u.role === 'approver').length || 0}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center">
                    <div className="p-2 bg-purple-100 dark:bg-purple-900 rounded-lg">
                      <i className="fas fa-user-edit text-purple-600 dark:text-purple-400"></i>
                    </div>
                    <div className="ml-4">
                      <p className="text-sm font-medium text-muted-foreground">Submitters</p>
                      <p className="text-2xl font-bold" data-testid="stat-submitter-users">
                        {users?.filter((u: any) => u.role === 'submitter').length || 0}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Filters */}
            <div className="flex items-center space-x-4">
              <Input
                placeholder="Search users..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-64"
                data-testid="input-search-users"
              />
              <Select value={roleFilter} onValueChange={setRoleFilter}>
                <SelectTrigger className="w-40" data-testid="select-role-filter">
                  <SelectValue placeholder="Role" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Roles</SelectItem>
                  <SelectItem value="admin">Admin</SelectItem>
                  <SelectItem value="approver">Approver</SelectItem>
                  <SelectItem value="submitter">Submitter</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Users Table */}
            <Card>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-muted">
                    <tr>
                      <th className="text-left py-3 px-6 text-sm font-medium text-muted-foreground">User</th>
                      <th className="text-left py-3 px-6 text-sm font-medium text-muted-foreground">Email</th>
                      <th className="text-left py-3 px-6 text-sm font-medium text-muted-foreground">Role</th>
                      <th className="text-left py-3 px-6 text-sm font-medium text-muted-foreground">Department</th>
                      <th className="text-left py-3 px-6 text-sm font-medium text-muted-foreground">Joined</th>
                      <th className="text-left py-3 px-6 text-sm font-medium text-muted-foreground">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {usersLoading ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-muted-foreground">
                          Loading users...
                        </td>
                      </tr>
                    ) : !users || users.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-muted-foreground">
                          No users found
                        </td>
                      </tr>
                    ) : (
                      users.map((userItem: any) => (
                        <tr key={userItem.id} className="hover:bg-accent">
                          <td className="py-4 px-6">
                            <div className="flex items-center space-x-3">
                              <Avatar className="w-8 h-8">
                                <AvatarImage 
                                  src={userItem.profileImageUrl} 
                                  alt={`${userItem.firstName} ${userItem.lastName}`}
                                />
                                <AvatarFallback>
                                  {getUserInitials(userItem.firstName, userItem.lastName)}
                                </AvatarFallback>
                              </Avatar>
                              <div>
                                <p className="text-sm font-medium text-foreground" data-testid={`user-name-${userItem.id}`}>
                                  {userItem.firstName} {userItem.lastName}
                                </p>
                                {userItem.id === user?.id && (
                                  <Badge variant="outline" className="text-xs">You</Badge>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="py-4 px-6">
                            <span className="text-sm text-foreground" data-testid={`user-email-${userItem.id}`}>
                              {userItem.email}
                            </span>
                          </td>
                          <td className="py-4 px-6">
                            <Badge 
                              variant={getRoleBadgeVariant(userItem.role)}
                              data-testid={`user-role-${userItem.id}`}
                            >
                              {userItem.role}
                            </Badge>
                          </td>
                          <td className="py-4 px-6">
                            <span className="text-sm text-muted-foreground" data-testid={`user-department-${userItem.id}`}>
                              {userItem.department || 'N/A'}
                            </span>
                          </td>
                          <td className="py-4 px-6">
                            <span className="text-sm text-muted-foreground" data-testid={`user-joined-${userItem.id}`}>
                              {formatDate(userItem.createdAt)}
                            </span>
                          </td>
                          <td className="py-4 px-6">
                            <div className="flex items-center space-x-2">
                              <Button 
                                variant="ghost" 
                                size="sm"
                                data-testid={`button-edit-user-${userItem.id}`}
                              >
                                <i className="fas fa-edit mr-1"></i>
                                Edit
                              </Button>
                              {userItem.id !== user?.id && (
                                <Button 
                                  variant="ghost" 
                                  size="sm"
                                  className="text-destructive hover:text-destructive"
                                  data-testid={`button-delete-user-${userItem.id}`}
                                >
                                  <i className="fas fa-trash mr-1"></i>
                                  Delete
                                </Button>
                              )}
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
        </main>
      </div>
    </div>
  );
}
