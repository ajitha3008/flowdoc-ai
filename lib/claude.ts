import Anthropic from '@anthropic-ai/sdk';
import { ExtractedFrame } from '@/types';

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

export async function generateDocumentation(
  frames: ExtractedFrame[],
  intent: string,
  context?: string
): Promise<string> {
  // Limit frames to prevent request size issues
  const maxFrames = 10;
  const framesToUse = frames.slice(0, maxFrames);

  const imageContent: Anthropic.ImageBlockParam[] = framesToUse.map((frame) => {
    // Detect media type from data URL
    const mediaTypeMatch = frame.imageData.match(/^data:(image\/\w+);base64,/);
    const mediaType = (mediaTypeMatch?.[1] || 'image/jpeg') as 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp';

    return {
      type: 'image',
      source: {
        type: 'base64',
        media_type: mediaType,
        data: frame.imageData.replace(/^data:image\/\w+;base64,/, ''),
      },
    };
  });

  const timestampInfo = framesToUse
    .map((frame, index) => `Frame ${index + 1}: ${frame.timestamp.toFixed(1)}s`)
    .join('\n');

  const systemPrompt = `You are a technical documentation expert. Your task is to analyze screen recording frames and generate clear, structured documentation.

Guidelines:
- Write in clear, concise language
- Use proper markdown formatting
- Include step-by-step instructions
- Note any UI elements, buttons, or interactions visible
- Organize content with headers and numbered lists
- Include any relevant warnings or tips`;

  const userPrompt = `Analyze these screen recording frames and generate documentation.

User's Intent: ${intent}

${context ? `Additional Context: ${context}` : ''}

Frame Timestamps:
${timestampInfo}

Please generate comprehensive documentation in markdown format that includes:
1. Overview/Introduction
2. Prerequisites (if applicable)
3. Step-by-step Instructions
4. Tips and Notes
5. Troubleshooting (if applicable)

Make the documentation practical and easy to follow.`;

  const response = await anthropic.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 4096,
    messages: [
      {
        role: 'user',
        content: [
          ...imageContent,
          {
            type: 'text',
            text: userPrompt,
          },
        ],
      },
    ],
    system: systemPrompt,
  });

  const textContent = response.content.find((block) => block.type === 'text');
  if (textContent && textContent.type === 'text') {
    return textContent.text;
  }

  throw new Error('No text content in response');
}

export async function regenerateSection(
  currentDoc: string,
  sectionToRegenerate: string,
  frames: ExtractedFrame[],
  intent: string
): Promise<string> {
  const framesToUse = frames.slice(0, 5);
  const imageContent: Anthropic.ImageBlockParam[] = framesToUse.map((frame) => {
    const mediaTypeMatch = frame.imageData.match(/^data:(image\/\w+);base64,/);
    const mediaType = (mediaTypeMatch?.[1] || 'image/jpeg') as 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp';

    return {
      type: 'image',
      source: {
        type: 'base64',
        media_type: mediaType,
        data: frame.imageData.replace(/^data:image\/\w+;base64,/, ''),
      },
    };
  });

  const response = await anthropic.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 2048,
    messages: [
      {
        role: 'user',
        content: [
          ...imageContent,
          {
            type: 'text',
            text: `Here is the current documentation:

${currentDoc}

Please regenerate only the "${sectionToRegenerate}" section. Keep the same format and style.
The user's intent was: ${intent}

Return only the regenerated section content (without the section header).`,
          },
        ],
      },
    ],
  });

  const textContent = response.content.find((block) => block.type === 'text');
  if (textContent && textContent.type === 'text') {
    return textContent.text;
  }

  throw new Error('No text content in response');
}
