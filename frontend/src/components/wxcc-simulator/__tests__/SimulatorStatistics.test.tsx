/**
 * Property tests for SimulatorStatistics
 * Feature: wxcc-simulator-ui, Property 10: Statistics Accuracy
 * Validates: Requirements 9.1
 */

import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import * as fc from 'fast-check';
import { SimulatorStatistics, calculateStatistics } from '../SimulatorStatistics';
import type { Task, TaskStatus, TaskDirection } from '../../../services/wxccSimulatorService';

// Arbitraries for generating test data
const taskStatusArb = fc.constantFrom<TaskStatus>('completed', 'abandoned', 'transferred', 'active');
const taskDirectionArb = fc.constantFrom<TaskDirection>('inbound', 'outbound');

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
    origin: fc.string({ minLength: 1, maxLength: 20 }),
    destination: fc.string({ minLength: 1, maxLength: 20 }),
    queueId: fc.option(fc.string()),
    queueName: fc.option(fc.string()),
    agentId: fc.option(fc.string()),
    agentName: fc.option(fc.string())
  })
});

const taskListArb = fc.array(taskArb, { minLength: 0, maxLength: 50 });

describe('SimulatorStatistics', () => {
  describe('Property 10: Statistics Accuracy', () => {
    it('should calculate correct total count for any task list', () => {
      fc.assert(
        fc.property(taskListArb, (tasks) => {
          const stats = calculateStatistics(tasks);
          expect(stats.total).toBe(tasks.length);
          return true;
        }),
        { numRuns: 100 }
      );
    });

    it('should calculate correct status breakdown for any task list', () => {
      fc.assert(
        fc.property(taskListArb, (tasks) => {
          const stats = calculateStatistics(tasks);
          
          // Count manually
          const expectedCompleted = tasks.filter(t => t.attributes.status === 'completed').length;
          const expectedAbandoned = tasks.filter(t => t.attributes.status === 'abandoned').length;
          const expectedTransferred = tasks.filter(t => t.attributes.status === 'transferred').length;
          const expectedActive = tasks.filter(t => t.attributes.status === 'active').length;

          expect(stats.byStatus.completed).toBe(expectedCompleted);
          expect(stats.byStatus.abandoned).toBe(expectedAbandoned);
          expect(stats.byStatus.transferred).toBe(expectedTransferred);
          expect(stats.byStatus.active).toBe(expectedActive);

          // Sum of status counts should equal total
          const statusSum = stats.byStatus.completed + stats.byStatus.abandoned + 
                           stats.byStatus.transferred + stats.byStatus.active;
          expect(statusSum).toBe(stats.total);

          return true;
        }),
        { numRuns: 100 }
      );
    });

    it('should calculate correct direction breakdown for any task list', () => {
      fc.assert(
        fc.property(taskListArb, (tasks) => {
          const stats = calculateStatistics(tasks);
          
          // Count manually
          const expectedInbound = tasks.filter(t => t.attributes.direction === 'inbound').length;
          const expectedOutbound = tasks.filter(t => t.attributes.direction === 'outbound').length;

          expect(stats.byDirection.inbound).toBe(expectedInbound);
          expect(stats.byDirection.outbound).toBe(expectedOutbound);

          // Sum of direction counts should equal total
          const directionSum = stats.byDirection.inbound + stats.byDirection.outbound;
          expect(directionSum).toBe(stats.total);

          return true;
        }),
        { numRuns: 100 }
      );
    });

    it('should display accurate statistics in the UI for any task list', () => {
      fc.assert(
        fc.property(taskListArb, (tasks) => {
          const { container } = render(<SimulatorStatistics tasks={tasks} />);
          const stats = calculateStatistics(tasks);

          // Check that total is displayed
          expect(container.textContent).toContain(String(stats.total));
          
          // Check that completed count is displayed
          expect(container.textContent).toContain(String(stats.byStatus.completed));
          
          // Check that abandoned count is displayed
          expect(container.textContent).toContain(String(stats.byStatus.abandoned));
          
          // Check that transferred count is displayed
          expect(container.textContent).toContain(String(stats.byStatus.transferred));
          
          // Check that inbound count is displayed
          expect(container.textContent).toContain(String(stats.byDirection.inbound));
          
          // Check that outbound count is displayed
          expect(container.textContent).toContain(String(stats.byDirection.outbound));

          return true;
        }),
        { numRuns: 100 }
      );
    });
  });

  describe('Unit Tests', () => {
    it('should handle empty task list', () => {
      const stats = calculateStatistics([]);
      
      expect(stats.total).toBe(0);
      expect(stats.byStatus.completed).toBe(0);
      expect(stats.byStatus.abandoned).toBe(0);
      expect(stats.byStatus.transferred).toBe(0);
      expect(stats.byDirection.inbound).toBe(0);
      expect(stats.byDirection.outbound).toBe(0);
    });

    it('should render all stat cards', () => {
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

      render(<SimulatorStatistics tasks={tasks} />);

      expect(screen.getByText('Total Tasks')).toBeInTheDocument();
      expect(screen.getByText('Completed')).toBeInTheDocument();
      expect(screen.getByText('Abandoned')).toBeInTheDocument();
      expect(screen.getByText('Transferred')).toBeInTheDocument();
      expect(screen.getByText('Inbound')).toBeInTheDocument();
      expect(screen.getByText('Outbound')).toBeInTheDocument();
    });
  });
});
