import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  KeyRound,
  LogOut,
  Plus,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { api, getStoredToken, setStoredToken } from './api';
import { AuthModal } from './components/AuthModal';
import { CreatePostModal } from './components/CreatePostModal';
import { DeepGuardModal } from './components/DeepGuardModal';
import { PostCard } from './components/PostCard';
import {
  DeepGuardConfigData,
  DeepGuardStats,
  PostItem,
  UserSummary,
} from './types';

type FeedTab = 'all' | 'following' | 'ai_flagged' | 'authentic';

export default function App() {
  const [currentUser, setCurrentUser] = useState<UserSummary | null>(null);
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [users, setUsers] = useState<UserSummary[]>([]);
  const [dgConfig, setDgConfig] = useState<DeepGuardConfigData | null>(null);
  const [dgStats, setDgStats] = useState<DeepGuardStats | null>(null);

  const [tab, setTab] = useState<FeedTab>('all');
  const [selectedUsername, setSelectedUsername] = useState<string | null>(null);
  const [profileUser, setProfileUser] = useState<UserSummary | null>(null);
  const [loading, setLoading] = useState(true);

  const [showAuth, setShowAuth] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [showDeepGuard, setShowDeepGuard] = useState(false);

  const loadDeepGuard = useCallback(async (isAdminUser = currentUser?.is_admin) => {
    if (!isAdminUser) {
      setDgConfig(null);
      setDgStats(null);
      return;
    }
    try {
      const res = await api.getDeepGuardConfig();
      setDgConfig(res.config);
      setDgStats(res.stats);
    } catch {
      // ignore if backend not ready
    }
  }, [currentUser?.is_admin]);

  const loadFeed = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
    }
    try {
      if (selectedUsername) {
        const res = await api.getUserProfile(selectedUsername);
        setProfileUser(res.user);
        setPosts(res.posts);
      } else {
        setProfileUser(null);
        const params: { feed?: string; filter?: string } = {};
        if (tab === 'following') params.feed = 'following';
        if (tab === 'ai_flagged') params.filter = 'ai_flagged';
        if (tab === 'authentic') params.filter = 'authentic';
        const data = await api.listPosts(params);
        setPosts(data);
      }
      const userList = await api.listUsers();
      setUsers(userList);
    } catch {
      // ignore
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, [selectedUsername, tab]);

  useEffect(() => {
    const token = getStoredToken();
    if (token) {
      api
        .me()
        .then((user) => {
          setCurrentUser(user);
          if (user?.is_admin) {
            loadDeepGuard(true);
          }
        })
        .catch(() => setStoredToken(null));
    }
  }, [loadDeepGuard]);

  useEffect(() => {
    loadFeed(false);
    const intervalId = window.setInterval(() => {
      loadFeed(true);
      if (currentUser?.is_admin) {
        loadDeepGuard(true);
      }
    }, 4000);
    return () => window.clearInterval(intervalId);
  }, [loadFeed, loadDeepGuard, currentUser?.is_admin]);

  const handleLogout = () => {
    setStoredToken(null);
    setCurrentUser(null);
    setDgConfig(null);
    setDgStats(null);
    setShowDeepGuard(false);
    if (tab === 'following') setTab('all');
  };

  const handleLike = async (postId: number) => {
    if (!currentUser) {
      setShowAuth(true);
      return;
    }
    const res = await api.toggleLike(postId);
    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId
          ? { ...p, is_liked: res.is_liked, likes_count: res.likes_count }
          : p,
      ),
    );
  };

  const handleComment = async (postId: number, text: string) => {
    const newComment = await api.addComment(postId, text);
    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId
          ? {
              ...p,
              comments: [...p.comments, newComment],
              comments_count: p.comments_count + 1,
            }
          : p,
      ),
    );
  };

  const handleDeleteComment = async (commentId: number) => {
    await api.deleteComment(commentId);
    setPosts((prev) =>
      prev.map((p) => {
        const filtered = p.comments.filter((c) => c.id !== commentId);
        return filtered.length !== p.comments.length
          ? { ...p, comments: filtered, comments_count: filtered.length }
          : p;
      }),
    );
  };

  const handleDeletePost = async (postId: number) => {
    await api.deletePost(postId);
    setPosts((prev) => prev.filter((p) => p.id !== postId));
    loadDeepGuard();
  };

  const handleFollow = async (username: string) => {
    if (!currentUser) {
      setShowAuth(true);
      return;
    }
    const res = await api.toggleFollow(username);
    setUsers((prev) =>
      prev.map((u) =>
        u.username === username
          ? { ...u, is_following: res.is_following, followers_count: res.followers_count }
          : u,
      ),
    );
    setPosts((prev) =>
      prev.map((p) =>
        p.author.username === username
          ? {
              ...p,
              author: {
                ...p.author,
                is_following: res.is_following,
                followers_count: res.followers_count,
              },
            }
          : p,
      ),
    );
    if (profileUser?.username === username) {
      setProfileUser({
        ...profileUser,
        is_following: res.is_following,
        followers_count: res.followers_count,
      });
    }
  };

  const handleReverify = async (postId: number) => {
    const updated = await api.reverifyPost(postId);
    setPosts((prev) => prev.map((p) => (p.id === postId ? updated : p)));
    loadDeepGuard();
  };

  const dgConnected = Boolean(dgConfig?.has_api_key && dgConfig?.is_enabled);

  return (
    <div>
      <header className="navbar">
        <div className="navbar-inner">
          <div
            className="brand"
            onClick={() => {
              setSelectedUsername(null);
              setTab('all');
            }}
          >
            <div className="brand-icon">
              <Shield size={20} />
            </div>
            <div>
              <div className="brand-title">VeriGram</div>
              <div className="brand-sub">Social Media Protected by DeepGuard</div>
            </div>
          </div>

          <div className="nav-actions">
            {currentUser?.is_admin && (
              <button
                className={`pill-status ${dgConnected ? 'connected' : 'disconnected'}`}
                onClick={() => setShowDeepGuard(true)}
              >
                {dgConnected ? <ShieldCheck size={15} /> : <KeyRound size={15} />}
                {dgConnected ? 'Admin Panel · DeepGuard Connected' : 'Admin Panel · Set API Key'}
              </button>
            )}

            {currentUser ? (
              <>
                <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
                  <Plus size={16} />
                  New Post
                </button>
                <button
                  className="btn btn-ghost"
                  onClick={() => setSelectedUsername(currentUser.username)}
                >
                  <div
                    className="avatar avatar-sm"
                    style={{ background: currentUser.avatar_color }}
                  >
                    {currentUser.username.slice(0, 2).toUpperCase()}
                  </div>
                  @{currentUser.username}
                </button>
                <button className="btn btn-ghost" title="Sign Out" onClick={handleLogout}>
                  <LogOut size={16} />
                </button>
              </>
            ) : (
              <button className="btn btn-primary" onClick={() => setShowAuth(true)}>
                Sign In / Register
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="layout">
        <section>
          {selectedUsername && profileUser ? (
            <div className="card" style={{ padding: 20, marginBottom: 20 }}>
              <button
                className="btn btn-ghost btn-sm"
                style={{ marginBottom: 14 }}
                onClick={() => setSelectedUsername(null)}
              >
                <ArrowLeft size={14} />
                Back to Feed
              </button>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 16,
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                  <div
                    className="avatar avatar-lg"
                    style={{ background: profileUser.avatar_color }}
                  >
                    {profileUser.username.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <h2 style={{ fontSize: '1.25rem' }}>@{profileUser.username}</h2>
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                      {profileUser.bio || 'No bio yet.'}
                    </p>
                    <div
                      style={{
                        display: 'flex',
                        gap: 16,
                        marginTop: 8,
                        fontSize: '0.86rem',
                        color: 'var(--text-muted)',
                      }}
                    >
                      <span>
                        <strong style={{ color: 'var(--text)' }}>{profileUser.posts_count}</strong> posts
                      </span>
                      <span>
                        <strong style={{ color: 'var(--text)' }}>{profileUser.followers_count}</strong> followers
                      </span>
                      <span>
                        <strong style={{ color: 'var(--text)' }}>{profileUser.following_count}</strong> following
                      </span>
                    </div>
                  </div>
                </div>

                {currentUser && currentUser.username !== profileUser.username && (
                  <button
                    className={`btn ${profileUser.is_following ? 'btn-ghost' : 'btn-primary'}`}
                    onClick={() => handleFollow(profileUser.username)}
                  >
                    {profileUser.is_following ? 'Following' : 'Follow'}
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="tabs">
              <button
                className={`tab-btn ${tab === 'all' ? 'active' : ''}`}
                onClick={() => setTab('all')}
              >
                All Posts
              </button>
              {currentUser && (
                <button
                  className={`tab-btn ${tab === 'following' ? 'active' : ''}`}
                  onClick={() => setTab('following')}
                >
                  Following
                </button>
              )}
              <button
                className={`tab-btn ${tab === 'ai_flagged' ? 'active' : ''}`}
                onClick={() => setTab('ai_flagged')}
              >
                AI-Flagged
              </button>
              <button
                className={`tab-btn ${tab === 'authentic' ? 'active' : ''}`}
                onClick={() => setTab('authentic')}
              >
                Verified Authentic
              </button>
            </div>
          )}

          {loading ? (
            <div className="card" style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>
              Loading feed...
            </div>
          ) : posts.length === 0 ? (
            <div className="card" style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>
              <p style={{ marginBottom: 14 }}>No posts to show yet.</p>
              {currentUser ? (
                <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
                  <Plus size={16} />
                  Upload First Image
                </button>
              ) : (
                <button className="btn btn-primary" onClick={() => setShowAuth(true)}>
                  Sign In to Post
                </button>
              )}
            </div>
          ) : (
            posts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                currentUser={currentUser}
                onLike={handleLike}
                onComment={handleComment}
                onDeleteComment={handleDeleteComment}
                onDeletePost={handleDeletePost}
                onFollow={handleFollow}
                onReverify={handleReverify}
                onSelectUser={(uname) => setSelectedUsername(uname)}
              />
            ))
          )}
        </section>

        <aside className="sidebar">
          {currentUser?.is_admin && (
            <div className="card sidebar-card">
              <div className="sidebar-title">
                <ShieldAlert size={18} color="#818cf8" />
                Admin · DeepGuard Protection
              </div>
              <div className="stat-grid">
                <div className="stat-box">
                  <div className="stat-num">{dgStats?.total_posts ?? 0}</div>
                  <div className="stat-label">Total Posts</div>
                </div>
                <div className="stat-box">
                  <div className="stat-num" style={{ color: '#f87171' }}>
                    {dgStats?.ai_flagged_posts ?? 0}
                  </div>
                  <div className="stat-label">AI-Flagged</div>
                </div>
                <div className="stat-box">
                  <div className="stat-num" style={{ color: '#34d399' }}>
                    {dgStats?.authentic_posts ?? 0}
                  </div>
                  <div className="stat-label">Authentic</div>
                </div>
                <div className="stat-box">
                  <div className="stat-num" style={{ color: '#fbbf24' }}>
                    {dgStats?.unverified_posts ?? 0}
                  </div>
                  <div className="stat-label">Unverified</div>
                </div>
              </div>
              <button
                className="btn btn-ghost"
                style={{ width: '100%', justifyContent: 'center' }}
                onClick={() => setShowDeepGuard(true)}
              >
                <KeyRound size={15} />
                Configure DeepGuard API Key
              </button>
            </div>
          )}

          <div className="card sidebar-card">
            <div className="sidebar-title">
              <Users size={18} color="#818cf8" />
              Community Members
            </div>
            {users.length === 0 ? (
              <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                No users registered yet.
              </div>
            ) : (
              users.map((u) => (
                <div className="user-row" key={u.id}>
                  <div
                    className="author-info"
                    onClick={() => setSelectedUsername(u.username)}
                  >
                    <div className="avatar avatar-sm" style={{ background: u.avatar_color }}>
                      {u.username.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>@{u.username}</div>
                      <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                        {u.followers_count} followers
                      </div>
                    </div>
                  </div>
                  {currentUser && currentUser.username !== u.username && (
                    <button
                      className={`btn btn-sm ${u.is_following ? 'btn-ghost' : 'btn-primary'}`}
                      onClick={() => handleFollow(u.username)}
                    >
                      {u.is_following ? 'Following' : 'Follow'}
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </aside>
      </main>

      {showAuth && (
        <AuthModal
          onClose={() => setShowAuth(false)}
          onSuccess={(user) => {
            setCurrentUser(user);
            setShowAuth(false);
            if (user?.is_admin) {
              loadDeepGuard(true);
              setShowDeepGuard(true);
            } else {
              setDgConfig(null);
              setDgStats(null);
            }
            loadFeed();
          }}
        />
      )}

      {showCreate && (
        <CreatePostModal
          onClose={() => setShowCreate(false)}
          onCreated={(post) => {
            setShowCreate(false);
            setPosts((prev) => [post, ...prev]);
            loadDeepGuard();
          }}
        />
      )}

      {showDeepGuard && currentUser?.is_admin && (
        <DeepGuardModal
          config={dgConfig}
          stats={dgStats}
          isAuthenticated={Boolean(currentUser?.is_admin)}
          onClose={() => setShowDeepGuard(false)}
          onUpdated={async () => {
            await loadDeepGuard(true);
            await loadFeed();
          }}
        />
      )}
    </div>
  );
}

