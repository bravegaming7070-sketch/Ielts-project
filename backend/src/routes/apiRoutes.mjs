import {
  handleForgotPassword,
  handleGetMe,
  handleGoogleAuth,
  handleLogin,
  handleLogout,
  handleRefreshToken,
  handleRegister,
  handleResetPassword,
} from '../controllers/authController.mjs';
import {
  handleGetEmailJobStatus,
  handleGetSmtpConfig,
  handleTestSmtpConfig,
  handleUpdateSmtpConfig,
} from '../controllers/adminSmtpController.mjs';
import {
  handleEmailEvaluationReport,
  handleEvaluateSubmission,
  handleGetEvaluationJobStatus,
  handleHealthCheck,
  handleStreamEvaluationJob,
} from '../controllers/evaluationController.mjs';
import {
  handleCreateTestComment,
  handleDeleteTestComment,
  handleGetTestComments,
} from '../controllers/testCommentController.mjs';
import {
  handleCreateTest,
  handleDeleteTest,
  handleExtractPdf,
  handleGetTests,
  handleUpdateTest,
} from '../controllers/testBankController.mjs';
import {
  handleAddFlashcard,
  handleDeleteFlashcard,
  handleGetWorkspace,
  handleSaveAttempt,
  handleUpsertLearner,
} from '../controllers/workspaceController.mjs';
import { buildCorsAndSecurityHeaders, isAllowedOrigin, sendJson } from '../utils/httpHelpers.mjs';

