/**
 * SeedDataDialog Component
 * 
 * Dialog for configuring and triggering test data seeding.
 */

import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Loader2, Database, AlertTriangle } from 'lucide-react';

// ============================================================================
// Types
// ============================================================================

export interface SeedConfig {
  numTasks: number;
  daysBack: number;
  includeRecordings: boolean;
  resetFirst: boolean;
}

export interface SeedDataDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (config: SeedConfig) => void;
  isSeeding: boolean;
}

// ============================================================================
// Constants
// ============================================================================

const DEFAULT_CONFIG: SeedConfig = {
  numTasks: 10,
  daysBack: 7,
  includeRecordings: true,
  resetFirst: false,
};

const MIN_TASKS = 1;
const MAX_TASKS = 100;
const MIN_DAYS = 0;
const MAX_DAYS = 30;

// ============================================================================
// Main Component
// ============================================================================

export function SeedDataDialog({
  isOpen,
  onClose,
  onConfirm,
  isSeeding,
}: SeedDataDialogProps) {
  const [config, setConfig] = useState<SeedConfig>(DEFAULT_CONFIG);
  const [errors, setErrors] = useState<Partial<Record<keyof SeedConfig, string>>>({});

  const validateConfig = (): boolean => {
    const newErrors: Partial<Record<keyof SeedConfig, string>> = {};

    if (config.numTasks < MIN_TASKS || config.numTasks > MAX_TASKS) {
      newErrors.numTasks = `Must be between ${MIN_TASKS} and ${MAX_TASKS}`;
    }

    if (config.daysBack < MIN_DAYS || config.daysBack > MAX_DAYS) {
      newErrors.daysBack = `Must be between ${MIN_DAYS} and ${MAX_DAYS}`;
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleConfirm = () => {
    if (validateConfig()) {
      onConfirm(config);
    }
  };

  const handleClose = () => {
    if (!isSeeding) {
      setConfig(DEFAULT_CONFIG);
      setErrors({});
      onClose();
    }
  };

  const handleNumTasksChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(e.target.value, 10);
    setConfig(prev => ({ ...prev, numTasks: isNaN(value) ? 0 : value }));
    setErrors(prev => ({ ...prev, numTasks: undefined }));
  };

  const handleDaysBackChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(e.target.value, 10);
    setConfig(prev => ({ ...prev, daysBack: isNaN(value) ? 0 : value }));
    setErrors(prev => ({ ...prev, daysBack: undefined }));
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Database className="h-5 w-5" />
            Seed Test Data
          </DialogTitle>
          <DialogDescription>
            Generate sample tasks and recordings for testing the WXCC simulator.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Number of Tasks */}
          <div className="space-y-2">
            <Label htmlFor="numTasks">Number of Tasks</Label>
            <Input
              id="numTasks"
              type="number"
              min={MIN_TASKS}
              max={MAX_TASKS}
              value={config.numTasks}
              onChange={handleNumTasksChange}
              disabled={isSeeding}
              className={errors.numTasks ? 'border-destructive' : ''}
            />
            {errors.numTasks && (
              <p className="text-xs text-destructive">{errors.numTasks}</p>
            )}
            <p className="text-xs text-muted-foreground">
              {MIN_TASKS}-{MAX_TASKS} tasks will be created
            </p>
          </div>

          {/* Days Back */}
          <div className="space-y-2">
            <Label htmlFor="daysBack">Days Back</Label>
            <Input
              id="daysBack"
              type="number"
              min={MIN_DAYS}
              max={MAX_DAYS}
              value={config.daysBack}
              onChange={handleDaysBackChange}
              disabled={isSeeding}
              className={errors.daysBack ? 'border-destructive' : ''}
            />
            {errors.daysBack && (
              <p className="text-xs text-destructive">{errors.daysBack}</p>
            )}
            <p className="text-xs text-muted-foreground">
              Tasks will be distributed over the past {config.daysBack} days
            </p>
          </div>

          {/* Include Recordings */}
          <div className="flex items-center space-x-2">
            <Checkbox
              id="includeRecordings"
              checked={config.includeRecordings}
              onCheckedChange={(checked) =>
                setConfig(prev => ({ ...prev, includeRecordings: checked === true }))
              }
              disabled={isSeeding}
            />
            <Label htmlFor="includeRecordings" className="cursor-pointer">
              Include sample recordings
            </Label>
          </div>

          {/* Reset First */}
          <div className="flex items-start space-x-2">
            <Checkbox
              id="resetFirst"
              checked={config.resetFirst}
              onCheckedChange={(checked) =>
                setConfig(prev => ({ ...prev, resetFirst: checked === true }))
              }
              disabled={isSeeding}
            />
            <div>
              <Label htmlFor="resetFirst" className="cursor-pointer">
                Reset existing data first
              </Label>
              {config.resetFirst && (
                <p className="text-xs text-amber-600 flex items-center gap-1 mt-1">
                  <AlertTriangle className="h-3 w-3" />
                  All existing tasks and recordings will be deleted
                </p>
              )}
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={handleClose} disabled={isSeeding}>
            Cancel
          </Button>
          <Button onClick={handleConfirm} disabled={isSeeding}>
            {isSeeding ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Seeding...
              </>
            ) : (
              <>
                <Database className="h-4 w-4 mr-2" />
                Seed Data
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default SeedDataDialog;
