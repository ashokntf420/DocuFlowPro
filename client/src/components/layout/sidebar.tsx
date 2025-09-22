import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";

export default function Sidebar() {
  const [location] = useLocation();
  const { user } = useAuth();

  const isActive = (path: string) => location === path;

  const getUserInitials = () => {
    if (user?.firstName && user?.lastName) {
      return `${user.firstName[0]}${user.lastName[0]}`;
    }
    return "U";
  };

  const getUserName = () => {
    if (user?.firstName && user?.lastName) {
      return `${user.firstName} ${user.lastName}`;
    }
    return user?.email || "User";
  };

  return (
    <div className="w-64 bg-sidebar border-r border-sidebar-border flex flex-col">
      <div className="p-6 border-b border-sidebar-border">
        <div className="flex items-center space-x-3">
          <div className="w-8 h-8 bg-sidebar-primary rounded-lg flex items-center justify-center">
            <i className="fas fa-file-signature text-sidebar-primary-foreground text-sm"></i>
          </div>
          <div>
            <h1 className="text-lg font-semibold text-sidebar-foreground">FlowDocs</h1>
            <p className="text-xs text-muted-foreground">Workflow Automation</p>
          </div>
        </div>
      </div>
      
      <nav className="flex-1 px-4 py-6 space-y-2">
        <Link href="/">
          <a 
            className={`sidebar-link flex items-center space-x-3 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
              isActive('/') 
                ? 'active bg-sidebar-primary text-sidebar-primary-foreground' 
                : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
            }`}
            data-testid="link-dashboard"
          >
            <i className="fas fa-tachometer-alt w-4"></i>
            <span>Dashboard</span>
          </a>
        </Link>
        
        <Link href="/my-tasks">
          <a 
            className={`sidebar-link flex items-center space-x-3 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
              isActive('/my-tasks') 
                ? 'active bg-sidebar-primary text-sidebar-primary-foreground' 
                : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
            }`}
            data-testid="link-my-tasks"
          >
            <i className="fas fa-tasks w-4"></i>
            <span>My Tasks</span>
            <span className="ml-auto bg-sidebar-primary text-sidebar-primary-foreground text-xs rounded-full px-2 py-0.5">
              7
            </span>
          </a>
        </Link>
        
        <Link href="/submit-document">
          <a 
            className={`sidebar-link flex items-center space-x-3 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
              isActive('/submit-document') 
                ? 'active bg-sidebar-primary text-sidebar-primary-foreground' 
                : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
            }`}
            data-testid="link-submit-document"
          >
            <i className="fas fa-file-upload w-4"></i>
            <span>Submit Document</span>
          </a>
        </Link>
        
        <Link href="/documents">
          <a 
            className={`sidebar-link flex items-center space-x-3 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
              isActive('/documents') 
                ? 'active bg-sidebar-primary text-sidebar-primary-foreground' 
                : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
            }`}
            data-testid="link-documents"
          >
            <i className="fas fa-folder w-4"></i>
            <span>Documents</span>
          </a>
        </Link>
        
        <Link href="/workflows">
          <a 
            className={`sidebar-link flex items-center space-x-3 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
              isActive('/workflows') 
                ? 'active bg-sidebar-primary text-sidebar-primary-foreground' 
                : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
            }`}
            data-testid="link-workflows"
          >
            <i className="fas fa-project-diagram w-4"></i>
            <span>Workflows</span>
          </a>
        </Link>
        
        {user?.role === "admin" && (
          <div className="pt-4 border-t border-sidebar-border">
            <p className="px-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
              Admin
            </p>
            <Link href="/users">
              <a 
                className={`sidebar-link flex items-center space-x-3 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                  isActive('/users') 
                    ? 'active bg-sidebar-primary text-sidebar-primary-foreground' 
                    : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
                }`}
                data-testid="link-users"
              >
                <i className="fas fa-users w-4"></i>
                <span>User Management</span>
              </a>
            </Link>
            
            <Link href="/reports">
              <a 
                className={`sidebar-link flex items-center space-x-3 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                  isActive('/reports') 
                    ? 'active bg-sidebar-primary text-sidebar-primary-foreground' 
                    : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
                }`}
                data-testid="link-reports"
              >
                <i className="fas fa-chart-bar w-4"></i>
                <span>Reports</span>
              </a>
            </Link>
            
            <Link href="/settings">
              <a 
                className={`sidebar-link flex items-center space-x-3 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                  isActive('/settings') 
                    ? 'active bg-sidebar-primary text-sidebar-primary-foreground' 
                    : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
                }`}
                data-testid="link-settings"
              >
                <i className="fas fa-cog w-4"></i>
                <span>Settings</span>
              </a>
            </Link>
          </div>
        )}
      </nav>
      
      <div className="p-4 border-t border-sidebar-border">
        <div className="flex items-center space-x-3">
          <div className="w-8 h-8 bg-secondary rounded-full flex items-center justify-center">
            <span className="text-sm font-medium text-secondary-foreground" data-testid="user-initials">
              {getUserInitials()}
            </span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-sidebar-foreground truncate" data-testid="user-name">
              {getUserName()}
            </p>
            <p className="text-xs text-muted-foreground truncate" data-testid="user-role">
              {user?.role || 'User'}
            </p>
          </div>
          <Button 
            variant="ghost" 
            size="sm"
            onClick={() => window.location.href = '/api/logout'}
            className="text-muted-foreground hover:text-sidebar-foreground p-1"
            data-testid="button-logout"
          >
            <i className="fas fa-sign-out-alt text-sm"></i>
          </Button>
        </div>
      </div>
    </div>
  );
}
