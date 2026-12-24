/**
 * RecordingPlayer Component
 * 
 * Audio player for WXCC call recordings with loading/error states.
 */

import React, { useState, useRef, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  Play, 
  Pause, 
  Volume2, 
  VolumeX,
  RefreshCw,
  AlertCircle,
  Loader2,
  Download
} from 'lucide-react';
import type { Recording } from '@/services/wxccSimulatorService';

// ============================================================================
// Types
// ============================================================================

export interface RecordingPlayerProps {
  recording: Recording;
  getRecordingUrl: (recordingId: string) => Promise<string>;
}

type PlayerState = 'idle' | 'loading' | 'ready' | 'playing' | 'paused' | 'error';

// ============================================================================
// Helper Functions
// ============================================================================

function formatDuration(seconds: number): string {
  if (!seconds || isNaN(seconds)) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function formatTimestamp(timestamp: number | undefined): string {
  if (!timestamp) return '-';
  try {
    return new Date(timestamp).toLocaleString();
  } catch {
    return '-';
  }
}

// ============================================================================
// Main Component
// ============================================================================

export function RecordingPlayer({ recording, getRecordingUrl }: RecordingPlayerProps) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [state, setState] = useState<PlayerState>('idle');
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);

  const { attributes } = recording;

  // Load audio URL when component mounts or recording changes
  useEffect(() => {
    let cancelled = false;
    
    async function loadUrl() {
      setState('loading');
      setError(null);
      try {
        const url = await getRecordingUrl(recording.id);
        if (!cancelled) {
          setAudioUrl(url);
          setState('ready');
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load recording');
          setState('error');
        }
      }
    }

    loadUrl();
    return () => { cancelled = true; };
  }, [recording.id, getRecordingUrl]);

  // Audio event handlers
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handleTimeUpdate = () => setCurrentTime(audio.currentTime);
    const handleDurationChange = () => setDuration(audio.duration);
    const handlePlay = () => setState('playing');
    const handlePause = () => setState('paused');
    const handleEnded = () => {
      setState('ready');
      setCurrentTime(0);
    };
    const handleError = () => {
      setError('Failed to play recording');
      setState('error');
    };
    const handleCanPlay = () => {
      if (state === 'loading') setState('ready');
    };

    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('durationchange', handleDurationChange);
    audio.addEventListener('play', handlePlay);
    audio.addEventListener('pause', handlePause);
    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('error', handleError);
    audio.addEventListener('canplay', handleCanPlay);

    return () => {
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('durationchange', handleDurationChange);
      audio.removeEventListener('play', handlePlay);
      audio.removeEventListener('pause', handlePause);
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('error', handleError);
      audio.removeEventListener('canplay', handleCanPlay);
    };
  }, [state]);

  const handlePlayPause = () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (state === 'playing') {
      audio.pause();
    } else {
      audio.play().catch(() => {
        setError('Failed to play recording');
        setState('error');
      });
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const audio = audioRef.current;
    if (!audio) return;
    const time = parseFloat(e.target.value);
    audio.currentTime = time;
    setCurrentTime(time);
  };

  const handleMuteToggle = () => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.muted = !isMuted;
    setIsMuted(!isMuted);
  };

  const handleRetry = async () => {
    setState('loading');
    setError(null);
    try {
      const url = await getRecordingUrl(recording.id);
      setAudioUrl(url);
      setState('ready');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load recording');
      setState('error');
    }
  };

  // Calculate duration from attributes if available
  const recordingDuration = attributes.stopTime && attributes.startTime
    ? (attributes.stopTime - attributes.startTime) / 1000
    : duration;

  return (
    <Card className="p-3">
      <div className="space-y-2">
        {/* Recording Info */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="font-mono text-xs">
              {recording.id.slice(0, 8)}...
            </Badge>
            <span className="text-xs text-muted-foreground">
              {attributes.fileName || 'Recording'}
            </span>
          </div>
          <span className="text-xs text-muted-foreground">
            {formatTimestamp(attributes.startTime)}
          </span>
        </div>

        {/* Player Controls */}
        {state === 'error' ? (
          <div className="flex items-center gap-2 text-destructive">
            <AlertCircle className="h-4 w-4" />
            <span className="text-sm">{error}</span>
            <Button variant="ghost" size="sm" onClick={handleRetry}>
              <RefreshCw className="h-4 w-4 mr-1" />
              Retry
            </Button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            {/* Play/Pause Button */}
            <Button
              variant="ghost"
              size="sm"
              onClick={handlePlayPause}
              disabled={state === 'loading' || state === 'idle'}
              className="h-8 w-8 p-0"
            >
              {state === 'loading' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : state === 'playing' ? (
                <Pause className="h-4 w-4" />
              ) : (
                <Play className="h-4 w-4" />
              )}
            </Button>

            {/* Progress Bar */}
            <div className="flex-1 flex items-center gap-2">
              <span className="text-xs text-muted-foreground w-10">
                {formatDuration(currentTime)}
              </span>
              <input
                type="range"
                min={0}
                max={duration || recordingDuration || 100}
                value={currentTime}
                onChange={handleSeek}
                disabled={state !== 'playing' && state !== 'paused' && state !== 'ready'}
                className="flex-1 h-1 bg-muted rounded-full appearance-none cursor-pointer
                  [&::-webkit-slider-thumb]:appearance-none
                  [&::-webkit-slider-thumb]:w-3
                  [&::-webkit-slider-thumb]:h-3
                  [&::-webkit-slider-thumb]:rounded-full
                  [&::-webkit-slider-thumb]:bg-primary"
              />
              <span className="text-xs text-muted-foreground w-10">
                {formatDuration(duration || recordingDuration)}
              </span>
            </div>

            {/* Mute Button */}
            <Button
              variant="ghost"
              size="sm"
              onClick={handleMuteToggle}
              disabled={state === 'loading' || state === 'idle'}
              className="h-8 w-8 p-0"
            >
              {isMuted ? (
                <VolumeX className="h-4 w-4" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
            </Button>

            {/* Download Button */}
            {audioUrl && (
              <Button
                variant="ghost"
                size="sm"
                asChild
                className="h-8 w-8 p-0"
              >
                <a href={audioUrl} download={attributes.fileName || `recording-${recording.id}.wav`}>
                  <Download className="h-4 w-4" />
                </a>
              </Button>
            )}
          </div>
        )}

        {/* Hidden Audio Element */}
        {audioUrl && (
          <audio ref={audioRef} src={audioUrl} preload="metadata" />
        )}

        {/* Participants */}
        {attributes.participants && attributes.participants.length > 0 && (
          <div className="text-xs text-muted-foreground">
            Participants: {attributes.participants.join(', ')}
          </div>
        )}
      </div>
    </Card>
  );
}

export default RecordingPlayer;
