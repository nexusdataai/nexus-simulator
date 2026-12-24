/**
 * ResetConfirmDialog Component
 * 
 * Confirmation dialog for resetting all simulator data.
 */

import React from 'react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Loader2, Trash2, AlertTriangle } from 'lucide-react';

// ============================================================================
// Types
// ============================================================================

export interface ResetConfirmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  isResetting: boolean;
  taskCount?: number;
  recordingCount?: number;
}

// ============================================================================
// Main Component
// ============================================================================

export function ResetConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  isResetting,
  taskCount = 0,
  recordingCount = 0,
}: ResetConfirmDialogProps) {
  const handleClose = () => {
    if (!isResetting) {
      onClose();
    }
  };

  return (
    <AlertDialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2 text-destructive">
            <AlertTriangle className="h-5 w-5" />
            Reset All Simulator Data
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-3">
              <p>
                This action will permanently delete all simulator data. This cannot be undone.
              </p>
              
              {(taskCount > 0 || recordingCount > 0) && (
                <div className="bg-destructive/10 border border-destructive/20 rounded-md p-3">
                  <p className="text-sm font-medium text-destructive">
                    The following data will be deleted:
                  </p>
                  <ul className="text-sm text-muted-foreground mt-2 space-y-1">
                    {taskCount > 0 && (
                      <li>• {taskCount} task{taskCount !== 1 ? 's' : ''}</li>
                    )}
                    {recordingCount > 0 && (
                      <li>• {recordingCount} recording{recordingCount !== 1 ? 's' : ''}</li>
                    )}
                  </ul>
                </div>
              )}

              <p className="text-sm">
                Are you sure you want to continue?
              </p>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isResetting} onClick={handleClose}>
            Cancel
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={onConfirm}
            disabled={isResetting}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {isResetting ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Resetting...
              </>
            ) : (
              <>
                <Trash2 className="h-4 w-4 mr-2" />
                Reset All Data
              </>
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export default ResetConfirmDialog;
