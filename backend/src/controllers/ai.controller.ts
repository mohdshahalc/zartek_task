import { Request, Response, NextFunction } from 'express';
import { db } from '../db';
import { issues } from '../db/schema';
import { ne, or, eq, and } from 'drizzle-orm';
import { analyzeIssue, checkDuplicate } from '../services/gemini.service';
import { z } from 'zod';

export const analyzeIssueSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  description: z.string().min(1, 'Description is required'),
  checkDuplicates: z.boolean().optional().default(true),
  excludeIssueId: z.string().uuid().optional(), // optionally exclude current issue when updating
});

export const analyzeIssueHandler = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { title, description, checkDuplicates, excludeIssueId } = req.body;

    // Run issue details analysis in parallel
    const analysisPromise = analyzeIssue(title, description);

    let duplicatePromise = Promise.resolve({
      isDuplicate: false,
      duplicateIssueId: null as string | null,
      explanation: 'Duplicate detection was not requested.',
    });

    if (checkDuplicates) {
      // Retrieve active issues (OPEN or IN_PROGRESS)
      const queryConditions = or(
        eq(issues.status, 'OPEN'),
        eq(issues.status, 'IN_PROGRESS')
      );

      const finalCondition = excludeIssueId 
        ? and(queryConditions, ne(issues.id, excludeIssueId))
        : queryConditions;

      const activeIssues = await db.query.issues.findMany({
        where: finalCondition,
        columns: {
          id: true,
          title: true,
          description: true,
        },
      });

      duplicatePromise = checkDuplicate(title, description, activeIssues);
    }

    // Await both actions
    const [analysisResult, duplicateResult] = await Promise.all([
      analysisPromise,
      duplicatePromise,
    ]);

    return res.status(200).json({
      ...analysisResult,
      duplicate: duplicateResult,
    });
  } catch (error) {
    next(error);
  }
};
