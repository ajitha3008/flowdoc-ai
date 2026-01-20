'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Film, Loader2, ImageIcon } from 'lucide-react';
import { ExtractedFrame } from '@/types';

interface FrameExtractorProps {
  videoBlob: Blob | null;
  onFramesExtracted: (frames: ExtractedFrame[]) => void;
}

export function FrameExtractor({ videoBlob, onFramesExtracted }: FrameExtractorProps) {
  const [isExtracting, setIsExtracting] = useState(false);
  const [frames, setFrames] = useState<ExtractedFrame[]>([]);
  const [interval, setInterval] = useState(2); // seconds between frames
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    // Reset when video changes
    setFrames([]);
    setProgress(0);
    setError(null);
  }, [videoBlob]);

  const extractFrames = useCallback(async () => {
    if (!videoBlob || !videoRef.current || !canvasRef.current) {
      setError('No video loaded');
      return;
    }

    setIsExtracting(true);
    setError(null);
    setFrames([]);
    setProgress(0);

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');

    if (!ctx) {
      setError('Failed to get canvas context');
      setIsExtracting(false);
      return;
    }

    const extractedFrames: ExtractedFrame[] = [];

    try {
      // Create object URL for video
      const videoUrl = URL.createObjectURL(videoBlob);
      video.src = videoUrl;

      // Wait for video metadata to load
      await new Promise<void>((resolve, reject) => {
        video.onloadedmetadata = () => resolve();
        video.onerror = () => reject(new Error('Failed to load video'));
      });

      const duration = video.duration;
      const frameCount = Math.floor(duration / interval);

      // Limit max frames to prevent API size issues
      const maxFrames = 15;
      const totalFrames = Math.min(frameCount + 1, maxFrames);
      const frameStep = frameCount >= maxFrames ? Math.ceil((frameCount + 1) / maxFrames) : 1;

      // Resize to max 800px width to reduce payload size
      const maxWidth = 800;
      const scale = video.videoWidth > maxWidth ? maxWidth / video.videoWidth : 1;
      canvas.width = Math.round(video.videoWidth * scale);
      canvas.height = Math.round(video.videoHeight * scale);

      // Extract frames at intervals
      let frameIndex = 0;
      for (let i = 0; i <= frameCount && extractedFrames.length < maxFrames; i += frameStep) {
        const timestamp = i * interval;

        // Seek to timestamp
        video.currentTime = timestamp;

        // Wait for seek to complete
        await new Promise<void>((resolve) => {
          video.onseeked = () => resolve();
        });

        // Draw frame to canvas (scaled)
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

        // Convert to base64 using JPEG for smaller size
        const imageData = canvas.toDataURL('image/jpeg', 0.7);

        extractedFrames.push({
          timestamp,
          imageData,
        });

        frameIndex++;
        setProgress(Math.round((frameIndex / totalFrames) * 100));
      }

      // Clean up
      URL.revokeObjectURL(videoUrl);

      setFrames(extractedFrames);
      onFramesExtracted(extractedFrames);
    } catch (err) {
      console.error('Frame extraction error:', err);
      setError('Failed to extract frames from video');
    } finally {
      setIsExtracting(false);
    }
  }, [videoBlob, interval, onFramesExtracted]);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Film className="h-5 w-5" />
          Frame Extraction
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Hidden video and canvas elements */}
        <video ref={videoRef} className="hidden" playsInline muted />
        <canvas ref={canvasRef} className="hidden" />

        {error && (
          <div className="text-sm text-red-600 bg-red-50 p-3 rounded-md">
            {error}
          </div>
        )}

        {!videoBlob && (
          <div className="text-center p-8 border-2 border-dashed rounded-lg">
            <ImageIcon className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-600">
              Record or upload a video to extract frames
            </p>
          </div>
        )}

        {videoBlob && frames.length === 0 && (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="interval">Frame Interval (seconds)</Label>
              <Input
                id="interval"
                type="number"
                min={1}
                max={10}
                value={interval}
                onChange={(e) => setInterval(Number(e.target.value))}
                disabled={isExtracting}
              />
              <p className="text-sm text-gray-500">
                Extract one frame every {interval} second{interval !== 1 ? 's' : ''}
              </p>
            </div>

            <Button
              onClick={extractFrames}
              disabled={isExtracting}
              className="w-full"
            >
              {isExtracting ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Extracting... {progress}%
                </>
              ) : (
                <>
                  <Film className="h-4 w-4 mr-2" />
                  Extract Frames
                </>
              )}
            </Button>
          </div>
        )}

        {frames.length > 0 && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-sm font-medium">
                {frames.length} frames extracted
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setFrames([]);
                  setProgress(0);
                }}
              >
                Re-extract
              </Button>
            </div>
            <div className="grid grid-cols-3 gap-2 max-h-64 overflow-y-auto">
              {frames.map((frame, index) => (
                <div key={index} className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={frame.imageData}
                    alt={`Frame at ${frame.timestamp}s`}
                    className="w-full h-auto rounded border"
                  />
                  <span className="absolute bottom-1 left-1 text-xs bg-black/70 text-white px-1 rounded">
                    {frame.timestamp.toFixed(1)}s
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
