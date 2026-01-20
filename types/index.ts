export interface Project {
  id: string;
  user_id: string;
  name: string;
  intent: string;
  video_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface Document {
  id: string;
  project_id: string;
  content: string;
  version: number;
  created_at: string;
}

export interface ExtractedFrame {
  timestamp: number;
  imageData: string; // base64 encoded
}

export interface GenerateRequest {
  frames: ExtractedFrame[];
  intent: string;
  context?: string;
  projectId: string;
}

export interface GenerateResponse {
  content: string;
  success: boolean;
  error?: string;
}

export interface User {
  id: string;
  email: string;
  created_at: string;
}
