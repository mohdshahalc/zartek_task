import { Router } from 'express';
import authRouter from './auth.routes';
import issueRouter from './issue.routes';
import aiRouter from './ai.routes';
import { getUsers } from '../controllers/issue.controller';
import { authenticate } from '../middleware/auth';

const router = Router();

// Sub-routers
router.use('/auth', authRouter);
router.use('/issues', issueRouter);
router.use('/ai', aiRouter);

// Additional User List API (for assignee selection on frontend)
router.get('/users', authenticate, getUsers);

export default router;
