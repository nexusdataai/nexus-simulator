/**
 * SimulatorStatusCard Component
 * 
 * Displays the current WXCC Simulator status including enabled state,
 * organization ID, S3 bucket, task count, and recording count.
 */

import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { 
  RefreshCw, 
  CheckCircle, 
  XCircle, 
  AlertTriangle,
  Database,
  FolderOpen,
  Phone,
  Mic
} from 'lucide-react';
import type { SimulatorStatus } from '@/services/wxccSimulatorService';

// ============================================================================
// Types
// ============================================================================

export interface SimulatorStatusCardProps {
  status: SimulatorStatus | null;
  isLoading: boolean;
  error: string | null;
  onRefresh: () => void;
}

// ============================================================================
// Helper Components
// ============================================================================

function StatusBadge({ enabled }: { enabled: boolean }) {
  if (enabled) {
    return (
      <Badge variant="default" className="bg-green-500 hover:bg-green-600">
        <CheckCircle className="h-3 w-3 mr-1" />
        Enabled
      </Badge>
    );
  }
  return (
    <Badge variant="destructive">
      <XCircle className="h-3 w-3 mr-1" />
      Disabled
    </Badge>
  );
}

function StatusItem({ 
  icon: Icon, 
  label, 
  value 
}: { 
  icon: React.ElementType; 
  label: string; 
  value: string | number;
}) {
  return (
    <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg">
      <Icon className="h-5 w-5 text-muted-foreground" />
      <div className="flex-1 min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-sm font-medium truncate">{value}</p>
      </div>
    </div>
  );
}

function LoadingSkeleton() {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Skeleton className="h-6 w-24" />
        <Skeleton className="h-8 w-8 rounded-full" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-16 rounded-lg" />
        ))}
      </div>
    </div>
  );
}

function ErrorState({ error, onRetry }: { error: string; onRetry: () => void }) {
  // Check if this is a "not enabled" error (404 or config error)
  const isNotEnabled = error.includes('not available') || error.includes('WXCC_SIMULATOR_ENABLED') || error.includes('404');
  
  if (isNotEnabled) {
    return (
      <div className="flex flex-col items-center justify-center py-8 text-center">
        <AlertTriangle className="h-12 w-12 text-yellow-500 mb-4" />
        <h3 className="text-lg font-semibold mb-2">Simulator Not Enabled</h3>
        <p className="text-sm text-muted-foreground mb-4 max-w-sm">
          The WXCC Simulator is not enabled on the connected API server.
          The server needs to have WXCC_SIMULATOR_ENABLED=true set.
        </p>
        <div className="text-xs text-muted-foreground bg-muted p-3 rounded-lg font-mono mb-4">
          <p>To enable the simulator on the backend:</p>
          <p className="mt-1">WXCC_SIMULATOR_ENABLED=true</p>
          <p>WXCC_SIMULATOR_BUCKET=your-s3-bucket</p>
        </div>
        <Button variant="outline" onClick={onRetry}>
          <RefreshCw className="h-4 w-4 mr-2" />
          Retry
        </Button>
      </div>
    );
  }
  
  return (
    <div className="flex flex-col items-center justify-center py-8 text-center">
      <AlertTriangle className="h-12 w-12 text-yellow-500 mb-4" />
      <h3 className="text-lg font-semibold mb-2">Unable to Load Status</h3>
      <p className="text-sm text-muted-foreground mb-4 max-w-sm">{error}</p>
      <Button variant="outline" onClick={onRetry}>
        <RefreshCw className="h-4 w-4 mr-2" />
        Retry
      </Button>
    </div>
  );
}

function NotConfiguredState() {
  return (
    <div className="flex flex-col items-center justify-center py-8 text-center">
      <AlertTriangle className="h-12 w-12 text-yellow-500 mb-4" />
      <h3 className="text-lg font-semibold mb-2">Simulator Not Configured</h3>
      <p className="text-sm text-muted-foreground mb-4 max-w-sm">
        The WXCC Simulator is not enabled or S3 bucket is not configured.
        Please check your backend configuration.
      </p>
      <div className="text-xs text-muted-foreground bg-muted p-3 rounded-lg font-mono">
        <p>Required environment variables:</p>
        <p className="mt-1">WXCC_SIMULATOR_ENABLED=true</p>
        <p>WXCC_SIMULATOR_BUCKET=your-bucket</p>
      </div>
    </div>
  );
}

// ============================================================================
// Main Component
// ============================================================================

export function SimulatorStatusCard({
  status,
  isLoading,
  error,
  onRefresh
}: SimulatorStatusCardProps) {
  // Loading state
  if (isLoading && !status) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Simulator Status</CardTitle>
        </CardHeader>
        <CardContent>
          <LoadingSkeleton />
        </CardContent>
      </Card>
    );
  }

  // Error state
  if (error && !status) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Simulator Status</CardTitle>
        </CardHeader>
        <CardContent>
          <ErrorState error={error} onRetry={onRefresh} />
        </CardContent>
      </Card>
    );
  }

  // Not configured state
  if (status && !status.enabled) {
    return (
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-lg">Simulator Status</CardTitle>
          <StatusBadge enabled={false} />
        </CardHeader>
        <CardContent>
          <NotConfiguredState />
        </CardContent>
      </Card>
    );
  }

  // Normal state with data
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-lg">Simulator Status</CardTitle>
        <div className="flex items-center gap-2">
          {status && <StatusBadge enabled={status.enabled} />}
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={onRefresh}
            disabled={isLoading}
            className="h-8 w-8"
          >
            <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {status && (
          <div className="grid grid-cols-2 gap-3">
            <StatusItem 
              icon={Database} 
              label="Organization ID" 
              value={status.org_id} 
            />
            <StatusItem 
              icon={FolderOpen} 
              label="S3 Bucket" 
              value={status.bucket || 'Not configured'} 
            />
            <StatusItem 
              icon={Phone} 
              label="Total Tasks" 
              value={status.task_count} 
            />
            <StatusItem 
              icon={Mic} 
              label="Total Recordings" 
              value={status.recording_count} 
            />
          </div>
        )}
        {status?.last_updated && (
          <p className="text-xs text-muted-foreground mt-3 text-right">
            Last updated: {new Date(status.last_updated).toLocaleString()}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

export default SimulatorStatusCard;
