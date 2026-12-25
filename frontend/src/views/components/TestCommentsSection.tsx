import React, { useEffect, useState } from 'react';
import { Loader2, MessageSquare, Send, Trash2, UserPlus } from 'lucide-react';
import { useApp } from '../../controllers/AppController';
import {
  createTestCommentApi,
  deleteTestCommentApi,
  fetchTestCommentsApi,
  type TestCommentItem,
} from '../../controllers/workspaceApiClient';
import type { SkillType } from '../../models/ielts.types';

interface TestCommentsSectionProps {
  skill: SkillType;
  testId: string;
}

export const TestCommentsSection: React.FC<TestCommentsSectionProps> = ({ skill, testId }) => {
  const { isAuthenticated, learner, openAuthModal } = useApp();
  const [comments, setComments] = useState<TestCommentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [content, setContent] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    void fetchTestCommentsApi(skill, testId).then((items) => {
      if (!active) return;
      setComments(items);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [skill, testId, learner?.email]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!isAuthenticated) {
      openAuthModal('register', 'Create an account to post a comment on this test.');
      return;
    }

    const trimmed = content.trim();
    if (trimmed.length < 2) {
      setErrorMsg('Please enter at least 2 characters before posting.');
      return;
    }

    setSubmitting(true);
    const res = await createTestCommentApi(skill, testId, trimmed);
    setSubmitting(false);

    if (res.status !== 'ok' || !res.comment) {
      setErrorMsg(res.message || 'Unable to post comment right now.');
      return;
    }

    setComments((prev) => [res.comment!, ...prev]);
    setContent('');
  };

  const handleDelete = async (commentId: string) => {
    const ok = await deleteTestCommentApi(skill, testId, commentId);
    if (ok) {
      setComments((prev) => prev.filter((c) => c.id !== commentId));
    }
  };

  return (
    <section
      data-testid="test-comments-section"
      style={{
        marginTop: 28,
        background: '#fff',
        border: '1px solid var(--lb-line)',
        borderRadius: 20,
        padding: 22,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <MessageSquare size={18} color="var(--lb-ink)" />
          <h3 style={{ margin: 0, fontSize: '1.05rem', color: 'var(--lb-ink)' }}>
            Comments &amp; Discussion ({comments.length})
          </h3>
        </div>
      </div>

      {isAuthenticated ? (
        <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 10, marginBottom: 18 }}>
          <textarea
            rows={3}
            maxLength={1500}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Share your thoughts, score experience, or questions about this test..."
            style={{
              width: '100%',
              padding: 12,
              borderRadius: 12,
              border: '1.5px solid #cbd5e1',
              resize: 'vertical',
              fontFamily: 'inherit',
            }}
          />
          {errorMsg && (
            <p style={{ margin: 0, color: 'var(--lb-red)', fontSize: '0.84rem', fontWeight: 600 }}>
              {errorMsg}
            </p>
          )}
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button type="submit" className="lb-btn" style={{ padding: '8px 16px', fontSize: '0.85rem' }} disabled={submitting}>
              {submitting ? <Loader2 size={15} className="lb-spin" /> : <Send size={15} />}
              <span>{submitting ? 'Posting...' : 'Post Comment'}</span>
            </button>
          </div>
        </form>
      ) : (
        <div
          style={{
            padding: 16,
            borderRadius: 14,
            background: 'var(--lb-surface)',
            border: '1px solid var(--lb-line)',
            marginBottom: 18,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 12,
          }}
        >
          <span style={{ fontSize: '0.88rem', color: 'var(--lb-text)' }}>
            Create an account or sign in to leave a comment on this test.
          </span>
          <button
            type="button"
            className="lb-btn"
            style={{ padding: '8px 16px', fontSize: '0.84rem' }}
            onClick={() => openAuthModal('register', 'Create an account to post comments and access AI evaluation.')}
          >
            <UserPlus size={15} /> Create Account
          </button>
        </div>
      )}

      {loading ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--lb-muted)', fontSize: '0.86rem' }}>
          <Loader2 size={15} className="lb-spin" /> Loading comments...
        </div>
      ) : comments.length === 0 ? (
        <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--lb-muted)' }}>
          No comments yet. Be the first to share your thoughts on this test.
        </p>
      ) : (
        <div style={{ display: 'grid', gap: 10 }}>
          {comments.map((c) => (
            <div
              key={c.id}
              style={{
                padding: '12px 14px',
                borderRadius: 12,
                background: 'var(--lb-surface)',
                border: '1px solid var(--lb-line)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                <strong style={{ fontSize: '0.88rem', color: 'var(--lb-ink)' }}>{c.authorName}</strong>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: '0.76rem', color: 'var(--lb-muted)' }}>
                    {new Date(c.createdAt).toLocaleString()}
                  </span>
                  {c.canDelete && (
                    <button
                      type="button"
                      className="lb-icon-btn"
                      style={{ padding: '3px 7px', color: 'var(--lb-red)' }}
                      onClick={() => void handleDelete(c.id)}
                      title="Delete comment"
                      aria-label="Delete comment"
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              </div>
              <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--lb-text)', whiteSpace: 'pre-line', lineHeight: 1.5 }}>
                {c.content}
              </p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
