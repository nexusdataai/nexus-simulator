/**
 * TaskDetailsModal Component
 * 
 * Displays detailed information about a task including all attributes
 * and associated recordings with playback controls.
 */

import React from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { 
  CheckCircle, 
  XCircle, 
  ArrowRightLeft,
  Clock,
  PhoneIncoming,
  PhoneOutgoing,
  User,
  Building,
  Calendar,
  Hash,
  Mic
} from 'lucide-react';
import { RecordingPlayer } from './RecordingPlayer';
import type { Task, Recording, TaskStatus, TaskDirection } from '@/services/wxccSimulatorService';

// ============================================================================
// Types
// ============================================================================

export interface TaskDetailsModalProps {
  task: Task | null;
  recordings: Recording[];
  isOpen: boolean;
  onClose: () => void;
  getRecordingUrl: (recordingId: string) => Promise<string>;
}

// ============================================================================
// Helper Functions
// ============================================================================

function getStatusIcon(status: TaskStatus): React.ReactNode {
  switch (status) {
    case 'completed':
      return <CheckCircle className="h-5 w-5 text-green-500" />;
    case 'abandoned':
      return <XCircle className="h-5 w-5 text-red-500" />;
    case 'transferred':
      return <ArrowRightLeft className="h-5 w-5 text-purple-500" />;
    case 'active':
      return <Clock className="h-5 w-5 text-blue-500" />;
    default:
      return <Clock className="h-5 w-5 text-gray-500" />;
  }
}

function getDirectionIcon(direction: TaskDirection): React.ReactNode {
  switch (direction) {
    case 'inbound':
      return <PhoneIncoming className="h-5 w-5 text-cyan-500" />;
    case 'outbound':
      return <PhoneOutgoing className="h-5 w-5 text-orange-500" />;
    default:
      return null;
  }
}

function formatTimestamp(timestamp: string | number | undefined): string {
  if (!timestamp) return '-';
  
  try {
    const date = typeof timestamp === 'number' 
      ? new Date(timestamp) 
      : new Date(timestamp);
    return date.toLocaleString();
  } catch {
    return String(timestamp);
  }
}

// ============================================================================
// Helper Components
// ============================================================================

interface DetailRowProps {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
}

function DetailRow({ icon, label, value }: DetailRowProps) {
  return (
    <div className="flex items-start gap-3 py-2">
      <div className="text-muted-foreground mt-0.5">{icon}</div>
      <div className="flex-1 min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-sm font-medium break-all">{value || '-'}</p>
      </div>
    </div>
  );
}

// ============================================================================
// Main Component
// ============================================================================

export function TaskDetailsModal({
  task,
  recordings,
  isOpen,
  onClose,
  getRecordingUrl
}: TaskDetailsModalProps) {
  if (!task) return null;

  const { attributes } = task;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto mx-4">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3">
            {getStatusIcon(attributes.status)}
            <span>Task Details</span>
            <Badge variant="outline" className="ml-auto font-mono text-xs">
              {task.id}
            </Badge>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Status & Direction */}
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              {getStatusIcon(attributes.status)}
              <Badge 
                variant={attributes.status === 'completed' ? 'default' : 
                        attributes.status === 'abandoned' ? 'destructive' : 'secondary'}
              >
                {attributes.status}
              </Badge>
            </div>
            <div className="flex items-center gap-2">
              {getDirectionIcon(attributes.direction)}
              <span className="text-sm capitalize">{attributes.direction}</span>
            </div>
          </div>

          <Separator />

          {/* Task Information */}
          <div>
            <h3 className="text-sm font-semibold mb-3">Task Information</h3>
            <div className="grid grid-cols-2 gap-x-6">
              <DetailRow
                icon={<Hash className="h-4 w-4" />}
                label="Task ID"
                value={<span className="font-mono text-xs">{task.id}</span>}
              />
              <DetailRow
                icon={<Calendar className="h-4 w-4" />}
                label="Task Name"
                value={task.taskName}
              />
              <DetailRow
                icon={<Calendar className="h-4 w-4" />}
                label="Start Time"
                value={formatTimestamp(task.startTime)}
              />
              <DetailRow
                icon={<Calendar className="h-4 w-4" />}
                label="End Time"
                value={formatTimestamp(task.endTime)}
              />
              <DetailRow
                icon={<Calendar className="h-4 w-4" />}
                label="Created"
                value={formatTimestamp(task.createdTime)}
              />
              <DetailRow
                icon={<Calendar className="h-4 w-4" />}
                label="Last Updated"
                value={formatTimestamp(task.lastUpdatedTime)}
              />
            </div>
          </div>

          <Separator />

          {/* Contact Information */}
          <div>
            <h3 className="text-sm font-semibold mb-3">Contact Information</h3>
            <div className="grid grid-cols-2 gap-x-6">
              <DetailRow
                icon={<PhoneIncoming className="h-4 w-4" />}
                label="Origin"
                value={<span className="font-mono">{attributes.origin}</span>}
              />
              <DetailRow
                icon={<PhoneOutgoing className="h-4 w-4" />}
                label="Destination"
                value={<span className="font-mono">{attributes.destination}</span>}
              />
              {attributes.ani && (
                <DetailRow
                  icon={<Hash className="h-4 w-4" />}
                  label="ANI"
                  value={<span className="font-mono">{attributes.ani}</span>}
                />
              )}
              {attributes.dnis && (
                <DetailRow
                  icon={<Hash className="h-4 w-4" />}
                  label="DNIS"
                  value={<span className="font-mono">{attributes.dnis}</span>}
                />
              )}
            </div>
          </div>

          <Separator />

          {/* Queue & Agent Information */}
          <div>
            <h3 className="text-sm font-semibold mb-3">Queue & Agent</h3>
            <div className="grid grid-cols-2 gap-x-6">
              <DetailRow
                icon={<Building className="h-4 w-4" />}
                label="Queue Name"
                value={attributes.queueName}
              />
              <DetailRow
                icon={<Hash className="h-4 w-4" />}
                label="Queue ID"
                value={attributes.queueId ? (
                  <span className="font-mono text-xs">{attributes.queueId}</span>
                ) : '-'}
              />
              <DetailRow
                icon={<User className="h-4 w-4" />}
                label="Agent Name"
                value={attributes.agentName}
              />
              <DetailRow
                icon={<Hash className="h-4 w-4" />}
                label="Agent ID"
                value={attributes.agentId ? (
                  <span className="font-mono text-xs">{attributes.agentId}</span>
                ) : '-'}
              />
              {attributes.wrapUpCode && (
                <DetailRow
                  icon={<Hash className="h-4 w-4" />}
                  label="Wrap Up Code"
                  value={attributes.wrapUpCode}
                />
              )}
            </div>
          </div>

          {/* Recordings */}
          {recordings.length > 0 && (
            <>
              <Separator />
              <div>
                <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
                  <Mic className="h-4 w-4" />
                  Recordings ({recordings.length})
                </h3>
                <div className="space-y-3">
                  {recordings.map((recording) => (
                    <RecordingPlayer
                      key={recording.id}
                      recording={recording}
                      getRecordingUrl={getRecordingUrl}
                    />
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default TaskDetailsModal;
