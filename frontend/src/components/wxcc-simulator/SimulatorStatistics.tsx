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
    <Card className={`${color} border-0`}>
      <CardContent className="p-4">
        <div className="flex items-center gap-3">
          <div className={`p-2 rounded-lg bg-background/50`}>
            <Icon className={`h-5 w-5 ${iconColor}`} />
          </div>
          <div>
            <p className="text-2xl font-bold">{value}</p>
            <p className="text-xs text-muted-foreground">{label}</p>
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
    <div className="space-y-4">
      {/* Total Tasks */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
        <StatCard
          icon={Phone}
          label="Total Tasks"
          value={stats.total}
          color="bg-blue-50 dark:bg-blue-950/30"
          iconColor="text-blue-500"
        />
        
        {/* By Status */}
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
        
        {/* By Direction - Combined */}
        <div className="flex gap-2">
          <Card className="flex-1 bg-cyan-50 dark:bg-cyan-950/30 border-0">
            <CardContent className="p-3">
              <div className="flex items-center gap-2">
                <PhoneIncoming className="h-4 w-4 text-cyan-500" />
                <div>
                  <p className="text-lg font-bold">{stats.byDirection.inbound}</p>
                  <p className="text-xs text-muted-foreground">Inbound</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="flex-1 bg-orange-50 dark:bg-orange-950/30 border-0">
            <CardContent className="p-3">
              <div className="flex items-center gap-2">
                <PhoneOutgoing className="h-4 w-4 text-orange-500" />
                <div>
                  <p className="text-lg font-bold">{stats.byDirection.outbound}</p>
                  <p className="text-xs text-muted-foreground">Outbound</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

export default SimulatorStatistics;
