import { useCallback, useState, useRef, useEffect } from 'react';
import { useLocation, useParams } from 'wouter';
import { useQuery, useMutation } from '@tanstack/react-query';
import ReactFlow, {
  Node,
  Edge,
  addEdge,
  useNodesState,
  useEdgesState,
  Controls,
  Background,
  Connection,
  EdgeChange,
  NodeChange,
  useReactFlow,
  ReactFlowProvider,
  MarkerType,
} from 'reactflow';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import { apiRequest, queryClient } from '@/lib/queryClient';
import Sidebar from '@/components/layout/sidebar';
import Header from '@/components/layout/header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Save, Play, Plus, Trash2, Settings, GitBranch, CheckCircle } from 'lucide-react';

// Import ReactFlow styles
import 'reactflow/dist/style.css';

interface WorkflowNode {
  id: string;
  workflowId: string;
  type: 'start' | 'approval' | 'condition' | 'action' | 'end';
  name: string;
  description?: string;
  position: { x: number; y: number };
  config?: any;
  approverRole?: 'admin' | 'approver' | 'submitter';
  escalationHours?: number;
}

interface WorkflowConnection {
  id: string;
  workflowId: string;
  sourceNodeId: string;
  targetNodeId: string;
  label?: string;
  condition?: any;
}

// Custom node components
const ApprovalNode = ({ data }: any) => (
  <div className="px-4 py-2 shadow-lg rounded-md bg-white border-2 border-blue-500">
    <div className="flex items-center">
      <CheckCircle className="w-4 h-4 mr-2 text-blue-500" />
      <div>
        <div className="text-sm font-bold">{data.label}</div>
        <div className="text-xs text-gray-500">{data.approverRole}</div>
      </div>
    </div>
  </div>
);

const ConditionNode = ({ data }: any) => (
  <div className="px-4 py-2 shadow-lg rounded-md bg-white border-2 border-yellow-500">
    <div className="flex items-center">
      <GitBranch className="w-4 h-4 mr-2 text-yellow-500" />
      <div>
        <div className="text-sm font-bold">{data.label}</div>
        <div className="text-xs text-gray-500">Decision Point</div>
      </div>
    </div>
  </div>
);

const StartNode = ({ data }: any) => (
  <div className="px-4 py-2 shadow-lg rounded-full bg-green-100 border-2 border-green-500">
    <div className="flex items-center">
      <Play className="w-4 h-4 mr-2 text-green-500" />
      <div className="text-sm font-bold text-green-700">Start</div>
    </div>
  </div>
);

const EndNode = ({ data }: any) => (
  <div className="px-4 py-2 shadow-lg rounded-full bg-red-100 border-2 border-red-500">
    <div className="flex items-center">
      <div className="text-sm font-bold text-red-700">End</div>
    </div>
  </div>
);

const nodeTypes = {
  approval: ApprovalNode,
  condition: ConditionNode,
  start: StartNode,
  end: EndNode,
};

