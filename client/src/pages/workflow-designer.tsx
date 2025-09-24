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
  BackgroundVariant,
  MiniMap,
  Connection,
  EdgeChange,
  NodeChange,
  useReactFlow,
  ReactFlowProvider,
  MarkerType,
  Panel,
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
import { Save, Play, Plus, Trash2, Settings, GitBranch, CheckCircle, X } from 'lucide-react';

// Import ReactFlow styles
import 'reactflow/dist/style.css';

// Import workflow status type from shared schema
type WorkflowStatus = 'draft' | 'published' | 'active' | 'inactive';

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

interface WorkflowCondition {
  id?: string;
  type: 'field_equals' | 'field_contains' | 'user_role' | 'document_type' | 'priority_level' | 'department' | 'custom';
  field?: string;
  operator: 'equals' | 'not_equals' | 'contains' | 'not_contains' | 'greater_than' | 'less_than';
  value: string;
  logicOperator?: 'AND' | 'OR';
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

const ConditionNode = ({ data }: any) => {
  // Extract conditions from node data
  const nodeConditions = data.conditions || [];
  const conditionCount = nodeConditions.length;
  
  // Create preview text from first condition
  let previewText = "Decision Point";
  if (conditionCount > 0) {
    const firstCondition = nodeConditions[0];
    previewText = conditionCount === 1 
      ? `${firstCondition.field} ${firstCondition.operator} ${firstCondition.value}`
      : `${firstCondition.field} ${firstCondition.operator} ${firstCondition.value} +${conditionCount - 1} more`;
  }
  
  return (
    <div className="px-4 py-2 shadow-lg rounded-md bg-white border-2 border-yellow-500">
      <div className="flex items-center">
        <GitBranch className="w-4 h-4 mr-2 text-yellow-500" />
        <div>
          <div className="text-sm font-bold">{data.label}</div>
          <div className="text-xs text-gray-500">
            {conditionCount > 0 ? `${conditionCount} condition${conditionCount > 1 ? 's' : ''}` : 'No conditions'}
          </div>
          {conditionCount > 0 && (
            <div className="text-xs text-gray-600 mt-1 max-w-48 truncate">
              {previewText}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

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
  const [snapToGrid, setSnapToGrid] = useState(true);
  const [showMiniMap, setShowMiniMap] = useState(true);
  const [workflowStatus, setWorkflowStatus] = useState<WorkflowStatus>('draft');
  const [selectedNode, setSelectedNode] = useState<any>(null);
  const [conditions, setConditions] = useState<Record<string, WorkflowCondition[]>>({});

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

  // Publish/Unpublish workflow mutation
  const publishWorkflowMutation = useMutation({
    mutationFn: async (action: 'publish' | 'unpublish') => {
      const newStatus: WorkflowStatus = action === 'publish' ? 'published' : 'draft';
      return apiRequest('PATCH', `/api/workflows/${id}/status`, { status: newStatus });
    },
    onSuccess: (_, action) => {
      const newStatus = action === 'publish' ? 'published' : 'draft';
      setWorkflowStatus(newStatus);
      toast({
        title: 'Success',
        description: `Workflow ${action === 'publish' ? 'published' : 'unpublished'} successfully`,
      });
      queryClient.invalidateQueries({ queryKey: ['/api/workflows', id] });
      queryClient.invalidateQueries({ queryKey: ['/api/workflows'] });
    },
    onError: (error: any) => {
      toast({
        title: 'Error',
        description: error.message || 'Failed to update workflow status',
        variant: 'destructive',
      });
    },
  });

  // Initialize workflow data
  useEffect(() => {
    if (workflow) {
      setWorkflowName(workflow?.name || '');
      const status: WorkflowStatus = (workflow?.status as WorkflowStatus) || 'draft';
      setWorkflowStatus(status);
      
      // Build conditions map for all nodes
      const nodeConditionsMap: Record<string, WorkflowCondition[]> = {};
      
      // Convert workflow nodes to React Flow nodes
      const flowNodes = workflow?.nodes?.map((node: WorkflowNode) => {
        // Extract conditions from node config or use empty array
        const nodeConditions = node.config?.conditions || [];
        nodeConditionsMap[node.id] = nodeConditions;
        
        return {
          id: node.id,
          type: node.type,
          position: node.position || { x: 100, y: 100 },
          data: { 
            label: node.name,
            type: node.type,
            approverRole: node.approverRole,
            escalationHours: node.escalationHours,
            conditions: nodeConditions, // Include condition data
          },
        };
      }) || [];

      // Convert workflow connections to React Flow edges
      const flowEdges = workflow?.connections?.map((conn: WorkflowConnection) => ({
        id: conn.id,
        source: conn.sourceNodeId,
        target: conn.targetNodeId,
        label: conn.label,
        markerEnd: {
          type: MarkerType.ArrowClosed,
        },
      })) || [];

      // Initialize conditions state from loaded data
      setConditions(nodeConditionsMap);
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
      label: '', // Will be set based on condition outcomes
    };
    setEdges((eds) => addEdge(newEdge, eds));
    setIsModified(true);
  }, [setEdges]);
  
  // Handle node selection
  const onNodeClick = useCallback((event: React.MouseEvent, node: any) => {
    setSelectedNode(node);
  }, []);
  
  // Hydrate conditions state when a condition node is selected
  useEffect(() => {
    if (selectedNode?.type === 'condition' && selectedNode?.data?.conditions) {
      // Ensure conditions state reflects the selected node's data
      setConditions(prev => ({
        ...prev,
        [selectedNode.id]: selectedNode.data.conditions || []
      }));
    }
  }, [selectedNode]);
  
  // Handle deselection when clicking on canvas
  const onPaneClick = useCallback(() => {
    setSelectedNode(null);
  }, []);
  
  // Condition management functions
  const addCondition = useCallback((nodeId: string) => {
    const newCondition: WorkflowCondition = {
      type: 'field_equals',
      field: '',
      operator: 'equals',
      value: '',
      logicOperator: 'AND'
    };
    
    setConditions(prev => {
      const newConditions = [...(prev[nodeId] || []), newCondition];
      
      // Update node data to reflect condition changes
      setNodes(currentNodes => 
        currentNodes.map(node => 
          node.id === nodeId ? {
            ...node,
            data: { ...node.data, conditions: newConditions }
          } : node
        )
      );
      
      return {
        ...prev,
        [nodeId]: newConditions
      };
    });
    setIsModified(true);
  }, [setNodes]);
  
  const updateCondition = useCallback((nodeId: string, index: number, updatedCondition: Partial<WorkflowCondition>) => {
    setConditions(prev => {
      const nodeConditions = prev[nodeId] || [];
      const newConditions = [...nodeConditions];
      newConditions[index] = { ...newConditions[index], ...updatedCondition };
      
      // Update node data to reflect condition changes
      setNodes(currentNodes => 
        currentNodes.map(node => 
          node.id === nodeId ? {
            ...node,
            data: { ...node.data, conditions: newConditions }
          } : node
        )
      );
      
      return {
        ...prev,
        [nodeId]: newConditions
      };
    });
    setIsModified(true);
  }, [setNodes]);
  
  const removeCondition = useCallback((nodeId: string, index: number) => {
    setConditions(prev => {
      const nodeConditions = prev[nodeId] || [];
      const newConditions = nodeConditions.filter((_, i) => i !== index);
      
      // Update node data to reflect condition changes
      setNodes(currentNodes => 
        currentNodes.map(node => 
          node.id === nodeId ? {
            ...node,
            data: { ...node.data, conditions: newConditions }
          } : node
        )
      );
      
      return {
        ...prev,
        [nodeId]: newConditions
      };
    });
    setIsModified(true);
  }, [setNodes]);
  
  // Condition Rule Builder Component
  const ConditionRuleBuilder = ({ nodeId }: { nodeId: string }) => {
    const nodeConditions = conditions[nodeId] || [];
    
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-sm flex items-center justify-between">
            <span>Condition Rules</span>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => addCondition(nodeId)}
              data-testid="button-add-condition"
            >
              <Plus className="w-3 h-3 mr-1" /> Add Rule
            </Button>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {nodeConditions.length === 0 ? (
            <div className="text-sm text-gray-500 text-center py-4">
              No conditions defined. Click "Add Rule" to create your first condition.
            </div>
          ) : (
            nodeConditions.map((condition, index) => (
              <div key={index} className="border rounded-lg p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-gray-600">Rule {index + 1}</span>
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={() => removeCondition(nodeId, index)}
                    className="h-6 w-6 p-0"
                    data-testid={`button-remove-condition-${index}`}
                  >
                    <X className="w-3 h-3" />
                  </Button>
                </div>
                
                <div className="space-y-2">
                  <div>
                    <label className="text-xs font-medium">Condition Type</label>
                    <Select 
                      value={condition.type} 
                      onValueChange={(value: any) => updateCondition(nodeId, index, { type: value })}
                    >
                      <SelectTrigger className="h-8">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="field_equals">Field Equals</SelectItem>
                        <SelectItem value="field_contains">Field Contains</SelectItem>
                        <SelectItem value="user_role">User Role</SelectItem>
                        <SelectItem value="document_type">Document Type</SelectItem>
                        <SelectItem value="priority_level">Priority Level</SelectItem>
                        <SelectItem value="department">Department</SelectItem>
                        <SelectItem value="custom">Custom</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  
                  <div>
                    <label className="text-xs font-medium">Field</label>
                    <Input
                      placeholder="e.g., amount, department, priority"
                      value={condition.field || ''}
                      onChange={(e) => updateCondition(nodeId, index, { field: e.target.value })}
                      className="h-8"
                      data-testid={`input-condition-field-${index}`}
                    />
                  </div>
                  
                  <div>
                    <label className="text-xs font-medium">Operator</label>
                    <Select 
                      value={condition.operator} 
                      onValueChange={(value: any) => updateCondition(nodeId, index, { operator: value })}
                    >
                      <SelectTrigger className="h-8">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="equals">Equals</SelectItem>
                        <SelectItem value="not_equals">Not Equals</SelectItem>
                        <SelectItem value="contains">Contains</SelectItem>
                        <SelectItem value="not_contains">Not Contains</SelectItem>
                        <SelectItem value="greater_than">Greater Than</SelectItem>
                        <SelectItem value="less_than">Less Than</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  
                  <div>
                    <label className="text-xs font-medium">Value</label>
                    <Input
                      placeholder="Comparison value"
                      value={condition.value}
                      onChange={(e) => updateCondition(nodeId, index, { value: e.target.value })}
                      className="h-8"
                      data-testid={`input-condition-value-${index}`}
                    />
                  </div>
                  
                  {index < nodeConditions.length - 1 && (
                    <div>
                      <label className="text-xs font-medium">Logic Operator</label>
                      <Select 
                        value={condition.logicOperator || 'AND'} 
                        onValueChange={(value: any) => updateCondition(nodeId, index, { logicOperator: value })}
                      >
                        <SelectTrigger className="h-8">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="AND">AND</SelectItem>
                          <SelectItem value="OR">OR</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
          
          {nodeConditions.length > 0 && (
            <div className="text-xs text-gray-600 bg-blue-50 p-2 rounded">
              <strong>Preview:</strong> Documents will proceed if {nodeConditions.length === 1 ? 'this condition is' : 'these conditions are'} met.
            </div>
          )}
        </CardContent>
      </Card>
    );
  };

  const onNodeDragStop = useCallback(() => {
    setIsModified(true);
  }, []);

  // Snap to grid functionality
  const onNodeDrag = useCallback((_: any, node: Node) => {
    if (snapToGrid) {
      const gridSize = 20;
      node.position = {
        x: Math.round(node.position.x / gridSize) * gridSize,
        y: Math.round(node.position.y / gridSize) * gridSize,
      };
    }
  }, [snapToGrid]);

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

      const nodeId = `node-${Date.now()}`;
      const newNode = {
        id: nodeId,
        type,
        position,
        data: { 
          label: `${type} node`,
          type,
          approverRole: type === 'approval' ? 'approver' : undefined,
          escalationHours: type === 'approval' ? 24 : undefined,
          conditions: [],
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

  // Workflow validation functions
  const validateWorkflow = () => {
    const validationErrors: string[] = [];

    // Check for single start node
    const startNodes = nodes.filter(node => node.type === 'start');
    if (startNodes.length === 0) {
      validationErrors.push('Workflow must have exactly one Start node');
    } else if (startNodes.length > 1) {
      validationErrors.push('Workflow can only have one Start node');
    }

    // Check for at least one end node
    const endNodes = nodes.filter(node => node.type === 'end');
    if (endNodes.length === 0) {
      validationErrors.push('Workflow must have at least one End node');
    }

    // Check for orphaned nodes (nodes without connections)
    if (nodes.length > 1) {
      const connectedNodeIds = new Set();
      edges.forEach(edge => {
        connectedNodeIds.add(edge.source);
        connectedNodeIds.add(edge.target);
      });
      
      const orphanedNodes = nodes.filter(node => 
        !connectedNodeIds.has(node.id) && nodes.length > 1
      );
      
      if (orphanedNodes.length > 0) {
        validationErrors.push(`${orphanedNodes.length} node(s) are not connected to the workflow`);
      }
    }

    // Check for unreachable end nodes
    if (startNodes.length === 1 && endNodes.length > 0) {
      const reachableNodes = getReachableNodes(startNodes[0].id, edges);
      const unreachableEndNodes = endNodes.filter(endNode => 
        !reachableNodes.has(endNode.id)
      );
      
      if (unreachableEndNodes.length > 0) {
        validationErrors.push(`${unreachableEndNodes.length} End node(s) are unreachable from Start`);
      }
    }

    return validationErrors;
  };

  // Helper function to find reachable nodes from a start point
  const getReachableNodes = (startNodeId: string, edges: any[]) => {
    const reachable = new Set<string>();
    const queue = [startNodeId];
    
    while (queue.length > 0) {
      const currentNodeId = queue.shift()!;
      if (reachable.has(currentNodeId)) continue;
      
      reachable.add(currentNodeId);
      
      // Find all nodes connected from this node
      edges.forEach(edge => {
        if (edge.source === currentNodeId && !reachable.has(edge.target)) {
          queue.push(edge.target);
        }
      });
    }
    
    return reachable;
  };

  const handleSave = async () => {
    try {
      // Validate workflow structure before saving
      const validationErrors = validateWorkflow();
      if (validationErrors.length > 0) {
        toast({
          title: 'Validation Error',
          description: validationErrors.join('. '),
          variant: 'destructive',
        });
        return;
      }

      // Convert React Flow data back to workflow data
      const workflowNodes = nodes.map(node => ({
        id: node.id, // Preserve the node ID for upsert logic
        type: node.data.type,
        name: node.data.label,
        position: node.position,
        approverRole: node.data.approverRole,
        escalationHours: node.data.escalationHours,
        // Include condition data for condition nodes
        config: { 
          ...(node.data.config || {}), 
          conditions: node.data.conditions || [] 
        },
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
          title={<div className="flex items-center gap-2">
            Workflow Designer
            <Badge 
              variant={workflowStatus === 'published' ? 'default' : 'outline'}
              className={workflowStatus === 'published' 
                ? 'bg-green-100 text-green-800 border-green-200' 
                : 'bg-yellow-100 text-yellow-800 border-yellow-200'
              }
              data-testid="workflow-status-badge"
            >
              {workflowStatus === 'published' ? '✅ Published' : '📝 Draft'}
            </Badge>
          </div>}
          subtitle={workflowStatus === 'published' 
            ? 'This workflow is live and processing documents'
            : 'Design advanced workflows with conditional logic - Save and publish when ready'
          }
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
              
              {(workflowStatus === 'draft' || workflowStatus === 'active' || !workflowStatus) ? (
                <Button 
                  onClick={() => publishWorkflowMutation.mutate('publish')}
                  disabled={isModified || publishWorkflowMutation.isPending}
                  className="bg-green-600 hover:bg-green-700"
                  data-testid="button-publish-workflow"
                >
                  <CheckCircle className="w-4 h-4 mr-2" />
                  {publishWorkflowMutation.isPending ? 'Publishing...' : 'Publish'}
                </Button>
              ) : (
                <Button 
                  variant="outline"
                  onClick={() => publishWorkflowMutation.mutate('unpublish')}
                  disabled={publishWorkflowMutation.isPending}
                  data-testid="button-unpublish-workflow"
                >
                  <Settings className="w-4 h-4 mr-2" />
                  {publishWorkflowMutation.isPending ? 'Unpublishing...' : 'Unpublish'}
                </Button>
              )}
              
              <Button variant="outline" data-testid="button-test-workflow">
                <Play className="w-4 h-4 mr-2" />
                Test Workflow
              </Button>
            </div>
          }
        />
        
        <div className="flex-1 flex">
          {/* Node Palette */}
          <div className="w-64 bg-card border-r p-4 overflow-y-auto">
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
            
            {/* Condition Rule Builder - appears when condition node is selected */}
            {selectedNode?.type === 'condition' && (
              <div className="mt-4">
                <ConditionRuleBuilder nodeId={selectedNode.id} />
              </div>
            )}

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
              onNodeDrag={onNodeDrag}
              onNodeClick={onNodeClick}
              onPaneClick={onPaneClick}
              nodeTypes={nodeTypes}
              fitView
              snapToGrid={snapToGrid}
              snapGrid={[20, 20]}
              data-testid="workflow-canvas"
            >
              <Controls data-testid="workflow-controls" showInteractive={false} />
              <Background variant={BackgroundVariant.Dots} gap={20} size={1} />
              {showMiniMap && (
                <MiniMap 
                  nodeStrokeColor={(n) => {
                    if (n.type === 'start') return '#22c55e';
                    if (n.type === 'end') return '#ef4444';
                    if (n.type === 'approval') return '#3b82f6';
                    if (n.type === 'condition') return '#eab308';
                    return '#6b7280';
                  }}
                  nodeColor={(n) => {
                    if (n.type === 'start') return '#dcfce7';
                    if (n.type === 'end') return '#fecaca';
                    if (n.type === 'approval') return '#dbeafe';
                    if (n.type === 'condition') return '#fef3c7';
                    return '#f3f4f6';
                  }}
                  nodeBorderRadius={8}
                  position="bottom-right"
                  data-testid="workflow-minimap"
                />
              )}
              <Panel position="top-right" className="flex gap-2">
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={() => setSnapToGrid(!snapToGrid)}
                  className={snapToGrid ? 'bg-blue-50' : ''}
                  data-testid="toggle-snap-to-grid"
                >
                  📐 Grid: {snapToGrid ? 'ON' : 'OFF'}
                </Button>
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={() => setShowMiniMap(!showMiniMap)}
                  className={showMiniMap ? 'bg-blue-50' : ''}
                  data-testid="toggle-minimap"
                >
                  🗺️ Map: {showMiniMap ? 'ON' : 'OFF'}
                </Button>
              </Panel>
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