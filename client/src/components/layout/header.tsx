import { Button } from "@/components/ui/button";
import { ReactNode } from "react";

interface HeaderProps {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}

export default function Header({ title, subtitle, actions }: HeaderProps) {
  return (
    <header className="bg-card border-b border-border px-6 py-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-semibold text-foreground" data-testid="header-title">
            {title}
          </h2>
          {subtitle && (
            <p className="text-muted-foreground" data-testid="header-subtitle">
              {subtitle}
            </p>
          )}
        </div>
        
        <div className="flex items-center space-x-4">
          {actions}
          <div className="relative">
            <Button 
              variant="secondary" 
              size="sm"
              className="relative"
              data-testid="button-notifications"
            >
              <i className="fas fa-bell text-sm"></i>
              <span className="absolute -top-1 -right-1 bg-destructive text-destructive-foreground text-xs rounded-full w-4 h-4 flex items-center justify-center">
                3
              </span>
            </Button>
          </div>
        </div>
      </div>
    </header>
  );
}
