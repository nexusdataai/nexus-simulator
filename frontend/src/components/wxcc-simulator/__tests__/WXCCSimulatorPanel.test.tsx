/**
 * Property tests for WXCCSimulatorPanel
 * Feature: wxcc-simulator-ui
 * Property 11: Error Resilience
 * Validates: Requirements 10.3
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, cleanup } from '@testing-library/react';
import * as fc from 'fast-check';
import { WXCCSimulatorPanel } from '../WXCCSimulatorPanel';
import { wxccSimulatorService } from '../../../services/wxccSimulatorService';
import type { SimulatorStatus, Task, WXCCSimulatorError } from '../../../services/wxccSimulatorService';

// Mock the service
vi.mock('../../../services/wxccSimulatorService', () => ({
  wxccSimulatorService: {
    getStatus: vi.fn(),
    getTasks: vi.fn(),
    getCaptures: vi.fn(),
    seedData: vi.fn(),
    resetData: vi.fn(),
    getRecordingUrl: vi.fn(),
  },
}));

// Mock toast
vi.mock('../../../hooks/use-toast', () => ({
  useToast: () => ({
    toast: vi.fn(),
  }),
}));

// Error type arbitrary
const errorTypeArb = fc.constantFrom<WXCCSimulatorError['type']>('network', 'auth', 'config', 'api', 'unknown');

const errorArb: fc.Arbitrary<WXCCSimulatorError> = fc.record({
  message: fc.string({ minLength: 5, maxLength: 100 }),
  type: errorTypeArb,
  status: fc.option(fc.integer({ min: 400, max: 599 })),
});

// Valid status arbitrary
const statusArb: fc.Arbitrary<SimulatorStatus> = fc.record({
  enabled: fc.boolean(),
  org_id: fc.string({ minLength: 3, maxLength: 20 }),
  bucket: fc.string({ minLength: 3, maxLength: 50 }),
  prefix: fc.string({ minLength: 0, maxLength: 30 }),
  task_count: fc.integer({ min: 0, max: 1000 }),
  recording_count: fc.integer({ min: 0, max: 1000 }),
  last_updated: fc.option(fc.date().map(d => d.toISOString())),
});

describe('WXCCSimulatorPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
    vi.resetAllMocks();
  });

  describe('Property 11: Error Resilience', () => {
    it('should remain functional and display error message for any API error', async () => {
      await fc.assert(
        fc.asyncProperty(errorArb, async (error) => {
          // Setup: getStatus throws error, getTasks succeeds
          vi.mocked(wxccSimulatorService.getStatus).mockRejectedValue(error);
          vi.mocked(wxccSimulatorService.getTasks).mockResolvedValue({ data: [] });

          const { container, unmount } = render(<WXCCSimulatorPanel />);

          // Wait for loading to complete
          await waitFor(() => {
            expect(wxccSimulatorService.getStatus).toHaveBeenCalled();
          });

          // Component should still be rendered (not crashed)
          expect(container).toBeTruthy();

          // Should display error message
          await waitFor(() => {
            expect(container.textContent).toContain(error.message);
          });

          // Header should still be visible
          expect(container.textContent).toContain('WXCC Simulator');

          // Buttons should still be present
          expect(container.textContent).toContain('Refresh');

          unmount();
          return true;
        }),
        { numRuns: 10 } // Reduced runs for async tests
      );
    });

    it('should handle task fetch errors without crashing', async () => {
      await fc.assert(
        fc.asyncProperty(statusArb, errorArb, async (status, error) => {
          // Setup: getStatus succeeds, getTasks throws error
          vi.mocked(wxccSimulatorService.getStatus).mockResolvedValue(status);
          vi.mocked(wxccSimulatorService.getTasks).mockRejectedValue(error);

          const { container, unmount } = render(<WXCCSimulatorPanel />);

          // Wait for loading to complete
          await waitFor(() => {
            expect(wxccSimulatorService.getTasks).toHaveBeenCalled();
          });

          // Component should still be rendered
          expect(container).toBeTruthy();
          expect(container.textContent).toContain('WXCC Simulator');

          unmount();
          return true;
        }),
        { numRuns: 10 }
      );
    });
  });

  describe('Unit Tests', () => {
    it('should render header and controls', async () => {
      vi.mocked(wxccSimulatorService.getStatus).mockResolvedValue({
        enabled: true,
        org_id: 'test-org',
        bucket: 'test-bucket',
        prefix: '',
        task_count: 0,
        recording_count: 0,
      });
      vi.mocked(wxccSimulatorService.getTasks).mockResolvedValue({ data: [] });

      const { container } = render(<WXCCSimulatorPanel />);

      expect(container.textContent).toContain('WXCC Simulator');
      expect(container.textContent).toContain('Refresh');
      expect(container.textContent).toContain('Seed Data');
      expect(container.textContent).toContain('Reset');
    });

    it('should show loading state initially', () => {
      vi.mocked(wxccSimulatorService.getStatus).mockImplementation(
        () => new Promise(() => {}) // Never resolves
      );
      vi.mocked(wxccSimulatorService.getTasks).mockImplementation(
        () => new Promise(() => {})
      );

      const { container } = render(<WXCCSimulatorPanel />);

      // Should have loading indicators (spinner)
      const spinners = container.querySelectorAll('[class*="animate-spin"]');
      expect(spinners.length).toBeGreaterThan(0);
    });

    it('should display connection error banner for network errors', async () => {
      vi.mocked(wxccSimulatorService.getStatus).mockRejectedValue({
        message: 'Network error - cannot connect to server',
        type: 'network',
      });
      vi.mocked(wxccSimulatorService.getTasks).mockRejectedValue({
        message: 'Network error',
        type: 'network',
      });

      const { container } = render(<WXCCSimulatorPanel />);

      await waitFor(() => {
        expect(container.textContent).toContain('Connection Error');
      });

      expect(container.textContent).toContain('Unable to connect');
    });

    it('should display status when loaded successfully', async () => {
      vi.mocked(wxccSimulatorService.getStatus).mockResolvedValue({
        enabled: true,
        org_id: 'my-test-org',
        bucket: 'my-test-bucket',
        prefix: 'sim/',
        task_count: 5,
        recording_count: 3,
      });
      vi.mocked(wxccSimulatorService.getTasks).mockResolvedValue({ data: [] });

      const { container } = render(<WXCCSimulatorPanel />);

      await waitFor(() => {
        expect(container.textContent).toContain('my-test-org');
      });

      expect(container.textContent).toContain('my-test-bucket');
    });

    it('should display tasks when loaded', async () => {
      const tasks: Task[] = [
        {
          id: 'task-abc-123',
          taskName: 'Task 1',
          channelType: 'telephony',
          startTime: '2024-01-01T00:00:00Z',
          createdTime: 1704067200000,
          attributes: {
            status: 'completed',
            direction: 'inbound',
            origin: '+1234567890',
            destination: '+0987654321',
          },
        },
      ];

      vi.mocked(wxccSimulatorService.getStatus).mockResolvedValue({
        enabled: true,
        org_id: 'test-org',
        bucket: 'test-bucket',
        prefix: '',
        task_count: 1,
        recording_count: 0,
      });
      vi.mocked(wxccSimulatorService.getTasks).mockResolvedValue({ data: tasks });

      const { container } = render(<WXCCSimulatorPanel />);

      await waitFor(() => {
        expect(container.textContent).toContain('task-abc');
      });
    });
  });
});
