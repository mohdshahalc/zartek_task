import { GoogleGenAI } from '@google/genai';
import * as dotenv from 'dotenv';
dotenv.config();

// Safe instantiation of GoogleGenAI client
let aiClient: GoogleGenAI | null = null;
const apiKey = process.env.GEMINI_API_KEY;

if (apiKey && apiKey.trim() !== '') {
  try {
    aiClient = new GoogleGenAI({ apiKey });
    console.log('Gemini AI service successfully initialized.');
  } catch (error) {
    console.error('Failed to initialize Gemini AI Client:', error);
  }
} else {
  console.warn('GEMINI_API_KEY is not defined in .env. Falling back to rule-based analysis.');
}

export interface AnalysisResult {
  summary: string;
  priority: 'LOW' | 'MEDIUM' | 'HIGH';
  suggestedTags: string[];
  solutions: string[];
}

export interface DuplicateCheckResult {
  isDuplicate: boolean;
  duplicateIssueId: string | null;
  explanation: string;
}

// Fallback Rule-Based Analyzer
const ruleBasedAnalyze = (title: string, description: string): AnalysisResult => {
  const content = `${title} ${description}`.toLowerCase();
  
  // Predict priority
  let priority: 'LOW' | 'MEDIUM' | 'HIGH' = 'LOW';
  if (content.includes('fatal') || content.includes('crash') || content.includes('blocker') || content.includes('broken') || content.includes('critical')) {
    priority = 'HIGH';
  } else if (content.includes('error') || content.includes('fail') || content.includes('bug') || content.includes('wrong') || content.includes('slow')) {
    priority = 'MEDIUM';
  }

  // Predict tags
  const suggestedTags: string[] = [];
  if (content.includes('auth') || content.includes('login') || content.includes('password') || content.includes('token')) {
    suggestedTags.push('auth');
  }
  if (content.includes('api') || content.includes('endpoint') || content.includes('server') || content.includes('fetch')) {
    suggestedTags.push('api');
  }
  if (content.includes('database') || content.includes('sql') || content.includes('query') || content.includes('drizzle') || content.includes('postgres')) {
    suggestedTags.push('database');
  }
  if (content.includes('ui') || content.includes('css') || content.includes('page') || content.includes('button') || content.includes('modal') || content.includes('view')) {
    suggestedTags.push('frontend');
  }
  if (content.includes('bug') || content.includes('crash') || content.includes('error')) {
    suggestedTags.push('bug');
  } else {
    suggestedTags.push('feature');
  }

  return {
    summary: description.length > 120 ? `${description.substring(0, 120)}...` : description,
    priority,
    suggestedTags,
    solutions: [
      'Perform a step-by-step reproduction of the error.',
      'Check browser DevTools and backend network console logs.',
      'Verify environment variable setups and database tables integrity.'
    ]
  };
};

// Analyze Issue
export const analyzeIssue = async (title: string, description: string): Promise<AnalysisResult> => {
  if (!aiClient) {
    return ruleBasedAnalyze(title, description);
  }

  try {
    const prompt = `
You are a highly capable AI assistant embedded inside a software development issue/task tracker platform.
Analyze the following issue report:
Title: ${title}
Description: ${description}

Analyze the details to provide:
1. A concise, professional summary of the issue (1 to 2 sentences).
2. A suggested priority level ("LOW", "MEDIUM", or "HIGH").
3. A list of 2 to 4 suggested tags (lowercase, simple categories like "auth", "bug", "frontend", "api", "performance").
4. A list of 2 to 3 troubleshooting steps or possible solutions.

You must respond ONLY with a valid JSON object matching the exact structure below, without markdown formatting or code blocks:
{
  "summary": "Summary of the issue",
  "priority": "LOW",
  "suggestedTags": ["tag1", "tag2"],
  "solutions": ["Solution 1", "Solution 2"]
}
`;

    const response = await aiClient.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
      }
    });

    const text = response.text;
    if (!text) {
      throw new Error('Gemini returned an empty response');
    }

    return JSON.parse(text) as AnalysisResult;
  } catch (error) {
    console.error('Gemini API call failed for issue analysis, using fallback:', error);
    return ruleBasedAnalyze(title, description);
  }
};

// Detect Duplicate Issues
export const checkDuplicate = async (
  title: string,
  description: string,
  activeIssues: Array<{ id: string; title: string; description: string }>
): Promise<DuplicateCheckResult> => {
  if (!aiClient || activeIssues.length === 0) {
    return {
      isDuplicate: false,
      duplicateIssueId: null,
      explanation: aiClient 
        ? 'No active issues to compare against.'
        : 'Gemini AI is not initialized. Duplicate detection skipped.'
    };
  }

  try {
    const prompt = `
You are an AI assistant in a software development issue tracker.
A user is reporting a new issue:
New Issue Title: ${title}
New Issue Description: ${description}

Below is a list of existing active issues currently in the system:
${JSON.stringify(
  activeIssues.map(issue => ({
    id: issue.id,
    title: issue.title,
    description: issue.description.substring(0, 200) + '...'
  }))
)}

Determine if the new issue is a duplicate of any existing issue. A duplicate means it addresses the same bug, feature request, or problem.
You must respond ONLY with a valid JSON object matching this structure:
{
  "isDuplicate": true,
  "duplicateIssueId": "UUID of the duplicate issue, or null if no duplicate",
  "explanation": "Brief explanation of why this was identified as a duplicate or why it is unique."
}
`;

    const response = await aiClient.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
      }
    });

    const text = response.text;
    if (!text) {
      throw new Error('Gemini returned an empty response');
    }

    return JSON.parse(text) as DuplicateCheckResult;
  } catch (error) {
    console.error('Gemini API duplicate detection failed:', error);
    return {
      isDuplicate: false,
      duplicateIssueId: null,
      explanation: 'An error occurred during AI duplicate detection.'
    };
  }
};
