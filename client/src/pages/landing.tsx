import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function Landing() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800">
      <div className="container mx-auto px-4 py-16">
        <div className="text-center mb-16">
          <div className="flex items-center justify-center space-x-3 mb-6">
            <div className="w-12 h-12 bg-primary rounded-xl flex items-center justify-center">
              <i className="fas fa-file-signature text-primary-foreground text-lg"></i>
            </div>
            <h1 className="text-4xl font-bold text-gray-900 dark:text-white">FlowDocs</h1>
          </div>
          <h2 className="text-2xl font-semibold text-gray-700 dark:text-gray-300 mb-4">
            Document Approval & Workflow Automation
          </h2>
          <p className="text-lg text-gray-600 dark:text-gray-400 max-w-2xl mx-auto mb-8">
            Streamline your document approval processes with powerful workflow automation 
            designed for SMBs. Eliminate paper-based processes and accelerate decision-making.
          </p>
          
          <Button 
            onClick={() => window.location.href = '/api/login'}
            className="bg-primary hover:bg-primary/90 text-primary-foreground px-8 py-3 text-lg"
            data-testid="button-login"
          >
            <i className="fas fa-sign-in-alt mr-2"></i>
            Sign In to Get Started
          </Button>
        </div>

        <div className="grid md:grid-cols-3 gap-8 mb-16">
          <Card className="p-6 text-center">
            <CardContent className="pt-6">
              <div className="w-16 h-16 bg-green-100 dark:bg-green-900 rounded-full flex items-center justify-center mx-auto mb-4">
                <i className="fas fa-tachometer-alt text-green-600 dark:text-green-400 text-xl"></i>
              </div>
              <h3 className="text-xl font-semibold mb-2">Fast Approvals</h3>
              <p className="text-gray-600 dark:text-gray-400">
                Reduce approval times from days to hours with automated workflows and real-time notifications.
              </p>
            </CardContent>
          </Card>

          <Card className="p-6 text-center">
            <CardContent className="pt-6">
              <div className="w-16 h-16 bg-blue-100 dark:bg-blue-900 rounded-full flex items-center justify-center mx-auto mb-4">
                <i className="fas fa-shield-alt text-blue-600 dark:text-blue-400 text-xl"></i>
              </div>
              <h3 className="text-xl font-semibold mb-2">Secure & Compliant</h3>
              <p className="text-gray-600 dark:text-gray-400">
                Enterprise-grade security with comprehensive audit trails and compliance-ready features.
              </p>
            </CardContent>
          </Card>

          <Card className="p-6 text-center">
            <CardContent className="pt-6">
              <div className="w-16 h-16 bg-purple-100 dark:bg-purple-900 rounded-full flex items-center justify-center mx-auto mb-4">
                <i className="fas fa-users text-purple-600 dark:text-purple-400 text-xl"></i>
              </div>
              <h3 className="text-xl font-semibold mb-2">Team Collaboration</h3>
              <p className="text-gray-600 dark:text-gray-400">
                Enable seamless collaboration with role-based access and intelligent task routing.
              </p>
            </CardContent>
          </Card>
        </div>

        <div className="text-center">
          <h3 className="text-2xl font-semibold text-gray-800 dark:text-gray-200 mb-8">
            Key Features
          </h3>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="text-center">
              <i className="fas fa-project-diagram text-3xl text-primary mb-3"></i>
              <h4 className="font-semibold mb-2">Custom Workflows</h4>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Drag-and-drop workflow designer with conditional logic
              </p>
            </div>
            <div className="text-center">
              <i className="fas fa-cloud-upload-alt text-3xl text-primary mb-3"></i>
              <h4 className="font-semibold mb-2">Document Management</h4>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Support for PDF, Word, Excel with version control
              </p>
            </div>
            <div className="text-center">
              <i className="fas fa-bell text-3xl text-primary mb-3"></i>
              <h4 className="font-semibold mb-2">Smart Notifications</h4>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Email, mobile, and in-app notifications with escalation
              </p>
            </div>
            <div className="text-center">
              <i className="fas fa-chart-line text-3xl text-primary mb-3"></i>
              <h4 className="font-semibold mb-2">Analytics & Reports</h4>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Visual dashboards and exportable reports
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
