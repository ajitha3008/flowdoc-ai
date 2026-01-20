import { NextRequest, NextResponse } from 'next/server';
import { generateDocumentation } from '@/lib/claude';
import { createClient } from '@/lib/supabase/server';
import { GenerateRequest } from '@/types';

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();

    // Check authentication
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const body: GenerateRequest = await request.json();
    const { frames, intent, context, projectId } = body;

    if (!frames || frames.length === 0) {
      return NextResponse.json(
        { error: 'No frames provided' },
        { status: 400 }
      );
    }

    if (!intent) {
      return NextResponse.json(
        { error: 'Intent is required' },
        { status: 400 }
      );
    }

    // Generate documentation using Claude
    const content = await generateDocumentation(frames, intent, context);

    // Save document to database
    if (projectId) {
      // Get existing document count for versioning
      const { count } = await supabase
        .from('documents')
        .select('*', { count: 'exact', head: true })
        .eq('project_id', projectId);

      const version = (count || 0) + 1;

      const { error: insertError } = await supabase
        .from('documents')
        .insert({
          project_id: projectId,
          content,
          version,
        });

      if (insertError) {
        console.error('Error saving document:', insertError);
        // Still return the content even if save fails
      }
    }

    return NextResponse.json({
      success: true,
      content,
    });
  } catch (error) {
    console.error('Generate error:', error);
    return NextResponse.json(
      { error: 'Failed to generate documentation' },
      { status: 500 }
    );
  }
}
