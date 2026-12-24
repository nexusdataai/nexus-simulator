/**
 * Property tests for SimulatorStatusCard
 * Feature: wxcc-simulator-ui, Property 1: Status Display Completeness
 * Validates: Requirements 2.1
 */

import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import * as fc from 'fast-check';
import { SimulatorStatusCard } from '../SimulatorStatusCard';
import type { SimulatorStatus } from '../../../services/wxccSimulatorService';

// Arbitrary for generating valid SimulatorStatus objects
const simulatorStatusArb = fc.record({
  enabled: fc.boolean(),
  org_id: fc.string({ minLength: 1, maxLength: 50 }),
  bucket: fc.string({ minLength: 1, maxLength: 63 }),
  prefix: fc.string({ minLength: 1, maxLength: 50 }),
  task_count: fc.integer({ min: 0, max: 10000 }),
  recording_count: fc.integer({ min: 0, max: 10000 }),
  last_updated: fc.option(fc.date().map(d => d.toISOString()))
});

describe('SimulatorStatusCard', () => {
  describe('Property 1: Status Display Completeness', () => {
    it('should display all required fields for any valid SimulatorStatus', () => {
      fc.assert(
        fc.property(simulatorStatusArb, (status) => {
          // Only test enabled status (disabled has different UI)
          if (!status.enabled) return true;

          const { container } = render(
            <SimulatorStatusCard
              status={status as SimulatorStatus}
              isLoading={false}
              error={null}
              onRefresh={() => {}}
            />
          );

          // Check that org_id is displayed
          expect(container.textContent).toContain(status.org_id);
          
          // Check that bucket is displayed
          expect(container.textContent).toContain(status.bucket);
          
          // Check that task_count is displayed
          expect(container.textContent).toContain(String(status.task_count));
          
          // Check that recording_count is displayed
          expect(container.textContent).toContain(String(status.recording_count));
          
          // Check that enabled badge is shown
          expect(container.textContent).toContain('Enabled');

          return true;
        }),
        { numRuns: 100 }
      );
    });
  });

  describe('Unit Tests', () => {
    it('should render loading skeleton when loading and no status', () => {
      render(
        <SimulatorStatusCard
          status={null}
          isLoading={true}
          error={null}
          onRefresh={() => {}}
        />
      );

      expect(screen.getByText('Simulator Status')).toBeInTheDocument();
    });

    it('should render error state when error and no status', () => {
      render(
        <SimulatorStatusCard
          status={null}
          isLoading={false}
          error="Connection failed"
          onRefresh={() => {}}
        />
      );

      expect(screen.getByText('Unable to Load Status')).toBeInTheDocument();
      expect(screen.getByText('Connection failed')).toBeInTheDocument();
      expect(screen.getByText('Retry')).toBeInTheDocument();
    });

    it('should render not configured state when disabled', () => {
      const disabledStatus: SimulatorStatus = {
        enabled: false,
        org_id: 'test-org',
        bucket: '',
        prefix: 'wxcc-simulator',
        task_count: 0,
        recording_count: 0
      };

      render(
        <SimulatorStatusCard
          status={disabledStatus}
          isLoading={false}
          error={null}
          onRefresh={() => {}}
        />
      );

      expect(screen.getByText('Simulator Not Configured')).toBeInTheDocument();
      expect(screen.getByText('Disabled')).toBeInTheDocument();
    });

    it('should call onRefresh when refresh button is clicked', () => {
      const onRefresh = vi.fn();
      const status: SimulatorStatus = {
        enabled: true,
        org_id: 'test-org',
        bucket: 'test-bucket',
        prefix: 'wxcc-simulator',
        task_count: 10,
        recording_count: 5
      };

      render(
        <SimulatorStatusCard
          status={status}
          isLoading={false}
          error={null}
          onRefresh={onRefresh}
        />
      );

      const refreshButton = screen.getByRole('button');
      refreshButton.click();

      expect(onRefresh).toHaveBeenCalledTimes(1);
    });

    it('should show last updated timestamp when available', () => {
      const status: SimulatorStatus = {
        enabled: true,
        org_id: 'test-org',
        bucket: 'test-bucket',
        prefix: 'wxcc-simulator',
        task_count: 10,
        recording_count: 5,
        last_updated: '2024-01-15T10:30:00Z'
      };

      render(
        <SimulatorStatusCard
          status={status}
          isLoading={false}
          error={null}
          onRefresh={() => {}}
        />
      );

      expect(screen.getByText(/Last updated:/)).toBeInTheDocument();
    });
  });
});
