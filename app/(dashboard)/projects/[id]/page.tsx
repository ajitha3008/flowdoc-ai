'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Separator } from '@/components/ui/separator';
import { VideoRecorder } from '@/components/video-recorder';
import { VideoUploader } from '@/components/video-uploader';
import { FrameExtractor } from '@/components/frame-extractor';
import { DocEditor } from '@/components/doc-editor';
import {
  FileText,
  ArrowLeft,
  Loader2,
  Sparkles,
  Video,
  Upload,
  Settings,
  Save,
} from 'lucide-react';
import { Project, Document, ExtractedFrame } from '@/types';

export default function ProjectPage() {
  const params = useParams();
  const router = useRouter();
  const projectId = params.id as string;

  const [project, setProject] = useState<Project | null>(null);
  const [document, setDocument] = useState<Document | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);

  const [videoBlob, setVideoBlob] = useState<Blob | null>(null);
  const [extractedFrames, setExtractedFrames] = useState<ExtractedFrame[]>([]);
  const [docContent, setDocContent] = useState('');

  const [projectName, setProjectName] = useState('');
  const [projectIntent, setProjectIntent] = useState('');
  const [additionalContext, setAdditionalContext] = useState('');

  const supabase = createClient();

  const fetchProject = useCallback(async () => {
    const { data: projectData, error: projectError } = await supabase
      .from('projects')
      .select('*')
      .eq('id', projectId)
      .single();

    if (projectError || !projectData) {
      router.push('/dashboard');
      return;
    }

    setProject(projectData);
    setProjectName(projectData.name);
    setProjectIntent(projectData.intent || '');

    // Fetch latest document
    const { data: docData } = await supabase
      .from('documents')
      .select('*')
      .eq('project_id', projectId)
      .order('version', { ascending: false })
      .limit(1)
      .single();

    if (docData) {
      setDocument(docData);
      setDocContent(docData.content);
    }

    setLoading(false);
  }, [supabase, projectId, router]);

  useEffect(() => {
    fetchProject();
  }, [fetchProject]);

  const handleVideoSelect = useCallback((blob: Blob) => {
    setVideoBlob(blob);
    setExtractedFrames([]);
  }, []);

  const handleFramesExtracted = useCallback((frames: ExtractedFrame[]) => {
    setExtractedFrames(frames);
  }, []);

  const handleGenerateDocumentation = async () => {
    if (extractedFrames.length === 0) {
      alert('Please extract frames from the video first');
      return;
    }

    if (!projectIntent.trim()) {
      alert('Please provide a documentation intent');
      return;
    }

    setGenerating(true);

    try {
      const response = await fetch('/api/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          frames: extractedFrames,
          intent: projectIntent,
          context: additionalContext,
          projectId,
        }),
      });

      const data = await response.json();

      if (data.success) {
        setDocContent(data.content);
        // Refresh document from database
        const { data: docData } = await supabase
          .from('documents')
          .select('*')
          .eq('project_id', projectId)
          .order('version', { ascending: false })
          .limit(1)
          .single();

        if (docData) {
          setDocument(docData);
        }
      } else {
        alert(data.error || 'Failed to generate documentation');
      }
    } catch (error) {
      console.error('Generation error:', error);
      alert('Failed to generate documentation');
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveProject = async () => {
    setSaving(true);

    const { error } = await supabase
      .from('projects')
      .update({
        name: projectName,
        intent: projectIntent,
        updated_at: new Date().toISOString(),
      })
      .eq('id', projectId);

    if (error) {
      alert('Failed to save project');
    }

    setSaving(false);
  };

  const handleSaveDocument = async (content: string) => {
    setSaving(true);

    if (document) {
      // Update existing document
      const { error } = await supabase
        .from('documents')
        .update({ content })
        .eq('id', document.id);

      if (error) {
        alert('Failed to save document');
      }
    } else {
      // Create new document
      const { error } = await supabase
        .from('documents')
        .insert({
          project_id: projectId,
          content,
          version: 1,
        });

      if (error) {
        alert('Failed to save document');
      } else {
        // Fetch the created document
        const { data } = await supabase
          .from('documents')
          .select('*')
          .eq('project_id', projectId)
          .order('version', { ascending: false })
          .limit(1)
          .single();

        if (data) {
          setDocument(data);
        }
      }
    }

    setSaving(false);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-gray-400" />
      </div>
    );
  }

  if (!project) {
    return null;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center gap-4">
              <Link href="/dashboard">
                <Button variant="ghost" size="sm">
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Back
                </Button>
              </Link>
              <Separator orientation="vertical" className="h-6" />
              <div className="flex items-center gap-2">
                <FileText className="h-5 w-5 text-blue-600" />
                <span className="font-semibold truncate max-w-[200px]">
                  {project.name}
                </span>
              </div>
            </div>
            <Button onClick={handleSaveProject} disabled={saving}>
              {saving ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Save className="h-4 w-4 mr-2" />
              )}
              Save Project
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid lg:grid-cols-2 gap-8">
          {/* Left Column - Video & Settings */}
          <div className="space-y-6">
            {/* Project Settings */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Settings className="h-5 w-5" />
                  Project Settings
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="projectName">Project Name</Label>
                  <Input
                    id="projectName"
                    value={projectName}
                    onChange={(e) => setProjectName(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="projectIntent">Documentation Intent</Label>
                  <Textarea
                    id="projectIntent"
                    placeholder="What should this documentation explain?"
                    value={projectIntent}
                    onChange={(e) => setProjectIntent(e.target.value)}
                    rows={2}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="additionalContext">Additional Context (Optional)</Label>
                  <Textarea
                    id="additionalContext"
                    placeholder="Any additional context for the AI..."
                    value={additionalContext}
                    onChange={(e) => setAdditionalContext(e.target.value)}
                    rows={2}
                  />
                </div>
              </CardContent>
            </Card>

            {/* Video Input */}
            <Tabs defaultValue="record" className="w-full">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="record" className="flex items-center gap-1">
                  <Video className="h-3 w-3" />
                  Record
                </TabsTrigger>
                <TabsTrigger value="upload" className="flex items-center gap-1">
                  <Upload className="h-3 w-3" />
                  Upload
                </TabsTrigger>
              </TabsList>
              <TabsContent value="record" className="mt-4">
                <VideoRecorder onRecordingComplete={handleVideoSelect} />
              </TabsContent>
              <TabsContent value="upload" className="mt-4">
                <VideoUploader onVideoSelect={handleVideoSelect} />
              </TabsContent>
            </Tabs>

            {/* Frame Extraction */}
            <FrameExtractor
              videoBlob={videoBlob}
              onFramesExtracted={handleFramesExtracted}
            />

            {/* Generate Button */}
            <Button
              size="lg"
              className="w-full"
              onClick={handleGenerateDocumentation}
              disabled={generating || extractedFrames.length === 0}
            >
              {generating ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Generating Documentation...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4 mr-2" />
                  Generate Documentation
                </>
              )}
            </Button>
          </div>

          {/* Right Column - Documentation Editor */}
          <div>
            <DocEditor
              content={docContent}
              onChange={setDocContent}
              onSave={handleSaveDocument}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
