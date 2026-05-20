import { Request, Response, NextFunction } from 'express';
import { db } from '../db';
import { issues, users, tags, issueTags, activityLogs, comments } from '../db/schema';
import { eq, and, or, like, desc, asc, sql } from 'drizzle-orm';
import { z } from 'zod';

// Zod Schemas
export const createIssueSchema = z.object({
  title: z.string().min(1, 'Title is required').max(255),
  description: z.string().min(1, 'Description is required'),
  status: z.enum(['OPEN', 'IN_PROGRESS', 'COMPLETED', 'CLOSED']).optional().default('OPEN'),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH']).optional().default('MEDIUM'),
  dueDate: z.string().nullable().optional(),
  assigneeId: z.string().uuid().nullable().optional(),
  tags: z.array(z.string()).optional(),
});

export const updateIssueSchema = z.object({
  title: z.string().min(1).optional(),
  description: z.string().min(1).optional(),
  status: z.enum(['OPEN', 'IN_PROGRESS', 'COMPLETED', 'CLOSED']).optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH']).optional(),
  dueDate: z.string().nullable().optional(),
  assigneeId: z.string().uuid().nullable().optional(),
  tags: z.array(z.string()).optional(),
});

// Helper: Sync Tags
const syncIssueTags = async (tx: any, issueId: string, tagNames: string[]) => {
  // Clear existing association
  await tx.delete(issueTags).where(eq(issueTags.issueId, issueId));

  if (!tagNames || tagNames.length === 0) return;

  for (const name of tagNames) {
    const cleanName = name.trim().toLowerCase();
    if (!cleanName) continue;

    // Check if tag exists
    let tagRecord = await tx.query.tags.findFirst({
      where: eq(tags.name, cleanName),
    });

    if (!tagRecord) {
      const colors = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4', '#14b8a6', '#f43f5e'];
      const randomColor = colors[Math.floor(Math.random() * colors.length)];
      const [newTag] = await tx.insert(tags).values({
        name: cleanName,
        color: randomColor,
      }).returning();
      tagRecord = newTag;
    }

    // Associate
    await tx.insert(issueTags).values({
      issueId,
      tagId: tagRecord.id,
    });
  }
};

// Create Issue
export const createIssue = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const reporterId = req.user!.id;
    const body = req.body;

    const result = await db.transaction(async (tx) => {
      // Insert issue
      const [newIssue] = await tx.insert(issues).values({
        title: body.title,
        description: body.description,
        status: body.status || 'OPEN',
        priority: body.priority || 'MEDIUM',
        dueDate: body.dueDate ? new Date(body.dueDate) : null,
        reporterId,
        assigneeId: body.assigneeId || null,
      }).returning();

      // Sync tags
      if (body.tags) {
        await syncIssueTags(tx, newIssue.id, body.tags);
      }

      // Log activity
      await tx.insert(activityLogs).values({
        issueId: newIssue.id,
        userId: reporterId,
        action: 'ISSUE_CREATED',
        details: { title: newIssue.title },
      });

      return newIssue;
    });

    return res.status(201).json(result);
  } catch (error) {
    next(error);
  }
};

