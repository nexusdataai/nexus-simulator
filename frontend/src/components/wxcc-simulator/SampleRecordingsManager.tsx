/**
 * SampleRecordingsManager Component
 * 
 * Manages sample recordings for the WXCC Simulator.
 * Allows uploading, listing, and deleting sample audio files.
 */

import { useState, useCallback, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { 
  Upload, 
  Trash2, 
  Music, 
  RefreshCw, 
  AlertCircle,
  Loader2,
  FileAudio,
  HardDrive,
  ChevronDown,
  ChevronRight
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { 
  wxccSimulatorService, 
  SampleRecording 
} from '@/services/wxccSimulatorService';

// ============================================================================
// Helper Functions
// ============================================================================

function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function formatDate(dateStr: string | null): string {
  if (!dateStr) return 'Unknown';
  try {
    return new Date(dateStr).toLocaleString();
  } catch {
    return 'Unknown';
  }
}

// ============================================================================
// Component
// ============================================================================

export interface SampleRecordingsManagerProps {
  isSimulatorEnabled: boolean;
  onRecordingsChange?: () => void;
}

export function SampleRecordingsManager({ 
  isSimulatorEnabled,
  onRecordingsChange 
}: SampleRecordingsManagerProps) {
  const { toast } = useToast();
  
  const [recordings, setRecordings] = useState<SampleRecording[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [deletingFile, setDeletingFile] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [bucketInfo, setBucketInfo] = useState<{ bucket?: string; prefix?: string }>({});

  // Load recordings on mount
  const loadRecordings = useCallback(async () => {
    if (!isSimulatorEnabled) return;
    
    setIsLoading(true);
    setError(null);
    
    try {
      const response = await wxccSimulatorService.listSampleRecordings();
      if (response.success) {
        setRecordings(response.recordings);
        setBucketInfo({ bucket: response.bucket, prefix: response.prefix });
      } else {
        setError(response.message);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load sample recordings');
    } finally {
      setIsLoading(false);
    }
  }, [isSimulatorEnabled]);

  useEffect(() => {
    loadRecordings();
  }, [loadRecordings]);

  // Handle file upload
  const handleFileUpload = useCallback(async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate file type
    const validExtensions = ['.mp3', '.wav', '.m4a', '.ogg', '.flac'];
    const ext = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();
    if (!validExtensions.includes(ext)) {
      toast({
        title: 'Invalid file type',
        description: `Supported formats: ${validExtensions.join(', ')}`,
        variant: 'destructive'
      });
      return;
    }

    // Validate file size (max 50MB)
    const maxSize = 50 * 1024 * 1024;
    if (file.size > maxSize) {
      toast({
        title: 'File too large',
        description: 'Maximum file size is 50MB',
        variant: 'destructive'
      });
      return;
    }

    setIsUploading(true);
    
    try {
      const response = await wxccSimulatorService.uploadSampleRecording(file);
      if (response.success) {
        toast({
          title: 'Upload successful',
          description: `Uploaded ${file.name} (${formatFileSize(file.size)})`
        });
        await loadRecordings();
        onRecordingsChange?.();
      } else {
        toast({
          title: 'Upload failed',
          description: response.message,
          variant: 'destructive'
        });
      }
    } catch (err: any) {
      toast({
        title: 'Upload failed',
        description: err.message || 'Failed to upload file',
        variant: 'destructive'
      });
    } finally {
      setIsUploading(false);
      // Reset the input
      event.target.value = '';
    }
  }, [loadRecordings, onRecordingsChange, toast]);

  // Handle file deletion
  const handleDelete = useCallback(async (filename: string) => {
    setDeletingFile(filename);
    
    try {
      const response = await wxccSimulatorService.deleteSampleRecording(filename);
      if (response.success) {
        toast({
          title: 'Deleted',
          description: `Removed ${filename}`
        });
        await loadRecordings();
        onRecordingsChange?.();
      } else {
        toast({
          title: 'Delete failed',
          description: response.message,
          variant: 'destructive'
        });
      }
    } catch (err: any) {
      toast({
        title: 'Delete failed',
        description: err.message || 'Failed to delete file',
        variant: 'destructive'
      });
    } finally {
      setDeletingFile(null);
    }
  }, [loadRecordings, onRecordingsChange, toast]);

  // Calculate total size
  const totalSize = recordings.reduce((sum, r) => sum + r.size, 0);

  const [isExpanded, setIsExpanded] = useState(false);

  if (!isSimulatorEnabled) {
    return null;
  }

  return (
    <Collapsible open={isExpanded} onOpenChange={setIsExpanded}>
      <div className="bg-muted/30 rounded-lg border">
        {/* Header - always visible */}
        <div className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between">
          <CollapsibleTrigger asChild>
            <button type="button" className="flex min-w-0 items-center gap-2 text-left hover:text-primary transition-colors">
              {isExpanded ? (
                <ChevronDown className="h-4 w-4" />
              ) : (
                <ChevronRight className="h-4 w-4" />
              )}
              <Music className="h-4 w-4" />
              <span className="font-medium text-sm">Sample Recordings</span>
              <span className="text-xs text-muted-foreground">
                ({recordings.length} files, {formatFileSize(totalSize)})
              </span>
            </button>
          </CollapsibleTrigger>
          
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={(e) => { e.stopPropagation(); loadRecordings(); }}
              disabled={isLoading}
              className="h-7 px-2"
            >
              {isLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
            </Button>
            <label onClick={(e) => e.stopPropagation()}>
              <input
                type="file"
                accept=".mp3,.wav,.m4a,.ogg,.flac"
                onChange={handleFileUpload}
                className="hidden"
                disabled={isUploading}
              />
              <Button
                variant="default"
                size="sm"
                disabled={isUploading}
                asChild
                className="h-7"
              >
                <span className="cursor-pointer">
                  {isUploading ? (
                    <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                  ) : (
                    <Upload className="h-3.5 w-3.5 mr-1.5" />
                  )}
                  Upload
                </span>
              </Button>
            </label>
          </div>
        </div>

        {/* Collapsible content */}
        <CollapsibleContent>
          <div className="px-3 pb-3 pt-0">
            {error && (
              <div className="flex items-center gap-2 text-destructive mb-3 p-2 bg-destructive/10 rounded text-xs">
                <AlertCircle className="h-3.5 w-3.5" />
                <span>{error}</span>
              </div>
            )}

            {/* Recordings List */}
            {isLoading ? (
              <div className="flex items-center justify-center py-4">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            ) : recordings.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-4 text-center border border-dashed rounded">
                <Music className="h-6 w-6 text-muted-foreground mb-2" />
                <p className="text-xs text-muted-foreground">No sample recordings</p>
                <p className="text-xs text-muted-foreground">Upload MP3/WAV files for simulated calls</p>
              </div>
            ) : (
              <div className="space-y-1.5 max-h-[200px] overflow-y-auto">
                {recordings.map((recording) => (
                  <div
                    key={recording.filename}
                    className="flex items-center justify-between p-2 bg-background/50 rounded hover:bg-background transition-colors"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <FileAudio className="h-4 w-4 text-blue-500 flex-shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-medium truncate" title={recording.filename}>
                          {recording.filename}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {formatFileSize(recording.size)}
                        </p>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-6 w-6 p-0 text-destructive hover:text-destructive hover:bg-destructive/10 flex-shrink-0"
                      onClick={() => handleDelete(recording.filename)}
                      disabled={deletingFile === recording.filename}
                    >
                      {deletingFile === recording.filename ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Trash2 className="h-3 w-3" />
                      )}
                    </Button>
                  </div>
                ))}
              </div>
            )}

            {/* Help text */}
            <p className="text-xs text-muted-foreground mt-2">
              Recordings are randomly assigned to calls when seeding data.
            </p>
          </div>
        </CollapsibleContent>
      </div>
    </Collapsible>
  );
}

export default SampleRecordingsManager;
