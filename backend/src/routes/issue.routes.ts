import { Router } from 'express';
import { createIssue, getIssues, getIssueById, updateIssue, deleteIssue, createIssueSchema, updateIssueSchema } from '../controllers/issue.controller';
import { createComment, getCommentsByIssueId, createCommentSchema } from '../controllers/comment.controller';
import { validate } from '../middleware/validation';
import { authenticate } from '../middleware/auth';

const router = Router();

// Protect all issue routes
router.use(authenticate);

router.get('/', getIssues);
router.post('/', validate({ body: createIssueSchema }), createIssue);
router.get('/:id', getIssueById);
router.put('/:id', validate({ body: updateIssueSchema }), updateIssue);
router.delete('/:id', deleteIssue);

// Nested Comment routes
router.get('/:id/comments', getCommentsByIssueId);
router.post('/:id/comments', validate({ body: createCommentSchema }), createComment);

export default router;