// Get All Issues (Filtered, Search, Sorted, Paginated)
export const getIssues = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 10;
    const offset = (page - 1) * limit;

    const search = (req.query.search as string) || '';
    const status = req.query.status as string;
    const priority = req.query.priority as string;
    const assigneeId = req.query.assigneeId as string;
    const sortBy = (req.query.sortBy as string) || 'createdAt';
    const sortOrder = (req.query.sortOrder as string) === 'asc' ? 'asc' : 'desc';

    // Build filters
    const whereConditions: any[] = [];

    if (search) {
      whereConditions.push(
        or(
          like(issues.title, `%${search}%`),
          like(issues.description, `%${search}%`)
        )
      );
    }

    if (status) {
      whereConditions.push(eq(issues.status, status));
    }

    if (priority) {
      whereConditions.push(eq(issues.priority, priority));
    }

    if (assigneeId) {
      if (assigneeId === 'null') {
        whereConditions.push(sql`${issues.assigneeId} IS NULL`);
      } else {
        whereConditions.push(eq(issues.assigneeId, assigneeId));
      }
    }

    const whereClause = whereConditions.length > 0 ? and(...whereConditions) : undefined;

    // Build Sorting
    let orderByClause: any = desc(issues.createdAt);
    if (sortBy === 'title') {
      orderByClause = sortOrder === 'asc' ? asc(issues.title) : desc(issues.title);
    } else if (sortBy === 'status') {
      orderByClause = sortOrder === 'asc' ? asc(issues.status) : desc(issues.status);
    } else if (sortBy === 'priority') {
      orderByClause = sortOrder === 'asc' ? asc(issues.priority) : desc(issues.priority);
    } else if (sortBy === 'dueDate') {
      orderByClause = sortOrder === 'asc' ? asc(issues.dueDate) : desc(issues.dueDate);
    } else if (sortBy === 'updatedAt') {
      orderByClause = sortOrder === 'asc' ? asc(issues.updatedAt) : desc(issues.updatedAt);
    }

    // Query issues with relationships
    const data = await db.query.issues.findMany({
      where: whereClause,
      limit,
      offset,
      orderBy: [orderByClause],
      with: {
        reporter: {
          columns: { id: true, username: true, email: true },
        },
        assignee: {
          columns: { id: true, username: true, email: true },
        },
        issueTags: {
          with: {
            tag: true,
          },
        },
        comments: {
          columns: { id: true },
        },
      },
    });

    // Count total matching issues
    const totalCountResult = await db
      .select({ count: sql<number>`count(*)` })
      .from(issues)
      .where(whereClause);
    
    const totalItems = totalCountResult[0]?.count || 0;
    const totalPages = Math.ceil(totalItems / limit);

    // Format output
    const formattedIssues = data.map((issue) => ({
      ...issue,
      tags: issue.issueTags.map((it) => it.tag),
      commentsCount: issue.comments.length,
      issueTags: undefined, // remove nested junction table
    }));

    return res.status(200).json({
      issues: formattedIssues,
      meta: {
        page,
        limit,
        totalItems,
        totalPages,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Get Issue By ID
export const getIssueById = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;

    const issueRecord = await db.query.issues.findFirst({
      where: eq(issues.id, id),
      with: {
        reporter: {
          columns: { id: true, username: true, email: true },
        },
        assignee: {
          columns: { id: true, username: true, email: true },
        },
        issueTags: {
          with: {
            tag: true,
          },
        },
        activityLogs: {
          with: {
            user: {
              columns: { id: true, username: true },
            },
          },
          orderBy: [desc(activityLogs.createdAt)],
        },
      },
    });

    if (!issueRecord) {
      return res.status(404).json({ error: 'Issue not found' });
    }

    const formattedIssue = {
      ...issueRecord,
      tags: issueRecord.issueTags.map((it) => it.tag),
      issueTags: undefined,
    };

    return res.status(200).json(formattedIssue);
  } catch (error) {
    next(error);
  }
};

// Update Issue
export const updateIssue = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const body = req.body;
    const userId = req.user!.id;

    // Fetch existing issue to check
    const existingIssue = await db.query.issues.findFirst({
      where: eq(issues.id, id),
    });

    if (!existingIssue) {
      return res.status(404).json({ error: 'Issue not found' });
    }

    const result = await db.transaction(async (tx) => {
      const logsToInsert = [];

      // Detect Status Change
      if (body.status && body.status !== existingIssue.status) {
        logsToInsert.push({
          issueId: id,
          userId,
          action: 'STATUS_CHANGED',
          details: { from: existingIssue.status, to: body.status },
        });
      }

      // Detect Priority Change
      if (body.priority && body.priority !== existingIssue.priority) {
        logsToInsert.push({
          issueId: id,
          userId,
          action: 'PRIORITY_CHANGED',
          details: { from: existingIssue.priority, to: body.priority },
        });
      }

      // Detect Assignee Change
      if (body.assigneeId !== undefined && body.assigneeId !== existingIssue.assigneeId) {
        let fromUser = null;
        let toUser = null;

        if (existingIssue.assigneeId) {
          const u = await tx.query.users.findFirst({ where: eq(users.id, existingIssue.assigneeId) });
          fromUser = u ? u.username : null;
        }

        if (body.assigneeId) {
          const u = await tx.query.users.findFirst({ where: eq(users.id, body.assigneeId) });
          toUser = u ? u.username : null;
        }

        logsToInsert.push({
          issueId: id,
          userId,
          action: 'ASSIGNEE_CHANGED',
          details: { from: fromUser, to: toUser },
        });
      }

      // Detect general update log
      if (body.title || body.description) {
        logsToInsert.push({
          issueId: id,
          userId,
          action: 'ISSUE_UPDATED',
          details: {
            titleChanged: !!body.title,
            descChanged: !!body.description,
          },
        });
      }

      // Perform update
      const [updatedIssue] = await tx
        .update(issues)
        .set({
          title: body.title !== undefined ? body.title : existingIssue.title,
          description: body.description !== undefined ? body.description : existingIssue.description,
          status: body.status !== undefined ? body.status : existingIssue.status,
          priority: body.priority !== undefined ? body.priority : existingIssue.priority,
          dueDate: body.dueDate !== undefined ? (body.dueDate ? new Date(body.dueDate) : null) : existingIssue.dueDate,
          assigneeId: body.assigneeId !== undefined ? body.assigneeId : existingIssue.assigneeId,
          updatedAt: new Date(),
        })
        .where(eq(issues.id, id))
        .returning();

      // Sync tags if provided
      if (body.tags !== undefined) {
        await syncIssueTags(tx, id, body.tags);
      }

      // Insert logs
      if (logsToInsert.length > 0) {
        await tx.insert(activityLogs).values(logsToInsert);
      }

      return updatedIssue;
    });

    // Return the updated issue with full relationships
    const updatedWithRelations = await db.query.issues.findFirst({
      where: eq(issues.id, id),
      with: {
        reporter: { columns: { id: true, username: true, email: true } },
        assignee: { columns: { id: true, username: true, email: true } },
        issueTags: { with: { tag: true } },
      },
    });

    const formatted = {
      ...updatedWithRelations,
      tags: updatedWithRelations?.issueTags.map((it) => it.tag) || [],
      issueTags: undefined,
    };

    return res.status(200).json(formatted);
  } catch (error) {
    next(error);
  }
};

// Delete Issue
export const deleteIssue = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;

    const existingIssue = await db.query.issues.findFirst({
      where: eq(issues.id, id),
    });

    if (!existingIssue) {
      return res.status(404).json({ error: 'Issue not found' });
    }

    await db.delete(issues).where(eq(issues.id, id));

    return res.status(200).json({ message: 'Issue deleted successfully' });
  } catch (error) {
    next(error);
  }
};

// Fetch list of users for assigning issues
export const getUsers = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const allUsers = await db.query.users.findMany({
      columns: {
        id: true,
        username: true,
        email: true,
        role: true,
      },
      orderBy: [asc(users.username)],
    });

    return res.status(200).json(allUsers);
  } catch (error) {
    next(error);
  }
};
