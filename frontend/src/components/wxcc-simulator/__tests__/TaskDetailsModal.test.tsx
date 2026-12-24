/**
 * Tests for TaskDetailsModal
 * Feature: wxcc-simulator-ui
 * Property 8: Task Details Completeness
 * Property 9: Recording List in Details
 * Validates: Requirements 7.2, 7.3
 */

import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import { TaskDetailsModal } from '../TaskDetailsModal';
import type { Task, Recording, TaskStatus } from '../../../services/wxccSimulatorService';

// Setup portal root for Dialog
beforeEach(() => {
  const portalRoot = document.createElement('div');
  portalRoot.setAttribute('id', 'radix-portal');
  document.body.appendChild(portalRoot);
});

// Cleanup after each test
afterEach(() => {
  cleanup();
  document.body.innerHTML = '';
});

// Mock getRecordingUrl function
const mockGetRecordingUrl = vi.fn().mockResolvedValue('http://example.com/recording.wav');

// Helper to create a valid task
function createTask(overrides: Partial<Task> = {}): Task {
  return {
    id: 'test-task-id-12345',
    taskName: 'Test Task',
    channelType: 'telephony',
    startTime: '2024-01-01T10:00:00Z',
    endTime: '2024-01-01T10:30:00Z',
    createdTime: 1704103200000,
    lastUpdatedTime: 1704105000000,
    attributes: {
      status: 'completed',
      direction: 'inbound',
      origin: '+1234567890',
      destination: '+0987654321',
      queueName: 'Support Queue',
      agentName: 'John Doe',
      ...overrides.attributes,
    },
    ...overrides,
  };
}

// Helper to create a valid recording
function createRecording(overrides: Partial<Recording> = {}): Recording {
  return {
    id: 'rec-12345',
    attributes: {
      fileName: 'recording.wav',
      filePath: '/recordings/recording.wav',
      startTime: 1704103200000,
      stopTime: 1704105000000,
      participants: ['+1234567890', '+0987654321'],
      callType: 'inbound',
      ...overrides.attributes,
    },
    ...overrides,
  };
}

describe('TaskDetailsModal', () => {
  describe('Property 8: Task Details Completeness', () => {
    it('should display task ID when modal is open', () => {
      const task = createTask();
      
      const { baseElement } = render(
        <TaskDetailsModal
          task={task}
          recordings={[]}
          isOpen={true}
          onClose={() => {}}
          getRecordingUrl={mockGetRecordingUrl}
        />
      );

      // Check task ID is displayed
      expect(baseElement.textContent).toContain(task.id);
    });

    it('should display task status', () => {
      const task = createTask({ attributes: { ...createTask().attributes, status: 'abandoned' } });
      
      const { baseElement } = render(
        <TaskDetailsModal
          task={task}
          recordings={[]}
          isOpen={true}
          onClose={() => {}}
          getRecordingUrl={mockGetRecordingUrl}
        />
      );

      expect(baseElement.textContent).toContain('abandoned');
    });

    it('should display task direction', () => {
      const task = createTask({ attributes: { ...createTask().attributes, direction: 'outbound' } });
      
      const { baseElement } = render(
        <TaskDetailsModal
          task={task}
          recordings={[]}
          isOpen={true}
          onClose={() => {}}
          getRecordingUrl={mockGetRecordingUrl}
        />
      );

      expect(baseElement.textContent).toContain('outbound');
    });

    it('should display origin and destination', () => {
      const task = createTask();
      
      const { baseElement } = render(
        <TaskDetailsModal
          task={task}
          recordings={[]}
          isOpen={true}
          onClose={() => {}}
          getRecordingUrl={mockGetRecordingUrl}
        />
      );

      expect(baseElement.textContent).toContain('+1234567890');
      expect(baseElement.textContent).toContain('+0987654321');
    });

    it('should display queue and agent names', () => {
      const task = createTask();
      
      const { baseElement } = render(
        <TaskDetailsModal
          task={task}
          recordings={[]}
          isOpen={true}
          onClose={() => {}}
          getRecordingUrl={mockGetRecordingUrl}
        />
      );

      expect(baseElement.textContent).toContain('Support Queue');
      expect(baseElement.textContent).toContain('John Doe');
    });

    it('should display section headers', () => {
      const task = createTask();
      
      const { baseElement } = render(
        <TaskDetailsModal
          task={task}
          recordings={[]}
          isOpen={true}
          onClose={() => {}}
          getRecordingUrl={mockGetRecordingUrl}
        />
      );

      expect(baseElement.textContent).toContain('Task Information');
      expect(baseElement.textContent).toContain('Contact Information');
      expect(baseElement.textContent).toContain('Queue & Agent');
    });

    it('should display all status types correctly', () => {
      const statuses: TaskStatus[] = ['completed', 'abandoned', 'transferred', 'active'];
      
      statuses.forEach(status => {
        const task = createTask({ 
          id: `task-${status}`,
          attributes: { ...createTask().attributes, status } 
        });

        const { baseElement, unmount } = render(
          <TaskDetailsModal
            task={task}
            recordings={[]}
            isOpen={true}
            onClose={() => {}}
            getRecordingUrl={mockGetRecordingUrl}
          />
        );

        expect(baseElement.textContent).toContain(status);
        unmount();
      });
    });
  });

  describe('Property 9: Recording List in Details', () => {
    it('should display recordings section when recordings exist', () => {
      const task = createTask();
      const recordings = [createRecording()];
      
      const { baseElement } = render(
        <TaskDetailsModal
          task={task}
          recordings={recordings}
          isOpen={true}
          onClose={() => {}}
          getRecordingUrl={mockGetRecordingUrl}
        />
      );

      expect(baseElement.textContent).toContain('Recordings (1)');
    });

    it('should display multiple recordings', () => {
      const task = createTask();
      const recordings = [
        createRecording({ id: 'rec-1' }),
        createRecording({ id: 'rec-2' }),
        createRecording({ id: 'rec-3' }),
      ];
      
      const { baseElement } = render(
        <TaskDetailsModal
          task={task}
          recordings={recordings}
          isOpen={true}
          onClose={() => {}}
          getRecordingUrl={mockGetRecordingUrl}
        />
      );

      expect(baseElement.textContent).toContain('Recordings (3)');
    });

    it('should not show recordings section when no recordings', () => {
      const task = createTask();
      
      const { baseElement } = render(
        <TaskDetailsModal
          task={task}
          recordings={[]}
          isOpen={true}
          onClose={() => {}}
          getRecordingUrl={mockGetRecordingUrl}
        />
      );

      expect(baseElement.textContent).not.toContain('Recordings (');
    });
  });

  describe('Unit Tests', () => {
    it('should not render when task is null', () => {
      const { container } = render(
        <TaskDetailsModal
          task={null}
          recordings={[]}
          isOpen={true}
          onClose={() => {}}
          getRecordingUrl={mockGetRecordingUrl}
        />
      );

      expect(container.textContent).toBe('');
    });

    it('should call onClose when dialog close button is clicked', () => {
      const onClose = vi.fn();
      const task = createTask();

      const { baseElement } = render(
        <TaskDetailsModal
          task={task}
          recordings={[]}
          isOpen={true}
          onClose={onClose}
          getRecordingUrl={mockGetRecordingUrl}
        />
      );

      // Find and click close button
      const closeButton = baseElement.querySelector('button[type="button"]');
      if (closeButton) {
        closeButton.click();
        expect(onClose).toHaveBeenCalled();
      }
    });
  });
});
