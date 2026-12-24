/**
 * FilterControls Component
 * 
 * Provides filter controls for the task list including status filter,
 * direction filter, and search input.
 */

import React from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Search, Filter } from 'lucide-react';
import type { Task, TaskStatus, TaskDirection } from '@/services/wxccSimulatorService';

// ============================================================================
// Types
// ============================================================================

export interface TaskFilters {
  status: TaskStatus | 'all';
  direction: TaskDirection | 'all';
}

export interface FilterControlsProps {
  filters: TaskFilters;
  onFiltersChange: (filters: TaskFilters) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  totalCount: number;
  filteredCount: number;
}

// ============================================================================
// Utility Functions
// ============================================================================

export function filterTasks(
  tasks: Task[],
  filters: TaskFilters,
  searchQuery: string
): Task[] {
  return tasks.filter(task => {
    // Status filter
    if (filters.status !== 'all' && task.attributes.status !== filters.status) {
      return false;
    }

    // Direction filter
    if (filters.direction !== 'all' && task.attributes.direction !== filters.direction) {
      return false;
    }

    // Search filter (origin or destination)
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim();
      const origin = (task.attributes.origin || '').toLowerCase();
      const destination = (task.attributes.destination || '').toLowerCase();
      
      if (!origin.includes(query) && !destination.includes(query)) {
        return false;
      }
    }

    return true;
  });
}

// ============================================================================
// Main Component
// ============================================================================

export function FilterControls({
  filters,
  onFiltersChange,
  searchQuery,
  onSearchChange,
  totalCount,
  filteredCount
}: FilterControlsProps) {
  const handleStatusChange = (value: string) => {
    onFiltersChange({
      ...filters,
      status: value as TaskStatus | 'all'
    });
  };

  const handleDirectionChange = (value: string) => {
    onFiltersChange({
      ...filters,
      direction: value as TaskDirection | 'all'
    });
  };

  const isFiltered = filters.status !== 'all' || filters.direction !== 'all' || searchQuery.trim() !== '';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-4">
        {/* Status Filter */}
        <div className="space-y-1.5">
          <Label htmlFor="status-filter" className="text-xs">Status</Label>
          <Select value={filters.status} onValueChange={handleStatusChange}>
            <SelectTrigger id="status-filter" className="w-[140px]">
              <SelectValue placeholder="All Statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
              <SelectItem value="abandoned">Abandoned</SelectItem>
              <SelectItem value="transferred">Transferred</SelectItem>
              <SelectItem value="active">Active</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Direction Filter */}
        <div className="space-y-1.5">
          <Label htmlFor="direction-filter" className="text-xs">Direction</Label>
          <Select value={filters.direction} onValueChange={handleDirectionChange}>
            <SelectTrigger id="direction-filter" className="w-[140px]">
              <SelectValue placeholder="All Directions" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Directions</SelectItem>
              <SelectItem value="inbound">Inbound</SelectItem>
              <SelectItem value="outbound">Outbound</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Search Input */}
        <div className="space-y-1.5 flex-1 min-w-[200px]">
          <Label htmlFor="search-input" className="text-xs">Search</Label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              id="search-input"
              type="text"
              placeholder="Search by phone number..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              className="pl-9"
            />
          </div>
        </div>

        {/* Results Count */}
        <div className="flex items-center gap-2 pb-0.5">
          {isFiltered ? (
            <Badge variant="secondary" className="flex items-center gap-1">
              <Filter className="h-3 w-3" />
              {filteredCount} of {totalCount}
            </Badge>
          ) : (
            <Badge variant="outline" className="text-muted-foreground">
              {totalCount} tasks
            </Badge>
          )}
        </div>
      </div>
    </div>
  );
}

export default FilterControls;