export async function routeApiRequest(req, res) {
  const origin = req.headers.origin;
  if (origin && !isAllowedOrigin(origin)) {
    return sendJson(res, 403, { status: 'error', message: 'Origin not allowed.' }, undefined);
  }

  if (req.method === 'OPTIONS') {
    res.writeHead(204, buildCorsAndSecurityHeaders(origin));
    res.end();
    return;
  }

  try {
    const url = new URL(req.url || '/', `http://${req.headers.host || '127.0.0.1'}`);

    if (req.method === 'GET' && url.pathname === '/api/health') {
      return handleHealthCheck(req, res, origin);
    }

    // Auth & DB-backed JWT + 5-min Refresh Rotation routes
    if (req.method === 'POST' && url.pathname === '/api/auth/login') {
      return await handleLogin(req, res, origin);
    }
    if (req.method === 'POST' && url.pathname === '/api/auth/register') {
      return await handleRegister(req, res, origin);
    }
    if (req.method === 'POST' && url.pathname === '/api/auth/google') {
      return await handleGoogleAuth(req, res, origin);
    }
    if (req.method === 'POST' && url.pathname === '/api/auth/refresh') {
      return await handleRefreshToken(req, res, origin);
    }
    if (req.method === 'POST' && url.pathname === '/api/auth/logout') {
      return await handleLogout(req, res, origin);
    }
    if (req.method === 'GET' && url.pathname === '/api/auth/me') {
      return await handleGetMe(req, res, origin);
    }
    if (req.method === 'POST' && url.pathname === '/api/auth/forgot-password') {
      return await handleForgotPassword(req, res, origin);
    }
    if (req.method === 'POST' && url.pathname === '/api/auth/reset-password') {
      return await handleResetPassword(req, res, origin);
    }

    // Evaluation & BullMQ Job Tracking (Polling + SSE)
    if (req.method === 'POST' && url.pathname === '/api/evaluate') {
      return await handleEvaluateSubmission(req, res, origin);
    }
    if (req.method === 'POST' && url.pathname === '/api/evaluations/email-report') {
      return await handleEmailEvaluationReport(req, res, origin);
    }
    const streamJobMatch = url.pathname.match(/^\/api\/evaluations\/jobs\/([^/]+)\/stream$/);
    if (req.method === 'GET' && streamJobMatch) {
      let jobId;
      try {
        jobId = decodeURIComponent(streamJobMatch[1]);
      } catch {
        return sendJson(res, 400, { status: 'error', message: 'Malformed job identifier.' }, origin);
      }
      return await handleStreamEvaluationJob(req, res, origin, jobId);
    }
    const jobMatch = url.pathname.match(/^\/api\/evaluations\/jobs\/([^/]+)$/);
    if (req.method === 'GET' && jobMatch) {
      let jobId;
      try {
        jobId = decodeURIComponent(jobMatch[1]);
      } catch {
        return sendJson(res, 400, { status: 'error', message: 'Malformed job identifier.' }, origin);
      }
      return await handleGetEvaluationJobStatus(req, res, origin, jobId);
    }

    // Practice Tests CRUD (Admin required for mutations & PDF extraction)
    if (req.method === 'GET' && url.pathname === '/api/tests') {
      return await handleGetTests(req, res, origin);
    }
    if (req.method === 'POST' && url.pathname === '/api/tests') {
      return await handleCreateTest(req, res, origin);
    }
    if (req.method === 'POST' && url.pathname === '/api/admin/extract-pdf') {
      return await handleExtractPdf(req, res, origin);
    }

    const commentItemMatch = url.pathname.match(/^\/api\/tests\/([^/]+)\/([^/]+)\/comments\/([^/]+)$/);
    if (commentItemMatch) {
      let skill;
      let testId;
      let commentId;
      try {
        skill = decodeURIComponent(commentItemMatch[1]);
        testId = decodeURIComponent(commentItemMatch[2]);
        commentId = decodeURIComponent(commentItemMatch[3]);
      } catch {
        return sendJson(res, 400, { status: 'error', message: 'Malformed comment identifier.' }, origin);
      }
      if (req.method === 'DELETE') {
        return await handleDeleteTestComment(req, res, origin, skill, testId, commentId);
      }
    }

    const commentsMatch = url.pathname.match(/^\/api\/tests\/([^/]+)\/([^/]+)\/comments$/);
    if (commentsMatch) {
      let skill;
      let testId;
      try {
        skill = decodeURIComponent(commentsMatch[1]);
        testId = decodeURIComponent(commentsMatch[2]);
      } catch {
        return sendJson(res, 400, { status: 'error', message: 'Malformed test identifier.' }, origin);
      }
      if (req.method === 'GET') return await handleGetTestComments(req, res, origin, skill, testId);
      if (req.method === 'POST') return await handleCreateTestComment(req, res, origin, skill, testId);
    }

    const testMatch = url.pathname.match(/^\/api\/tests\/([^/]+)\/([^/]+)$/);
    if (testMatch) {
      let skill;
      let testId;
      try {
        skill = decodeURIComponent(testMatch[1]);
        testId = decodeURIComponent(testMatch[2]);
      } catch {
        return sendJson(res, 400, { status: 'error', message: 'Malformed test identifier.' }, origin);
      }
      if (req.method === 'PUT') return await handleUpdateTest(req, res, origin, skill, testId);
      if (req.method === 'DELETE') return await handleDeleteTest(req, res, origin, skill, testId);
    }

    // Elevated System Settings (SMTP)
    if (req.method === 'GET' && url.pathname === '/api/admin/smtp') {
      return await handleGetSmtpConfig(req, res, origin);
    }
    if (req.method === 'PUT' && url.pathname === '/api/admin/smtp') {
      return await handleUpdateSmtpConfig(req, res, origin);
    }
    if (req.method === 'POST' && url.pathname === '/api/admin/smtp/test') {
      return await handleTestSmtpConfig(req, res, origin);
    }
    const emailJobMatch = url.pathname.match(/^\/api\/admin\/email\/jobs\/([^/]+)$/);
    if (req.method === 'GET' && emailJobMatch) {
      let jobId;
      try {
        jobId = decodeURIComponent(emailJobMatch[1]);
      } catch {
        return sendJson(res, 400, { status: 'error', message: 'Malformed email job identifier.' }, origin);
      }
      return await handleGetEmailJobStatus(req, res, origin, jobId);
    }

    // Workspace, Attempts & Flashcards (Authenticated user scoped)
    if (req.method === 'GET' && url.pathname === '/api/workspace') {
      return await handleGetWorkspace(req, res, origin);
    }
    if (req.method === 'PUT' && url.pathname === '/api/learner') {
      return await handleUpsertLearner(req, res, origin);
    }
    if (req.method === 'POST' && url.pathname === '/api/attempts') {
      return await handleSaveAttempt(req, res, origin);
    }
    if (req.method === 'POST' && url.pathname === '/api/flashcards/cards') {
      return await handleAddFlashcard(req, res, origin);
    }

    const deleteCardMatch = url.pathname.match(/^\/api\/flashcards\/([^/]+)\/cards\/([^/]+)$/);
    if (req.method === 'DELETE' && deleteCardMatch) {
      let deckId;
      let cardId;
      try {
        deckId = decodeURIComponent(deleteCardMatch[1]);
        cardId = decodeURIComponent(deleteCardMatch[2]);
      } catch {
        return sendJson(res, 400, { status: 'error', message: 'Malformed flashcard identifier.' }, origin);
      }
      return await handleDeleteFlashcard(req, res, origin, deckId, cardId);
    }

    return sendJson(res, 404, { status: 'error', message: 'Endpoint not found.' }, origin);
  } catch (err) {
    console.error('[LexiBand API Error]', err instanceof Error ? err.message : 'Unknown error');
    return sendJson(res, 500, { status: 'error', message: 'Internal server error.' }, origin);
  }
}
