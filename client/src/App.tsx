import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAuth } from "@/hooks/useAuth";
import Landing from "@/pages/landing";
import Dashboard from "@/pages/dashboard";
import MyTasks from "@/pages/my-tasks";
import SubmitDocument from "@/pages/submit-document";
import Documents from "@/pages/documents";
import Workflows from "@/pages/workflows";
import WorkflowDesigner from "@/pages/workflow-designer";
import Users from "@/pages/users";
import Reports from "@/pages/reports";
import Settings from "@/pages/settings";
import NotFound from "@/pages/not-found";

function Router() {
  const { isAuthenticated, isLoading } = useAuth();

  return (
    <Switch>
      {isLoading || !isAuthenticated ? (
        <Route path="/" component={Landing} />
      ) : (
        <>
          <Route path="/" component={Dashboard} />
          <Route path="/my-tasks" component={MyTasks} />
          <Route path="/submit-document" component={SubmitDocument} />
          <Route path="/documents" component={Documents} />
          <Route path="/workflows" component={Workflows} />
          <Route path="/workflow-designer/:id?" component={WorkflowDesigner} />
          <Route path="/users" component={Users} />
          <Route path="/reports" component={Reports} />
          <Route path="/settings" component={Settings} />
        </>
      )}
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Router />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
