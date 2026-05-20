import { Request, Response, NextFunction } from 'express';
import { db } from '../db';
import { comments, issues, activityLogs } from '../db/schema';
import { eq, asc, desc } from 'drizzle-orm';
import { z } from 'zod';

export const createCommentSchema = z.object({
  content: z.string().min(1, 'Comment text cannot be empty'),
});

export const createComment = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id: issueId } = req.params;
    const { content } = req.body;
    const userId = req.user!.id;

    // Check if issue exists
    const issueRecord = await db.query.issues.findFirst({
      where: eq(issues.id, issueId),
    });

    if (!issueRecord) {
      return res.status(404).json({ error: 'Issue not found' });
    }

    const newComment = await db.transaction(async (tx) => {
      // Create comment
      const [inserted] = await tx.insert(comments).values({
        issueId,
        userId,
        content,
      }).returning();

      // Log activity
      await tx.insert(activityLogs).values({
        issueId,
        userId,
        action: 'COMMENT_ADDED',
        details: { commentId: inserted.id },
      });

      return inserted;
    });

    // Fetch comment with user details
    const commentWithUser = await db.query.comments.findFirst({
      where: eq(comments.id, newComment.id),
      with: {
        user: {
          columns: { id: true, username: true, email: true },
        },
      },
    });

    return res.status(201).json(commentWithUser);
  } catch (error) {
    next(error);
  }
};

export const getCommentsByIssueId = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id: issueId } = req.params;

    // Check if issue exists
    const issueRecord = await db.query.issues.findFirst({
      where: eq(issues.id, issueId),
    });

    if (!issueRecord) {
      return res.status(404).json({ error: 'Issue not found' });
    }

    const commentsList = await db.query.comments.findMany({
      where: eq(comments.issueId, issueId),
      with: {
        user: {
          columns: { id: true, username: true, email: true },
        },
      },
      orderBy: [asc(comments.createdAt)], // Oldest comments first
    });

    return res.status(200).json(commentsList);
  } catch (error) {
    next(error);
  }
};
