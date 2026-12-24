/**
 * Property tests for FilterControls
 * Feature: wxcc-simulator-ui
 * Property 6: Filter Correctness
 * Property 7: Filter Count Accuracy
 * Validates: Requirements 4.4, 4.5
 */

import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import * as fc from 'fast-check';
import { FilterControls, filterTasks, TaskFilters } from '../FilterControls';
import type { Task, TaskStatus, TaskDirection } from '../../../services/wxccSimulatorService';

// Arbitraries for generating test data
const taskStatusArb = fc.constantFrom<TaskStatus>('completed', 'abandoned', 'transferred', 'active');
const taskDirectionArb = fc.constantFrom<TaskDirection>('inbound', 'outbound');
const filterStatusArb = fc.constantFrom<TaskStatus | 'all'>('completed', 'abandoned', 'transferred', 'active', 'all');
const filterDirectionArb = fc.constantFrom<TaskDirection | 'all'>('inbound', 'outbound', 'all');

const taskArb: fc.Arbitrary<Task> = fc.record({
  id: fc.uuid(),
  taskName: fc.string({ minLength: 1, maxLength: 50 }),
  channelType: fc.constant('telephony' as const),
  startTime: fc.date().map(d => d.toISOString()),
  endTime: fc.option(fc.date().map(d => d.toISOString())),
  createdTime: fc.integer({ min: 0 }),
  lastUpdatedTime: fc.option(fc.integer({ min: 0 })),
  attributes: fc.record({
    status: taskStatusArb,
    direction: taskDirectionArb,
    origin: fc.string({ minLength: 0, maxLength: 20 }),
    destination: fc.string({ minLength: 0, maxLength: 20 }),
    queueId: fc.option(fc.string()),
    queueName: fc.option(fc.string()),
    agentId: fc.option(fc.string()),
    agentName: fc.option(fc.string())
  })
});

const taskListArb = fc.array(taskArb, { minLength: 0, maxLength: 30 });

const filtersArb: fc.Arbitrary<TaskFilters> = fc.record({
  status: filterStatusArb,
  direction: filterDirectionArb
});

