import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Heart,
  HelpCircle,
  MessageCircle,
  RefreshCw,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { PostItem, UserSummary } from '../types';

interface Props {
  post: PostItem;
  currentUser: UserSummary | null;
  onLike: (postId: number) => void;
  onComment: (postId: number, text: string) => Promise<void>;
  onDeleteComment: (commentId: number) => void;
  onDeletePost: (postId: number) => void;
  onFollow: (username: string) => void;
  onReverify: (postId: number) => Promise<void>;
  onSelectUser: (username: string) => void;
}

function formatDate(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function PostCard({
  post,
  currentUser,
  onLike,
  onComment,
  onDeleteComment,
  onDeletePost,
  onFollow,
  onReverify,
  onSelectUser,
}: Props) {
  const [showForensics, setShowForensics] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [reverifying, setReverifying] = useState(false);

  const isOwn = currentUser?.username === post.author.username;
  const pct = Math.round((post.ai_confidence || 0) * 100);

  const renderBanner = () => {
    const status = post.verification_status;
    let icon = <HelpCircle size={16} />;
    let label = 'Unverified — DeepGuard API key not connected';

    if (status === 'ai_generated') {
      icon = <ShieldAlert size={16} />;
      label = `AI-GENERATED IMAGE FLAGGED BY DEEPGUARD (${pct}% confidence)`;
    } else if (status === 'manipulated') {
      icon = <AlertTriangle size={16} />;
      label = `MANIPULATED IMAGE FLAGGED BY DEEPGUARD (${pct}% confidence)`;
    } else if (status === 'suspicious') {
      icon = <AlertTriangle size={16} />;
      label = `SUSPICIOUS MEDIA FLAGGED BY DEEPGUARD (${pct}% confidence)`;
    } else if (status === 'authentic') {
      icon = <CheckCircle2 size={16} />;
      label = `Verified Authentic by DeepGuard (${pct}% confidence)`;
    } else if (status === 'inconclusive') {
      icon = <HelpCircle size={16} />;
      label = `DeepGuard Inconclusive (${pct}% confidence)`;
    } else if (status === 'error') {
      icon = <AlertTriangle size={16} />;
      label = 'DeepGuard Verification Error';
    }

    return (
      <div className={`ai-banner ${status}`}>
        <div className="ai-banner-left">
          {icon}
          <span>{label}</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {(status === 'unverified' || status === 'error') && currentUser && (
            <button
              className="btn btn-ghost btn-sm"
              disabled={reverifying}
              onClick={async () => {
                setReverifying(true);
                try {
                  await onReverify(post.id);
                } finally {
                  setReverifying(false);
                }
              }}
            >
              <RefreshCw size={13} />
              {reverifying ? 'Scanning...' : 'Verify'}
            </button>
          )}
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => setShowForensics((v) => !v)}
          >
            {showForensics ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            Details
          </button>
        </div>
      </div>
    );
  };

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim() || submittingComment) return;
    setSubmittingComment(true);
    try {
      await onComment(post.id, commentText.trim());
      setCommentText('');
    } finally {
      setSubmittingComment(false);
    }
  };

  return (
    <article className="card post-card">
      <div className="post-header">
        <div className="author-info" onClick={() => onSelectUser(post.author.username)}>
          <div className="avatar" style={{ background: post.author.avatar_color }}>
            {post.author.username.slice(0, 2).toUpperCase()}
          </div>
          <div>
            <div className="author-name">@{post.author.username}</div>
            <div className="post-time">{formatDate(post.created_at)}</div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {currentUser && !isOwn && (
            <button
              className={`btn btn-sm ${post.author.is_following ? 'btn-ghost' : 'btn-primary'}`}
              onClick={() => onFollow(post.author.username)}
            >
              {post.author.is_following ? 'Following' : 'Follow'}
            </button>
          )}
          {isOwn && (
            <button
              className="btn btn-ghost btn-sm"
              title="Delete post"
              onClick={() => onDeletePost(post.id)}
            >
              <Trash2 size={14} />
            </button>
          )}
        </div>
      </div>

      {renderBanner()}

      {showForensics && (
        <div className="forensic-drawer">
          <div style={{ color: 'var(--text)', fontWeight: 600, marginBottom: 4 }}>
            DeepGuard Forensic Report
          </div>
          <p style={{ color: 'var(--text-muted)' }}>
            {post.ai_explanation || 'No explanation provided.'}
          </p>
          {post.ai_reasons && post.ai_reasons.length > 0 && (
            <ul style={{ marginTop: 8, paddingLeft: 18, color: 'var(--text-muted)' }}>
              {post.ai_reasons.map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ul>
          )}
          <div className="forensic-grid">
            <div className="forensic-stat">
              <label>Raw Assessment</label>
              <strong>{post.ai_assessment || 'N/A'}</strong>
            </div>
            <div className="forensic-stat">
              <label>Confidence</label>
              <strong>{pct}%</strong>
            </div>
            <div className="forensic-stat">
              <label>Processing Time</label>
              <strong>{post.deepguard_processing_ms || 0} ms</strong>
            </div>
            <div className="forensic-stat">
              <label>DeepGuard Request ID</label>
              <strong style={{ fontSize: '0.75rem', wordBreak: 'break-all' }}>
                {post.deepguard_request_id || '—'}
              </strong>
            </div>
          </div>
        </div>
      )}

      <div className="post-image-wrap">
        <img src={post.image_url} alt={post.caption || 'User post'} loading="lazy" />
      </div>

      <div className="post-body">
        <div className="post-actions">
          <button
            className={`action-btn ${post.is_liked ? 'liked' : ''}`}
            onClick={() => onLike(post.id)}
          >
            <Heart size={19} fill={post.is_liked ? 'currentColor' : 'none'} />
            <span>{post.likes_count}</span>
          </button>
          <div className="action-btn">
            <MessageCircle size={19} />
            <span>{post.comments_count}</span>
          </div>
        </div>

        {post.caption && (
          <p className="post-caption">
            <strong
              style={{ cursor: 'pointer', marginRight: 6 }}
              onClick={() => onSelectUser(post.author.username)}
            >
              @{post.author.username}
            </strong>
            {post.caption}
          </p>
        )}

        {post.comments.length > 0 && (
          <div className="comments-list">
            {post.comments.map((c) => (
              <div className="comment-row" key={c.id}>
                <div>
                  <strong
                    style={{ cursor: 'pointer', marginRight: 6 }}
                    onClick={() => onSelectUser(c.username)}
                  >
                    @{c.username}
                  </strong>
                  <span style={{ color: '#cbd5e1' }}>{c.text}</span>
                </div>
                {currentUser &&
                  (currentUser.username === c.username || isOwn) && (
                    <button
                      style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}
                      onClick={() => onDeleteComment(c.id)}
                      title="Delete comment"
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
              </div>
            ))}
          </div>
        )}

        {currentUser ? (
          <form className="comment-form" onSubmit={handleCommentSubmit}>
            <input
              type="text"
              placeholder="Add a comment..."
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
            />
            <button
              className="btn btn-primary btn-sm"
              type="submit"
              disabled={!commentText.trim() || submittingComment}
            >
              Post
            </button>
          </form>
        ) : (
          <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
            Sign in to like, comment, or follow.
          </div>
        )}
      </div>
    </article>
  );
}