function WorkflowDesignerContent() {
  const { id } = useParams();
  const [, setLocation] = useLocation();
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const { toast } = useToast();
  const reactFlowWrapper = useRef<HTMLDivElement>(null);
  const [reactFlowInstance, setReactFlowInstance] = useState<any>(null);

  // State for the workflow designer
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [selectedNodeType, setSelectedNodeType] = useState('approval');
  const [workflowName, setWorkflowName] = useState('');
  const [isModified, setIsModified] = useState(false);

  // Fetch workflow data
  const { data: workflow, isLoading } = useQuery({
    queryKey: ['/api/workflows', id],
    enabled: !!id && isAuthenticated,
  });

  // Mutations for saving workflow
  const saveWorkflowMutation = useMutation({
    mutationFn: async (workflowData: any) => {
      if (id) {
        return apiRequest('PUT', `/api/workflows/${id}`, workflowData);
      } else {
        return apiRequest('POST', '/api/workflows', workflowData);
      }
    },
    onSuccess: () => {
      toast({
        title: 'Success',
        description: 'Workflow saved successfully',
      });
      setIsModified(false);
      queryClient.invalidateQueries({ queryKey: ['/api/workflows', id] });
      queryClient.invalidateQueries({ queryKey: ['/api/workflows'] });
    },
    onError: (error: any) => {
      toast({
        title: 'Error',
        description: error.message || 'Failed to save workflow',
        variant: 'destructive',
      });
    },
  });

  // Initialize workflow data
  useEffect(() => {
    if (workflow) {
      setWorkflowName(workflow.name);
      
      // Convert workflow nodes to React Flow nodes
      const flowNodes = workflow.nodes?.map((node: WorkflowNode) => ({
        id: node.id,
        type: node.type,
        position: node.position || { x: 100, y: 100 },
        data: { 
          label: node.name,
          type: node.type,
          approverRole: node.approverRole,
          escalationHours: node.escalationHours,
        },
      })) || [];

      // Convert workflow connections to React Flow edges
      const flowEdges = workflow.connections?.map((conn: WorkflowConnection) => ({
        id: conn.id,
        source: conn.sourceNodeId,
        target: conn.targetNodeId,
        label: conn.label,
        markerEnd: {
          type: MarkerType.ArrowClosed,
        },
      })) || [];

      setNodes(flowNodes);
      setEdges(flowEdges);
    }
  }, [workflow, setNodes, setEdges]);

  // Handle authentication redirect
  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      toast({
        title: 'Unauthorized',
        description: 'You are logged out. Logging in again...',
        variant: 'destructive',
      });
      setTimeout(() => {
        window.location.href = '/api/login';
      }, 500);
      return;
    }
  }, [isAuthenticated, authLoading, toast]);

  // Check admin role
  useEffect(() => {
    if (!authLoading && isAuthenticated && user?.role !== 'admin') {
      toast({
        title: 'Access Denied',
        description: "You don't have permission to access the workflow designer",
        variant: 'destructive',
      });
      setLocation('/workflows');
      return;
    }
  }, [isAuthenticated, authLoading, user, toast, setLocation]);

  const onConnect = useCallback((params: Connection) => {
    const newEdge = {
      ...params,
      id: `e${params.source}-${params.target}`,
      markerEnd: {
        type: MarkerType.ArrowClosed,
      },
    };
    setEdges((eds) => addEdge(newEdge, eds));
    setIsModified(true);
  }, [setEdges]);

  const onNodeDragStop = useCallback(() => {
    setIsModified(true);
  }, []);

  const onDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  const onDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault();

      if (!reactFlowInstance) return;

      const type = event.dataTransfer.getData('application/reactflow');
      if (typeof type === 'undefined' || !type) return;

      const position = reactFlowInstance.screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      });

      const newNode = {
        id: `node-${Date.now()}`,
        type,
        position,
        data: { 
          label: `${type} node`,
          type,
          approverRole: type === 'approval' ? 'approver' : undefined,
          escalationHours: type === 'approval' ? 24 : undefined,
        },
      };

      setNodes((nds) => nds.concat(newNode));
      setIsModified(true);
    },
    [reactFlowInstance, setNodes],
  );

  const onDragStart = (event: React.DragEvent, nodeType: string) => {
    event.dataTransfer.setData('application/reactflow', nodeType);
    event.dataTransfer.effectAllowed = 'move';
  };

  const handleSave = async () => {
    try {
      // Convert React Flow data back to workflow data
      const workflowNodes = nodes.map(node => ({
        id: node.id, // Preserve the node ID for upsert logic
        type: node.data.type,
        name: node.data.label,
        position: node.position,
        approverRole: node.data.approverRole,
        escalationHours: node.data.escalationHours,
      }));

      const workflowConnections = edges.map(edge => ({
        sourceNodeId: edge.source,
        targetNodeId: edge.target,
        label: edge.label,
      }));

      const workflowData = {
        name: workflowName,
        nodes: workflowNodes,
        connections: workflowConnections,
      };

      await saveWorkflowMutation.mutateAsync(workflowData);
    } catch (error) {
      console.error('Save error:', error);
    }
  };

  const handleDeleteNode = (nodeId: string) => {
    setNodes((nds) => nds.filter((node) => node.id !== nodeId));
    setEdges((eds) => eds.filter((edge) => edge.source !== nodeId && edge.target !== nodeId));
    setIsModified(true);
  };

  if (authLoading || isLoading) {
    return <div>Loading...</div>;
  }

  if (!isAuthenticated || user?.role !== 'admin') {
    return <div>Redirecting...</div>;
  }

  return (
    <div className="flex h-screen bg-background">
      <Sidebar />
      
      <div className="flex-1 flex flex-col overflow-hidden">
        <Header 
          title="Workflow Designer"
          subtitle="Design advanced workflows with conditional logic"
          actions={
            <div className="flex gap-2">
              <Button
                onClick={handleSave}
                disabled={!isModified || saveWorkflowMutation.isPending}
                data-testid="button-save-workflow"
              >
                <Save className="w-4 h-4 mr-2" />
                {saveWorkflowMutation.isPending ? 'Saving...' : 'Save'}
              </Button>
              <Button variant="outline" data-testid="button-test-workflow">
                <Play className="w-4 h-4 mr-2" />
                Test Workflow
              </Button>
            </div>
          }
        />
        
        <div className="flex-1 flex">
          {/* Node Palette */}
          <div className="w-64 bg-card border-r p-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Workflow Properties</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label className="text-sm font-medium">Name</label>
                  <Input
                    value={workflowName}
                    onChange={(e) => {
                      setWorkflowName(e.target.value);
                      setIsModified(true);
                    }}
                    placeholder="Workflow name"
                    data-testid="input-workflow-name"
                  />
                </div>
              </CardContent>
            </Card>

            <Card className="mt-4">
              <CardHeader>
                <CardTitle className="text-sm">Node Types</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div
                  className="p-3 border rounded cursor-move hover:bg-accent"
                  draggable
                  onDragStart={(event) => onDragStart(event, 'start')}
                  data-testid="node-type-start"
                >
                  <div className="flex items-center">
                    <Play className="w-4 h-4 mr-2 text-green-500" />
                    <span className="text-sm">Start</span>
                  </div>
                </div>
                
                <div
                  className="p-3 border rounded cursor-move hover:bg-accent"
                  draggable
                  onDragStart={(event) => onDragStart(event, 'approval')}
                  data-testid="node-type-approval"
                >
                  <div className="flex items-center">
                    <CheckCircle className="w-4 h-4 mr-2 text-blue-500" />
                    <span className="text-sm">Approval</span>
                  </div>
                </div>
                
                <div
                  className="p-3 border rounded cursor-move hover:bg-accent"
                  draggable
                  onDragStart={(event) => onDragStart(event, 'condition')}
                  data-testid="node-type-condition"
                >
                  <div className="flex items-center">
                    <GitBranch className="w-4 h-4 mr-2 text-yellow-500" />
                    <span className="text-sm">Condition</span>
                  </div>
                </div>
                
                <div
                  className="p-3 border rounded cursor-move hover:bg-accent"
                  draggable
                  onDragStart={(event) => onDragStart(event, 'end')}
                  data-testid="node-type-end"
                >
                  <div className="flex items-center">
                    <div className="w-4 h-4 mr-2 rounded-full bg-red-500" />
                    <span className="text-sm">End</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {isModified && (
              <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded">
                <p className="text-sm text-yellow-800">
                  You have unsaved changes. Remember to save your workflow.
                </p>
              </div>
            )}
          </div>

          {/* Flow Canvas */}
          <div className="flex-1" ref={reactFlowWrapper}>
            <ReactFlow
              nodes={nodes}
              edges={edges}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={onConnect}
              onInit={setReactFlowInstance}
              onDrop={onDrop}
              onDragOver={onDragOver}
              onNodeDragStop={onNodeDragStop}
              nodeTypes={nodeTypes}
              fitView
              data-testid="workflow-canvas"
            >
              <Controls data-testid="workflow-controls" />
              <Background variant="dots" gap={20} size={1} />
            </ReactFlow>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function WorkflowDesigner() {
  return (
    <ReactFlowProvider>
      <WorkflowDesignerContent />
    </ReactFlowProvider>
  );
}