/**
 * WXCCSimulatorPanel Component
 * 
 * Main container component for the WXCC Simulator management interface.
 * Orchestrates all child components and manages state.
 */

import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { 
  RefreshCw, 
  Database, 
  Trash2, 
  AlertCircle,
  Loader2,
  X,
  Server
} from 'lucide-react';

// Child components
import { SimulatorStatusCard } from './SimulatorStatusCard';
import { SimulatorStatistics } from './SimulatorStatistics';
import { TasksTable } from './TasksTable';
import { FilterControls, TaskFilters, filterTasks } from './FilterControls';
import { TaskDetailsModal } from './TaskDetailsModal';
import { SeedDataDialog, SeedConfig } from './SeedDataDialog';
import { ResetConfirmDialog } from './ResetConfirmDialog';
import { SampleRecordingsManager } from './SampleRecordingsManager';

// Service
import { 
  wxccSimulatorService,
  SimulatorStatus,
  Task,
  Recording,
  WXCCSimulatorError,
  type ApiVerificationStep,
} from '@/services/wxccSimulatorService';

// ============================================================================
// Types
// ============================================================================

interface PanelState {
  status: SimulatorStatus | null;
  tasks: Task[];
  isLoadingStatus: boolean;
  isLoadingTasks: boolean;
  statusError: string | null;
  tasksError: string | null;
}

// ============================================================================
// Main Component
// ============================================================================

