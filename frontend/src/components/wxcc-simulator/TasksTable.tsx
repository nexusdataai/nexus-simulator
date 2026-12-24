/**
 * TasksTable Component
 * 
 * Displays a paginated table of tasks with sorting, selection,
 * and visual status indicators.
 */

import React, { useState, useMemo } from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { 
  CheckCircle, 
  XCircle, 
  ArrowRightLeft,
  Clock,
  PhoneIncoming,
  PhoneOutgoing,
  Mic,
  ChevronLeft,
  ChevronRight,
  Database
} from 'lucide-react';
import type { Task, TaskStatus, TaskDirection } from '@/services/wxccSimulatorService';

// ============================================================================
// Types
// ============================================================================

export interface TasksTableProps {
  tasks: Task[];
  isLoading: boolean;
  onTaskSelect: (task: Task) => void;
  selectedTaskId: string | null;
  hasRecordings?: (taskId: string) => boolean;
}

// ============================================================================
// Constants
// ============================================================================

const PAGE_SIZE = 10;

// ============================================================================
// Utility Functions
// ============================================================================

export function getStatusIcon(status: TaskStatus): React.ReactNode {
  switch (status) {
    case 'completed':
      return <CheckCircle className="h-4 w-4 text-green-500" />;
    case 'abandoned':
      return <XCircle className="h-4 w-4 text-red-500" />;
    case 'transferred':
      return <ArrowRightLeft className="h-4 w-4 text-purple-500" />;
    case 'active':
      return <Clock className="h-4 w-4 text-blue-500" />;
    default:
      return <Clock className="h-4 w-4 text-gray-500" />;
  }
}

export function getStatusBadgeVariant(status: TaskStatus): 'default' | 'destructive' | 'secondary' | 'outline' {
  switch (status) {
    case 'completed':
      return 'default';
    case 'abandoned':
      return 'destructive';
    case 'transferred':
      return 'secondary';
    default:
      return 'outline';
  }
}

export function getDirectionIcon(direction: TaskDirection): React.ReactNode {
  switch (direction) {
    case 'inbound':
      return <PhoneIncoming className="h-4 w-4 text-cyan-500" />;
    case 'outbound':
      return <PhoneOutgoing className="h-4 w-4 text-orange-500" />;
    default:
      return null;
  }
}

export function sortTasksByCreatedTime(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => {
    const timeA = a.createdTime || 0;
    const timeB = b.createdTime || 0;
    return timeB - timeA; // Descending (newest first)
  });
}

export function truncateId(id: string, maxLength: number = 12): string {
  if (id.length <= maxLength) return id;
  return `${id.substring(0, maxLength)}...`;
}

// ============================================================================
// Helper Components
// ============================================================================

function LoadingSkeleton() {
  return (
    <div className="space-y-2">
      {[1, 2, 3, 4, 5].map((i) => (
        <Skeleton key={i} className="h-12 w-full" />
      ))}
    </div>
  );
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <Database className="h-12 w-12 text-muted-foreground mb-4" />
      <h3 className="text-lg font-semibold mb-2">No Tasks Found</h3>
      <p className="text-sm text-muted-foreground max-w-sm">
        The simulator has no tasks. Use the "Seed Data" button to populate it with sample data for testing.
      </p>
    </div>
  );
}


interface PaginationProps {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  onPageChange: (page: number) => void;
}

function Pagination({ currentPage, totalPages, totalItems, onPageChange }: PaginationProps) {
  const startItem = (currentPage - 1) * PAGE_SIZE + 1;
  const endItem = Math.min(currentPage * PAGE_SIZE, totalItems);

  return (
    <div className="flex items-center justify-between px-2 py-3 border-t">
      <p className="text-sm text-muted-foreground">
        Showing {startItem}-{endItem} of {totalItems} tasks
      </p>
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage === 1}
        >
          <ChevronLeft className="h-4 w-4" />
          Previous
        </Button>
        <span className="text-sm text-muted-foreground">
          Page {currentPage} of {totalPages}
        </span>
        <Button
          variant="outline"
          size="sm"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage === totalPages}
        >
          Next
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

// ============================================================================
// Main Component
// ============================================================================

export function TasksTable({
  tasks,
  isLoading,
  onTaskSelect,
  selectedTaskId,
  hasRecordings = () => false
}: TasksTableProps) {
  const [currentPage, setCurrentPage] = useState(1);

  // Sort tasks by created time (newest first)
  const sortedTasks = useMemo(() => sortTasksByCreatedTime(tasks), [tasks]);

  // Paginate
  const totalPages = Math.max(1, Math.ceil(sortedTasks.length / PAGE_SIZE));
  const paginatedTasks = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return sortedTasks.slice(start, start + PAGE_SIZE);
  }, [sortedTasks, currentPage]);

  // Reset to page 1 when tasks change
  React.useEffect(() => {
    setCurrentPage(1);
  }, [tasks.length]);

  // Loading state
  if (isLoading && tasks.length === 0) {
    return <LoadingSkeleton />;
  }

  // Empty state
  if (tasks.length === 0) {
    return <EmptyState />;
  }

  return (
    <div className="border rounded-lg">
      <div className="overflow-x-auto">
        <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-[140px]">Task ID</TableHead>
            <TableHead className="w-[120px]">Status</TableHead>
            <TableHead className="w-[100px]">Direction</TableHead>
            <TableHead>Origin</TableHead>
            <TableHead>Destination</TableHead>
            <TableHead>Queue</TableHead>
            <TableHead>Agent</TableHead>
            <TableHead className="w-[60px] text-center">Rec</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {paginatedTasks.map((task) => (
            <TableRow
              key={task.id}
              className={`cursor-pointer hover:bg-muted/50 ${
                selectedTaskId === task.id ? 'bg-muted' : ''
              }`}
              onClick={() => onTaskSelect(task)}
            >
              <TableCell className="font-mono text-xs">
                {truncateId(task.id)}
              </TableCell>
              <TableCell>
                <div className="flex items-center gap-2">
                  {getStatusIcon(task.attributes.status)}
                  <Badge variant={getStatusBadgeVariant(task.attributes.status)} className="text-xs">
                    {task.attributes.status}
                  </Badge>
                </div>
              </TableCell>
              <TableCell>
                <div className="flex items-center gap-2">
                  {getDirectionIcon(task.attributes.direction)}
                  <span className="text-sm capitalize">{task.attributes.direction}</span>
                </div>
              </TableCell>
              <TableCell className="font-mono text-sm">
                {task.attributes.origin || '-'}
              </TableCell>
              <TableCell className="font-mono text-sm">
                {task.attributes.destination || '-'}
              </TableCell>
              <TableCell className="text-sm truncate max-w-[150px]">
                {task.attributes.queueName || '-'}
              </TableCell>
              <TableCell className="text-sm truncate max-w-[120px]">
                {task.attributes.agentName || '-'}
              </TableCell>
              <TableCell className="text-center">
                {hasRecordings(task.id) && (
                  <Mic className="h-4 w-4 text-green-500 mx-auto" />
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
        </Table>
      </div>
      
      {totalPages > 1 && (
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          totalItems={sortedTasks.length}
          onPageChange={setCurrentPage}
        />
      )}
    </div>
  );
}

export default TasksTable;
