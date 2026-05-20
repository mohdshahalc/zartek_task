import { pgTable, uuid, varchar, text, timestamp, jsonb, primaryKey } from 'drizzle-orm/pg-core';
import { relations, sql } from 'drizzle-orm';

// Users Table
export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  username: varchar('username', { length: 50 }).notNull().unique(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  password: varchar('password', { length: 255 }).notNull(),
  role: varchar('role', { length: 20 }).notNull().default('USER'), // 'ADMIN' | 'USER'
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Issues Table
export const issues = pgTable('issues', {
  id: uuid('id').defaultRandom().primaryKey(),
  title: varchar('title', { length: 255 }).notNull(),
  description: text('description').notNull(),
  status: varchar('status', { length: 20 }).notNull().default('OPEN'), // 'OPEN' | 'IN_PROGRESS' | 'COMPLETED' | 'CLOSED'
  priority: varchar('priority', { length: 20 }).notNull().default('MEDIUM'), // 'LOW' | 'MEDIUM' | 'HIGH'
  dueDate: timestamp('due_date'),
  reporterId: uuid('reporter_id').notNull().references(() => users.id),
  assigneeId: uuid('assignee_id').references(() => users.id),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Comments Table
export const comments = pgTable('comments', {
  id: uuid('id').defaultRandom().primaryKey(),
  issueId: uuid('issue_id').notNull().references(() => issues.id, { onDelete: 'cascade' }),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  content: text('content').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Activity Logs Table
export const activityLogs = pgTable('activity_logs', {
  id: uuid('id').defaultRandom().primaryKey(),
  issueId: uuid('issue_id').notNull().references(() => issues.id, { onDelete: 'cascade' }),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  action: varchar('action', { length: 100 }).notNull(), // 'ISSUE_CREATED' | 'STATUS_CHANGED' | 'PRIORITY_CHANGED' | 'ASSIGNEE_CHANGED' | 'COMMENT_ADDED' | ...
  details: jsonb('details'), // e.g. { oldValue: '...', newValue: '...' }
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Tags Table
export const tags = pgTable('tags', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: varchar('name', { length: 50 }).notNull().unique(),
  color: varchar('color', { length: 7 }).notNull().default('#6b7280'), // Hex color code
});

// Issue Tags Junction Table (Many-to-Many)
export const issueTags = pgTable('issue_tags', {
  issueId: uuid('issue_id').notNull().references(() => issues.id, { onDelete: 'cascade' }),
  tagId: uuid('tag_id').notNull().references(() => tags.id, { onDelete: 'cascade' }),
}, (table) => ({
  pk: primaryKey({ columns: [table.issueId, table.tagId] }),
}));

// Relations Definition

// User Relations
export const usersRelations = relations(users, ({ many }) => ({
  reportedIssues: many(issues, { relationName: 'reporter' }),
  assignedIssues: many(issues, { relationName: 'assignee' }),
  comments: many(comments),
  activityLogs: many(activityLogs),
}));

// Issue Relations
export const issuesRelations = relations(issues, ({ one, many }) => ({
  reporter: one(users, {
    fields: [issues.reporterId],
    references: [users.id],
    relationName: 'reporter',
  }),
  assignee: one(users, {
    fields: [issues.assigneeId],
    references: [users.id],
    relationName: 'assignee',
  }),
  comments: many(comments),
  activityLogs: many(activityLogs),
  issueTags: many(issueTags),
}));

// Comment Relations
export const commentsRelations = relations(comments, ({ one }) => ({
  issue: one(issues, {
    fields: [comments.issueId],
    references: [issues.id],
  }),
  user: one(users, {
    fields: [comments.userId],
    references: [users.id],
  }),
}));

// Activity Log Relations
export const activityLogsRelations = relations(activityLogs, ({ one }) => ({
  issue: one(issues, {
    fields: [activityLogs.issueId],
    references: [issues.id],
  }),
  user: one(users, {
    fields: [activityLogs.userId],
    references: [users.id],
  }),
}));

// Tag Relations
export const tagsRelations = relations(tags, ({ many }) => ({
  issueTags: many(issueTags),
}));

// Issue Tags Relations
export const issueTagsRelations = relations(issueTags, ({ one }) => ({
  issue: one(issues, {
    fields: [issueTags.issueId],
    references: [issues.id],
  }),
  tag: one(tags, {
    fields: [issueTags.tagId],
    references: [tags.id],
  }),
}));
