import { Router } from 'express';
import { analyzeIssueHandler, analyzeIssueSchema } from '../controllers/ai.controller';
import { validate } from '../middleware/validation';
import { authenticate } from '../middleware/auth';

const router = Router();

// Protect all AI routes
router.use(authenticate);

router.post('/analyze-issue', validate({ body: analyzeIssueSchema }), analyzeIssueHandler);

export default router;