export function WXCCSimulatorPanel() {
  const { toast } = useToast();

  // Server URL state
  const [serverUrl, setServerUrl] = useState<string>('');
  const [serverUrlOverride, setServerUrlOverride] = useState<string>('');

  // Main state
  const [state, setState] = useState<PanelState>({
    status: null,
    tasks: [],
    isLoadingStatus: true,
    isLoadingTasks: true,
    statusError: null,
    tasksError: null,
  });

  // Filter state
  const [filters, setFilters] = useState<TaskFilters>({
    status: 'all',
    direction: 'all',
  });
  const [searchQuery, setSearchQuery] = useState('');

  // Dialog state
  const [showSeedDialog, setShowSeedDialog] = useState(false);
  const [showResetDialog, setShowResetDialog] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  // Task details state
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [selectedTaskRecordings, setSelectedTaskRecordings] = useState<Recording[]>([]);
  const [showTaskDetails, setShowTaskDetails] = useState(false);

  const [verifySteps, setVerifySteps] = useState<ApiVerificationStep[] | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);

  // ============================================================================
  // Server URL Management
  // ============================================================================

  // Load initial server URL from config
  useEffect(() => {
    const loadServerUrl = async () => {
      try {
        const url = await wxccSimulatorService.getServerUrl();
        setServerUrl(url);
      } catch (error) {
        console.error('Failed to load server URL:', error);
      }
    };
    loadServerUrl();
  }, []);

  // Sync URL override with service
  useEffect(() => {
    const syncOverride = async () => {
      if (serverUrlOverride.trim()) {
        wxccSimulatorService.setServerUrlOverride(serverUrlOverride.trim());
        setServerUrl(serverUrlOverride.trim());
      } else {
        wxccSimulatorService.setServerUrlOverride(null);
        wxccSimulatorService.clearConfigCache();
        const configUrl = await wxccSimulatorService.getServerUrl();
        setServerUrl(configUrl);
      }
    };
    syncOverride();
  }, [serverUrlOverride]);

  // ============================================================================
  // Data Fetching
  // ============================================================================

  const fetchStatus = useCallback(async () => {
    setState(prev => ({ ...prev, isLoadingStatus: true, statusError: null }));
    try {
      console.log('🔄 Fetching simulator status...');
      const status = await wxccSimulatorService.getStatus();
      console.log('✅ Status fetched:', {
        enabled: status.enabled,
        task_count: status.task_count,
        recording_count: status.recording_count,
        bucket: status.bucket
      });
      if (status.api_base_url) {
        setServerUrl(status.api_base_url);
      }
      setState(prev => ({ ...prev, status, isLoadingStatus: false }));
    } catch (error) {
      const err = error as WXCCSimulatorError;
      console.error('❌ Failed to fetch status:', err);
      setState(prev => ({ 
        ...prev, 
        isLoadingStatus: false, 
        statusError: err.message || 'Failed to fetch status'
      }));
    }
  }, []);

  const fetchTasks = useCallback(async () => {
    setState(prev => ({ ...prev, isLoadingTasks: true, tasksError: null }));
    try {
      console.log('🔄 Fetching simulator tasks (pageSize: 100)...');
      const response = await wxccSimulatorService.getTasks({ pageSize: 100 });
      console.log('✅ Tasks fetched:', {
        count: response.data?.length || 0,
        meta_total: response.meta?.totalCount,
        first_task: response.data?.[0]?.id
      });
      setState(prev => ({ 
        ...prev, 
        tasks: response.data || [], 
        isLoadingTasks: false 
      }));
    } catch (error) {
      const err = error as WXCCSimulatorError;
      console.error('❌ Failed to fetch tasks:', err);
      setState(prev => ({ 
        ...prev, 
        isLoadingTasks: false, 
        tasksError: err.message || 'Failed to fetch tasks'
      }));
    }
  }, []);

  const refreshAll = useCallback(async () => {
    await Promise.all([fetchStatus(), fetchTasks()]);
  }, [fetchStatus, fetchTasks]);

  // Initial load
  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  // ============================================================================
  // Task Selection & Recordings
  // ============================================================================

  const handleTaskSelect = useCallback(async (task: Task) => {
    setSelectedTask(task);
    setSelectedTaskRecordings([]);
    setShowTaskDetails(true);

    // Fetch recordings for this task
    try {
      const response = await wxccSimulatorService.getCaptures([task.id]);
      const taskRecording = response.data?.find(tr => tr.taskId === task.id);
      if (taskRecording?.recording) {
        setSelectedTaskRecordings(taskRecording.recording);
      }
    } catch (error) {
      console.error('Failed to fetch recordings:', error);
      // Don't show error toast - recordings are optional
    }
  }, []);

  const handleCloseTaskDetails = useCallback(() => {
    setShowTaskDetails(false);
    setSelectedTask(null);
    setSelectedTaskRecordings([]);
  }, []);

  const getRecordingUrl = useCallback(async (recordingId: string): Promise<string> => {
    return wxccSimulatorService.getRecordingUrl(recordingId);
  }, []);

  // ============================================================================
  // Admin Operations
  // ============================================================================

  const handleSeedData = useCallback(async (config: SeedConfig) => {
    setIsSeeding(true);
    try {
      console.log('🌱 Starting seed operation:', config);
      
      // Reset first if requested
      if (config.resetFirst) {
        console.log('🗑️  Resetting data first...');
        await wxccSimulatorService.resetData();
        console.log('✅ Reset complete');
      }

      // Seed data
      console.log(`🌱 Seeding ${config.numTasks} tasks...`);
      const seedResponse = await wxccSimulatorService.seedData({
        num_tasks: config.numTasks,
        days_back: config.daysBack,
        include_recordings: config.includeRecordings,
      });
      console.log('✅ Seed response:', seedResponse);

      toast({
        title: 'Data seeded successfully',
        description: `Created ${config.numTasks} tasks${config.includeRecordings ? ' with recordings' : ''}`,
      });

      setShowSeedDialog(false);
      
      // Wait a moment for backend to finalize
      console.log('⏳ Waiting 1 second for backend to finalize...');
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      console.log('🔄 Refreshing data after seed...');
      await refreshAll();
      console.log('✅ Refresh complete');
    } catch (error) {
      const err = error as WXCCSimulatorError;
      console.error('❌ Seed failed:', err);
      toast({
        title: 'Seed failed',
        description: err.message || 'Failed to seed data',
        variant: 'destructive',
      });
    } finally {
      setIsSeeding(false);
    }
  }, [toast, refreshAll]);

  const handleResetData = useCallback(async () => {
    setIsResetting(true);
    try {
      await wxccSimulatorService.resetData();

      toast({
        title: 'Data reset successfully',
        description: 'All simulator data has been deleted',
      });

      setShowResetDialog(false);
      await refreshAll();
    } catch (error) {
      const err = error as WXCCSimulatorError;
      toast({
        title: 'Reset failed',
        description: err.message || 'Failed to reset data',
        variant: 'destructive',
      });
    } finally {
      setIsResetting(false);
    }
  }, [toast, refreshAll]);

  // ============================================================================
  // Filtered Tasks
  // ============================================================================

  const filteredTasks = filterTasks(state.tasks, filters, searchQuery);

  // ============================================================================
  // Render
  // ============================================================================

  const isSimulatorDisabled = state.status && !state.status.enabled;
  const hasConnectionError = state.statusError?.includes('network') || 
                             state.statusError?.includes('connect');

  return (
    <div className="h-full flex flex-col p-6 space-y-6 overflow-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">WXCC Simulator</h2>
          <p className="text-muted-foreground">
            Manage simulated tasks and recordings for testing
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={refreshAll}
            disabled={state.isLoadingStatus || state.isLoadingTasks}
          >
            {(state.isLoadingStatus || state.isLoadingTasks) ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4 mr-2" />
            )}
            Refresh
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowSeedDialog(true)}
            disabled={isSimulatorDisabled || state.isLoadingStatus}
          >
            <Database className="h-4 w-4 mr-2" />
            Seed Data
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowResetDialog(true)}
            disabled={isSimulatorDisabled || state.isLoadingStatus || state.tasks.length === 0}
          >
            <Trash2 className="h-4 w-4 mr-2" />
            Reset
          </Button>
        </div>
      </div>

      {/* Server URL Configuration */}
      <div className="bg-muted/50 rounded-lg p-4 space-y-3">
        <div className="flex items-center gap-2 text-sm font-medium">
          <Server className="h-4 w-4" />
          Server Configuration
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">Current Server URL</label>
            <Input value={serverUrl} disabled className="bg-muted text-sm h-8" />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground">URL Override (optional - leave empty to use config URL)</label>
            <div className="flex gap-2">
              <Input 
                value={serverUrlOverride} 
                onChange={(e) => setServerUrlOverride(e.target.value)}
                placeholder="Leave empty to use config URL"
                className="flex-1 text-sm h-8"
              />
              {serverUrlOverride && (
                <Button 
                  onClick={() => setServerUrlOverride('')}
                  variant="outline"
                  size="sm"
                  className="h-8 px-2"
                >
                  <X className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>
        </div>
        {state.status?.api_base_url ? (
          <div className="space-y-2 text-xs font-mono bg-background/80 rounded-md p-3 border">
            <p className="text-muted-foreground font-sans text-xs font-medium">Revup / Telco env (copy)</p>
            <p>WXCC_SIMULATOR_BASE_URL={state.status.api_base_url}</p>
            <p>WXCC_SIMULATOR_PUBLIC_URL={state.status.api_base_url}</p>
            {state.status.webex_connector_url ? (
              <p>WEBEX_CONNECTOR_MOCK_URL={state.status.webex_connector_url}</p>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Connection Error Banner */}
      {hasConnectionError && (
        <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-4 flex items-center gap-3">
          <AlertCircle className="h-5 w-5 text-destructive" />
          <div className="flex-1">
            <p className="font-medium text-destructive">Connection Error</p>
            <p className="text-sm text-muted-foreground">
              Unable to connect to the simulator backend. Please check that the server is running.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={refreshAll}>
            Retry
          </Button>
        </div>
      )}

      {/* Status and Statistics Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SimulatorStatusCard
          status={state.status}
          isLoading={state.isLoadingStatus}
          error={state.statusError}
          onRefresh={fetchStatus}
        />
        <SimulatorStatistics tasks={state.tasks} />
      </div>

      {/* API verification */}
      <div className="border rounded-lg p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-medium">API verification</h3>
            <p className="text-xs text-muted-foreground">
              Runs health, WXCC seed/tasks/captures, and mock Webex connector checks.
            </p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            disabled={isSimulatorDisabled || isVerifying}
            onClick={async () => {
              setIsVerifying(true);
              setVerifySteps(null);
              try {
                const steps = await wxccSimulatorService.runApiVerification({ seedTasks: 2 });
                setVerifySteps(steps);
                const allOk = steps.every((s) => s.ok);
                toast({
                  title: allOk ? 'API verification passed' : 'API verification had failures',
                  variant: allOk ? 'default' : 'destructive',
                });
                await refreshAll();
              } catch (e) {
                toast({
                  title: 'Verification failed',
                  description: e instanceof Error ? e.message : String(e),
                  variant: 'destructive',
                });
              } finally {
                setIsVerifying(false);
              }
            }}
          >
            {isVerifying ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
            Run checks
          </Button>
        </div>
        {verifySteps && (
          <ul className="text-sm space-y-1">
            {verifySteps.map((step) => (
              <li key={step.id} className={step.ok ? 'text-green-700 dark:text-green-400' : 'text-destructive'}>
                {step.ok ? '✓' : '✗'} {step.label}
                {step.detail ? ` — ${step.detail}` : ''}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Sample Recordings (collapsible) */}
      <SampleRecordingsManager
        isSimulatorEnabled={!!state.status?.enabled}
        onRecordingsChange={fetchStatus}
      />

      {/* Filter Controls */}
      <FilterControls
        filters={filters}
        onFiltersChange={setFilters}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        totalCount={state.tasks.length}
        filteredCount={filteredTasks.length}
      />

      {/* Tasks Table */}
      <div className="flex-1 min-h-0">
        <TasksTable
          tasks={filteredTasks}
          isLoading={state.isLoadingTasks}
          onTaskSelect={handleTaskSelect}
          selectedTaskId={selectedTask?.id || null}
        />
      </div>

      {/* Task Details Modal */}
      <TaskDetailsModal
        task={selectedTask}
        recordings={selectedTaskRecordings}
        isOpen={showTaskDetails}
        onClose={handleCloseTaskDetails}
        getRecordingUrl={getRecordingUrl}
      />

      {/* Seed Data Dialog */}
      <SeedDataDialog
        isOpen={showSeedDialog}
        onClose={() => setShowSeedDialog(false)}
        onConfirm={handleSeedData}
        isSeeding={isSeeding}
      />

      {/* Reset Confirm Dialog */}
      <ResetConfirmDialog
        isOpen={showResetDialog}
        onClose={() => setShowResetDialog(false)}
        onConfirm={handleResetData}
        isResetting={isResetting}
        taskCount={state.status?.task_count}
        recordingCount={state.status?.recording_count}
      />
    </div>
  );
}

export default WXCCSimulatorPanel;