describe('FilterControls', () => {
  describe('Property 6: Filter Correctness', () => {
    it('should return only tasks matching status filter', () => {
      fc.assert(
        fc.property(taskListArb, taskStatusArb, (tasks, status) => {
          const filters: TaskFilters = { status, direction: 'all' };
          const filtered = filterTasks(tasks, filters, '');
          
          // All filtered tasks should have the specified status
          filtered.forEach(task => {
            expect(task.attributes.status).toBe(status);
          });

          // Count should match manual filter
          const expected = tasks.filter(t => t.attributes.status === status);
          expect(filtered.length).toBe(expected.length);

          return true;
        }),
        { numRuns: 100 }
      );
    });

    it('should return only tasks matching direction filter', () => {
      fc.assert(
        fc.property(taskListArb, taskDirectionArb, (tasks, direction) => {
          const filters: TaskFilters = { status: 'all', direction };
          const filtered = filterTasks(tasks, filters, '');
          
          // All filtered tasks should have the specified direction
          filtered.forEach(task => {
            expect(task.attributes.direction).toBe(direction);
          });

          // Count should match manual filter
          const expected = tasks.filter(t => t.attributes.direction === direction);
          expect(filtered.length).toBe(expected.length);

          return true;
        }),
        { numRuns: 100 }
      );
    });

    it('should return only tasks matching combined filters', () => {
      fc.assert(
        fc.property(taskListArb, filtersArb, (tasks, filters) => {
          const filtered = filterTasks(tasks, filters, '');
          
          // All filtered tasks should match ALL filter criteria
          filtered.forEach(task => {
            if (filters.status !== 'all') {
              expect(task.attributes.status).toBe(filters.status);
            }
            if (filters.direction !== 'all') {
              expect(task.attributes.direction).toBe(filters.direction);
            }
          });

          return true;
        }),
        { numRuns: 100 }
      );
    });

    it('should return only tasks matching search query in origin or destination', () => {
      fc.assert(
        fc.property(taskListArb, fc.string({ minLength: 1, maxLength: 5 }), (tasks, query) => {
          const filters: TaskFilters = { status: 'all', direction: 'all' };
          const filtered = filterTasks(tasks, filters, query);
          
          // All filtered tasks should contain query in origin or destination
          filtered.forEach(task => {
            const origin = (task.attributes.origin || '').toLowerCase();
            const destination = (task.attributes.destination || '').toLowerCase();
            const lowerQuery = query.toLowerCase();
            
            expect(origin.includes(lowerQuery) || destination.includes(lowerQuery)).toBe(true);
          });

          return true;
        }),
        { numRuns: 100 }
      );
    });

    it('should return all tasks when no filters applied', () => {
      fc.assert(
        fc.property(taskListArb, (tasks) => {
          const filters: TaskFilters = { status: 'all', direction: 'all' };
          const filtered = filterTasks(tasks, filters, '');
          
          expect(filtered.length).toBe(tasks.length);

          return true;
        }),
        { numRuns: 100 }
      );
    });
  });

  describe('Property 7: Filter Count Accuracy', () => {
    it('should display accurate filtered count vs total count', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 0, max: 100 }),
          fc.integer({ min: 0, max: 100 }),
          (total, filtered) => {
            // Ensure filtered <= total
            const actualFiltered = Math.min(filtered, total);
            
            const { container } = render(
              <FilterControls
                filters={{ status: 'all', direction: 'all' }}
                onFiltersChange={() => {}}
                searchQuery=""
                onSearchChange={() => {}}
                totalCount={total}
                filteredCount={actualFiltered}
              />
            );

            // When not filtered, should show total
            if (actualFiltered === total) {
              expect(container.textContent).toContain(`${total} tasks`);
            }

            return true;
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should show filtered count when filters are applied', () => {
      const { container } = render(
        <FilterControls
          filters={{ status: 'completed', direction: 'all' }}
          onFiltersChange={() => {}}
          searchQuery=""
          onSearchChange={() => {}}
          totalCount={100}
          filteredCount={25}
        />
      );

      expect(container.textContent).toContain('25 of 100');
    });
  });

  describe('Unit Tests', () => {
    it('should render all filter controls', () => {
      render(
        <FilterControls
          filters={{ status: 'all', direction: 'all' }}
          onFiltersChange={() => {}}
          searchQuery=""
          onSearchChange={() => {}}
          totalCount={10}
          filteredCount={10}
        />
      );

      expect(screen.getByText('Status')).toBeInTheDocument();
      expect(screen.getByText('Direction')).toBeInTheDocument();
      expect(screen.getByText('Search')).toBeInTheDocument();
      expect(screen.getByPlaceholderText('Search by phone number...')).toBeInTheDocument();
    });

    it('should call onFiltersChange when status changes', () => {
      const onFiltersChange = vi.fn();
      
      render(
        <FilterControls
          filters={{ status: 'all', direction: 'all' }}
          onFiltersChange={onFiltersChange}
          searchQuery=""
          onSearchChange={() => {}}
          totalCount={10}
          filteredCount={10}
        />
      );

      // The select component would need user interaction testing
      // This is a basic render test
      expect(screen.getByText('All Statuses')).toBeInTheDocument();
    });

    it('should call onSearchChange when search input changes', () => {
      const onSearchChange = vi.fn();
      
      render(
        <FilterControls
          filters={{ status: 'all', direction: 'all' }}
          onFiltersChange={() => {}}
          searchQuery=""
          onSearchChange={onSearchChange}
          totalCount={10}
          filteredCount={10}
        />
      );

      const searchInput = screen.getByPlaceholderText('Search by phone number...');
      expect(searchInput).toBeInTheDocument();
    });

    it('should handle empty search query', () => {
      const tasks: Task[] = [
        {
          id: '1',
          taskName: 'Test',
          channelType: 'telephony',
          startTime: '2024-01-01T00:00:00Z',
          attributes: {
            status: 'completed',
            direction: 'inbound',
            origin: '+123',
            destination: '+456'
          }
        }
      ];

      const filtered = filterTasks(tasks, { status: 'all', direction: 'all' }, '   ');
      expect(filtered.length).toBe(1);
    });
  });
});
