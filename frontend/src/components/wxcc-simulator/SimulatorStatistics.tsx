/**
 * SimulatorStatistics Component
 * 
 * Displays summary statistics about the simulator data including
 * total tasks, tasks by status, and tasks by direction.
 */

import React, { useMemo } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { 
  Phone, 
  CheckCircle, 
  XCircle, 
  ArrowRightLeft,
  PhoneIncoming,
  PhoneOutgoing
} from 'lucide-react';
import type { Task, TaskStatus, TaskDirection } from '@/services/wxccSimulatorService';

// ============================================================================
// Types
// ============================================================================

export interface SimulatorStatisticsProps {
  tasks: Task[];
}

export interface TaskStatistics {
  total: number;
  byStatus: Record<TaskStatus, number>;
  byDirection: Record<TaskDirection, number>;
}

// ============================================================================
// Utility Functions
// ============================================================================

export function calculateStatistics(tasks: Task[]): TaskStatistics {
  const byStatus: Record<TaskStatus, number> = {
    active: 0,
    completed: 0,
    abandoned: 0,
    transferred: 0
  };

  const byDirection: Record<TaskDirection, number> = {
    inbound: 0,
    outbound: 0
  };

  for (const task of tasks) {
    const status = task.attributes.status;
    const direction = task.attributes.direction;

    if (status in byStatus) {
      byStatus[status]++;
    }

    if (direction in byDirection) {
      byDirection[direction]++;
    }
  }

  return {
    total: tasks.length,
    byStatus,
    byDirection
  };
}

// ============================================================================
// Helper Components
// ============================================================================

interface StatCardProps {
  icon: React.ElementType;
  label: string;
  value: number;
  color?: string;
  iconColor?: string;
}

function StatCard({ icon: Icon, label, value, color = 'bg-muted/50', iconColor = 'text-muted-foreground' }: StatCardProps) {
  return (
    <Card className={`${color} min-w-0 border-0`}>
      <CardContent className="p-3">
        <div className="flex items-center gap-2.5">
          <div className="rounded-lg bg-background/50 p-1.5">
            <Icon className={`h-4 w-4 shrink-0 ${iconColor}`} />
          </div>
          <div className="min-w-0">
            <p className="text-xl font-semibold leading-none">{value}</p>
            <p className="mt-1 truncate text-xs text-muted-foreground">{label}</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// ============================================================================
// Main Component
// ============================================================================

export function SimulatorStatistics({ tasks }: SimulatorStatisticsProps) {
  const stats = useMemo(() => calculateStatistics(tasks), [tasks]);

  return (
    <div className="min-w-0 space-y-2">
      <h3 className="text-sm font-medium text-foreground">Task summary</h3>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <StatCard
          icon={Phone}
          label="Total"
          value={stats.total}
          color="bg-blue-50 dark:bg-blue-950/30"
          iconColor="text-blue-500"
        />
        <StatCard
          icon={CheckCircle}
          label="Completed"
          value={stats.byStatus.completed}
          color="bg-green-50 dark:bg-green-950/30"
          iconColor="text-green-500"
        />
        <StatCard
          icon={XCircle}
          label="Abandoned"
          value={stats.byStatus.abandoned}
          color="bg-red-50 dark:bg-red-950/30"
          iconColor="text-red-500"
        />
        <StatCard
          icon={ArrowRightLeft}
          label="Transferred"
          value={stats.byStatus.transferred}
          color="bg-purple-50 dark:bg-purple-950/30"
          iconColor="text-purple-500"
        />
        <StatCard
          icon={PhoneIncoming}
          label="Inbound"
          value={stats.byDirection.inbound}
          color="bg-cyan-50 dark:bg-cyan-950/30"
          iconColor="text-cyan-500"
        />
        <StatCard
          icon={PhoneOutgoing}
          label="Outbound"
          value={stats.byDirection.outbound}
          color="bg-orange-50 dark:bg-orange-950/30"
          iconColor="text-orange-500"
        />
      </div>
    </div>
  );
}

export default SimulatorStatistics;
