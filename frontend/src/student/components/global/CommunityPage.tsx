import { useState, useEffect } from 'react';
import { Users, ChevronDown, ChevronUp, BookOpen, HelpCircle, Check } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useSession } from '../../../auth/SessionContext';
import { getDoubts, createDoubt, getDoubtDetail, answerDoubt, type RealDoubt, type DoubtAnswerItem } from '../../services/doubtService';
import { getCircles, createCircle, joinCircle, leaveCircle, type RealStudyCircle } from '../../services/circleService';
import {
  getStrategyPosts,
  createStrategyPost,
  getStrategyPostDetail,
  deleteStrategyPost,
  type RealStrategyPost,
  type RealStrategyPostDetail,
} from '../../services/strategyPostService';

interface SectionHeaderProps {
  title: string;
  icon: LucideIcon;
  sectionKey: string;
  description: string;
}

export function CommunityPage() {
  const { session } = useSession();
  const [expandedSection, setExpandedSection] = useState<string | null>(null);
  const [activeCircle, setActiveCircle] = useState<string | null>(null);

  const [doubts, setDoubts] = useState<RealDoubt[]>([]);
  const [doubtsLoading, setDoubtsLoading] = useState(true);
  const [showAskForm, setShowAskForm] = useState(false);
  const [askSubject, setAskSubject] = useState('');
  const [askQuestion, setAskQuestion] = useState('');
  const [isPosting, setIsPosting] = useState(false);
  const [openDoubtId, setOpenDoubtId] = useState<string | null>(null);
  const [openDoubtAnswers, setOpenDoubtAnswers] = useState<DoubtAnswerItem[]>([]);
  const [answerDraft, setAnswerDraft] = useState('');
  const [isAnswering, setIsAnswering] = useState(false);

  const hasPostedDoubtToday = doubts.some(
    (d) => d.studentId === session.userId && new Date(d.createdAt).toDateString() === new Date().toDateString()
  );

  const loadDoubts = () => {
    setDoubtsLoading(true);
    getDoubts()
      .then(setDoubts)
      .catch(() => {
        // Leave the list empty rather than blocking the whole page.
      })
      .finally(() => setDoubtsLoading(false));
  };

  useEffect(() => {
    loadDoubts();
  }, []);

  const handleAskDoubt = async () => {
    if (!askSubject.trim() || !askQuestion.trim()) return;
    setIsPosting(true);
    try {
      await createDoubt(askSubject.trim(), askQuestion.trim());
      setAskSubject('');
      setAskQuestion('');
      setShowAskForm(false);
      loadDoubts();
    } catch {
      // Real error handling would surface a toast; kept minimal here to
      // match this page's existing lack of a toast provider.
    } finally {
      setIsPosting(false);
    }
  };

  const handleViewAnswers = async (doubtId: string) => {
    if (openDoubtId === doubtId) {
      setOpenDoubtId(null);
      return;
    }
    setOpenDoubtId(doubtId);
    try {
      const { answers } = await getDoubtDetail(doubtId);
      setOpenDoubtAnswers(answers);
    } catch {
      setOpenDoubtAnswers([]);
    }
  };

  const handlePostAnswer = async (doubtId: string) => {
    if (!answerDraft.trim()) return;
    setIsAnswering(true);
    try {
      const answer = await answerDoubt(doubtId, answerDraft.trim());
      setOpenDoubtAnswers((prev) => [...prev, answer]);
      setAnswerDraft('');
      loadDoubts();
    } catch {
      // See note above.
    } finally {
      setIsAnswering(false);
    }
  };

  const toggleSection = (section: string) => {
    setExpandedSection(expandedSection === section ? null : section);
  };

  const [studyCircles, setStudyCircles] = useState<RealStudyCircle[]>([]);
  const [circlesLoading, setCirclesLoading] = useState(true);
  const [circleActionId, setCircleActionId] = useState<string | null>(null);
  const [showCreateCircleForm, setShowCreateCircleForm] = useState(false);
  const [newCircleName, setNewCircleName] = useState('');
  const [newCircleExam, setNewCircleExam] = useState('');
  const [newCircleSubject, setNewCircleSubject] = useState('');
  const [newCirclePhase, setNewCirclePhase] = useState('');
  const [isCreatingCircle, setIsCreatingCircle] = useState(false);

  const loadCircles = () => {
    setCirclesLoading(true);
    getCircles()
      .then((res) => {
        setStudyCircles(res.circles);
        setActiveCircle(res.myCircleId);
      })
      .catch(() => {
        // Leave the list empty rather than blocking the page.
      })
      .finally(() => setCirclesLoading(false));
  };

  useEffect(() => {
    loadCircles();
  }, []);

  const handleJoinCircle = async (circleId: string) => {
    setCircleActionId(circleId);
    try {
      await joinCircle(circleId);
      loadCircles();
    } catch {
      // Real error handling would surface a toast; kept minimal here to
      // match this page's existing lack of a toast provider.
    } finally {
      setCircleActionId(null);
    }
  };

  const handleLeaveCircle = async (circleId: string) => {
    setCircleActionId(circleId);
    try {
      await leaveCircle(circleId);
      loadCircles();
    } catch {
      // See note above.
    } finally {
      setCircleActionId(null);
    }
  };

  const handleCreateCircle = async () => {
    if (!newCircleName.trim() || !newCircleExam.trim() || !newCircleSubject.trim() || !newCirclePhase.trim()) return;
    setIsCreatingCircle(true);
    try {
      await createCircle(newCircleName.trim(), newCircleExam.trim(), newCircleSubject.trim(), newCirclePhase.trim());
      setNewCircleName('');
      setNewCircleExam('');
      setNewCircleSubject('');
      setNewCirclePhase('');
      setShowCreateCircleForm(false);
      loadCircles();
    } catch {
      // See note above.
    } finally {
      setIsCreatingCircle(false);
    }
  };
  const [strategyPosts, setStrategyPosts] = useState<RealStrategyPost[]>([]);
  const [strategyLoading, setStrategyLoading] = useState(true);
  const [showCreatePostForm, setShowCreatePostForm] = useState(false);
  const [newPostTitle, setNewPostTitle] = useState('');
  const [newPostBody, setNewPostBody] = useState('');
  const [newPostImprovement, setNewPostImprovement] = useState('');
  const [newPostSubject, setNewPostSubject] = useState('');
  const [newPostTopics, setNewPostTopics] = useState('');
  const [isCreatingPost, setIsCreatingPost] = useState(false);
  const [openPost, setOpenPost] = useState<RealStrategyPostDetail | null>(null);
  const [isLoadingPost, setIsLoadingPost] = useState(false);

  const loadStrategyPosts = () => {
    setStrategyLoading(true);
    getStrategyPosts()
      .then(setStrategyPosts)
      .catch(() => {
        // Leave the list empty rather than blocking the page.
      })
      .finally(() => setStrategyLoading(false));
  };

  useEffect(() => {
    loadStrategyPosts();
  }, []);

  const handleCreatePost = async () => {
    if (!newPostTitle.trim() || !newPostBody.trim() || !newPostImprovement.trim()) return;
    setIsCreatingPost(true);
    try {
      const topics = newPostTopics.split(',').map((t) => t.trim()).filter(Boolean);
      await createStrategyPost(newPostTitle.trim(), newPostBody.trim(), newPostImprovement.trim(), topics, newPostSubject.trim());
      setNewPostTitle('');
      setNewPostBody('');
      setNewPostImprovement('');
      setNewPostSubject('');
      setNewPostTopics('');
      setShowCreatePostForm(false);
      loadStrategyPosts();
    } catch {
      // Real error handling would surface a toast; kept minimal here to
      // match this page's existing lack of a toast provider.
    } finally {
      setIsCreatingPost(false);
    }
  };

  const handleReadStrategy = async (id: string) => {
    setIsLoadingPost(true);
    try {
      const post = await getStrategyPostDetail(id);
      setOpenPost(post);
    } catch {
      setOpenPost(null);
    } finally {
      setIsLoadingPost(false);
    }
  };

  const handleDeletePost = async (id: string) => {
    try {
      await deleteStrategyPost(id);
      setOpenPost(null);
      loadStrategyPosts();
    } catch {
      // See note above.
    }
  };

  // Recent Doubts, Study Circles, and Strategy Posts are now all real
  // (see PHASE20/21/22_NOTES.md). Challenges and Peer Insights remain
  // deferred — each needs a real product decision (authoring workflow,
  // or a real population size to be statistically meaningful) first.

  const SectionHeader = ({ 
    title, 
    icon: Icon, 
    sectionKey, 
    description 
  }: SectionHeaderProps) => (
    <button
      onClick={() => toggleSection(sectionKey)}
      className="w-full flex items-center justify-between p-4 border-2 border-slate-200 hover:border-slate-300 transition-colors bg-white"
    >
      <div className="flex items-center gap-3">
        <Icon className="w-5 h-5 text-slate-700" />
        <div className="text-left">
          <div className="text-sm font-bold text-slate-900 uppercase tracking-wide">
            {title}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">
            {description}
          </div>
        </div>
      </div>
      {expandedSection === sectionKey ? (
        <ChevronUp className="w-5 h-5 text-slate-600" />
      ) : (
        <ChevronDown className="w-5 h-5 text-slate-600" />
      )}
    </button>
  );

  return (
    <div className="h-full overflow-y-auto bg-slate-50">
      <div className="max-w-5xl mx-auto">
        {/* Page Header */}
        <div className="mb-8">
          <div className="flex items-center gap-2 mb-3">
            <Users className="w-6 h-6" style={{ color: '#5B5F8D' }} />
            <h1 className="text-2xl font-bold text-slate-900">Community</h1>
          </div>
          <p className="text-sm text-slate-600 max-w-2xl">
            Purposeful exposure to peer learning. Not social media. No infinite scroll. Only insight.
          </p>
        </div>

        {/* Safety Banner */}
        <div className="mb-6 p-4 bg-slate-100 border-l-4 border-slate-800">
          <div className="text-xs font-semibold text-slate-900 mb-1 uppercase tracking-wide">
            Community Rules
          </div>
          <div className="text-xs text-slate-700">
            One active study circle • One doubt per day • No free chat • Moderated content only
          </div>
        </div>

        <div className="space-y-4">
          {/* Study Circles Section */}
          <div>
            <SectionHeader
              title="Study Circles"
              icon={Users}
              sectionKey="circles"
              description="Small, focused groups (5–12 students)"
            />
            
            {expandedSection === 'circles' && (
              <div className="border-2 border-t-0 border-slate-200 p-6 bg-white">
                {activeCircle && (
                  <div className="mb-4 p-3 bg-amber-50 border-l-4 border-amber-600">
                    <div className="text-xs font-semibold text-amber-900">
                      You have 1 active circle. Leave it to join another.
                    </div>
                  </div>
                )}

                {!showCreateCircleForm ? (
                  <button
                    onClick={() => setShowCreateCircleForm(true)}
                    className="w-full mb-4 p-3 border-2 border-dashed border-slate-300 hover:border-slate-400 transition-colors text-xs font-semibold text-slate-600"
                  >
                    + Start a New Circle
                  </button>
                ) : (
                  <div className="mb-4 p-4 border-2 border-slate-300 bg-slate-50 space-y-2">
                    <input
                      type="text"
                      value={newCircleName}
                      onChange={(e) => setNewCircleName(e.target.value)}
                      placeholder="Circle name (e.g. JEE Physics Focus)"
                      className="w-full px-3 py-2 border border-slate-300 text-sm"
                    />
                    <div className="grid grid-cols-3 gap-2">
                      <input
                        type="text"
                        value={newCircleExam}
                        onChange={(e) => setNewCircleExam(e.target.value)}
                        placeholder="Exam"
                        className="px-3 py-2 border border-slate-300 text-sm"
                      />
                      <input
                        type="text"
                        value={newCircleSubject}
                        onChange={(e) => setNewCircleSubject(e.target.value)}
                        placeholder="Subject"
                        className="px-3 py-2 border border-slate-300 text-sm"
                      />
                      <input
                        type="text"
                        value={newCirclePhase}
                        onChange={(e) => setNewCirclePhase(e.target.value)}
                        placeholder="Phase (e.g. Revision)"
                        className="px-3 py-2 border border-slate-300 text-sm"
                      />
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={handleCreateCircle}
                        disabled={isCreatingCircle}
                        className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold uppercase tracking-wide transition-colors disabled:opacity-50"
                      >
                        {isCreatingCircle ? 'Creating…' : 'Create Circle'}
                      </button>
                      <button
                        onClick={() => setShowCreateCircleForm(false)}
                        className="px-4 py-2 border border-slate-300 text-xs font-bold uppercase tracking-wide transition-colors"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {circlesLoading && <p className="text-xs text-slate-400">Loading circles…</p>}
                {!circlesLoading && studyCircles.length === 0 && (
                  <p className="text-xs text-slate-400">No circles yet — start the first one.</p>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {studyCircles.map((circle) => (
                    <div
                      key={circle.id}
                      className={`p-4 border-2 transition-all ${
                        activeCircle === circle.id
                          ? 'border-slate-800 bg-slate-50'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="mb-3">
                        <div className="text-sm font-bold text-slate-900 mb-1">
                          {circle.name}
                        </div>
                        <div className="flex items-center gap-2 text-xs text-slate-500">
                          <span>{circle.exam}</span>
                          <span>•</span>
                          <span>{circle.subject}</span>
                          <span>•</span>
                          <span>{circle.memberCount} members</span>
                        </div>
                      </div>

                      <div className="space-y-2 mb-3">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-600">Active This Week</span>
                          <span className="font-bold text-slate-900">
                            {circle.activeMembersThisWeek}/{circle.memberCount} members
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-600">Phase</span>
                          <span className="font-bold text-slate-900">
                            {circle.phase}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-600">Last Active</span>
                          <span className="font-bold text-slate-900">
                            {new Date(circle.lastActivityAt).toLocaleDateString()}
                          </span>
                        </div>
                      </div>

                      <div className="mb-3">
                        <div className="text-xs text-slate-600 mb-1">Current Focus:</div>
                        <div className="flex flex-wrap gap-1">
                          {circle.currentFocus.length === 0 && (
                            <span className="text-xs text-slate-400">Not enough data yet</span>
                          )}
                          {circle.currentFocus.map((topic, idx) => (
                            <span
                              key={idx}
                              className="text-xs px-2 py-1 bg-slate-100 text-slate-700 border border-slate-200"
                            >
                              {topic}
                            </span>
                          ))}
                        </div>
                      </div>

                      {activeCircle === circle.id ? (
                        <button
                          onClick={() => handleLeaveCircle(circle.id)}
                          disabled={circleActionId === circle.id}
                          className="w-full px-4 py-2 bg-slate-800 hover:bg-red-700 text-white text-xs font-bold uppercase tracking-wide flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
                        >
                          <Check className="w-4 h-4" />
                          {circleActionId === circle.id ? 'Leaving…' : 'Active — Click to Leave'}
                        </button>
                      ) : (
                        <button
                          onClick={() => handleJoinCircle(circle.id)}
                          disabled={!!activeCircle || circleActionId === circle.id}
                          className={`w-full px-4 py-2 text-xs font-bold uppercase tracking-wide transition-colors ${
                            activeCircle
                              ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                              : 'bg-slate-800 hover:bg-slate-900 text-white'
                          }`}
                        >
                          {circleActionId === circle.id ? 'Joining…' : 'Join Circle'}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Strategy Boards Section */}
          <div>
            <SectionHeader
              title="Strategy Boards"
              icon={BookOpen}
              sectionKey="strategy"
              description="Peer-submitted strategy write-ups"
            />
            
            {expandedSection === 'strategy' && (
              <div className="border-2 border-t-0 border-slate-200 p-6 bg-white">
                {!showCreatePostForm ? (
                  <button
                    onClick={() => setShowCreatePostForm(true)}
                    className="w-full mb-4 p-3 border-2 border-dashed border-slate-300 hover:border-slate-400 transition-colors text-xs font-semibold text-slate-600"
                  >
                    + Share Your Strategy
                  </button>
                ) : (
                  <div className="mb-4 p-4 border-2 border-slate-300 bg-slate-50 space-y-2">
                    <input
                      type="text"
                      value={newPostTitle}
                      onChange={(e) => setNewPostTitle(e.target.value)}
                      placeholder="Title (e.g. How I improved my Physics scores)"
                      className="w-full px-3 py-2 border border-slate-300 text-sm"
                    />
                    <textarea
                      value={newPostBody}
                      onChange={(e) => setNewPostBody(e.target.value)}
                      placeholder="What did you actually do? Write the full strategy…"
                      rows={4}
                      className="w-full px-3 py-2 border border-slate-300 text-sm"
                    />
                    <div className="grid grid-cols-3 gap-2">
                      <input
                        type="text"
                        value={newPostImprovement}
                        onChange={(e) => setNewPostImprovement(e.target.value)}
                        placeholder="Result (e.g. +48 marks)"
                        className="px-3 py-2 border border-slate-300 text-sm"
                      />
                      <input
                        type="text"
                        value={newPostSubject}
                        onChange={(e) => setNewPostSubject(e.target.value)}
                        placeholder="Subject (e.g. Physics)"
                        className="px-3 py-2 border border-slate-300 text-sm"
                      />
                      <input
                        type="text"
                        value={newPostTopics}
                        onChange={(e) => setNewPostTopics(e.target.value)}
                        placeholder="Tags, comma-separated"
                        className="px-3 py-2 border border-slate-300 text-sm"
                      />
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={handleCreatePost}
                        disabled={isCreatingPost || !newPostTitle.trim() || !newPostBody.trim() || !newPostImprovement.trim()}
                        className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold uppercase tracking-wide transition-colors disabled:opacity-50"
                      >
                        {isCreatingPost ? 'Posting…' : 'Post Strategy'}
                      </button>
                      <button
                        onClick={() => setShowCreatePostForm(false)}
                        className="px-4 py-2 border border-slate-300 text-xs font-bold uppercase tracking-wide transition-colors"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {strategyLoading && <p className="text-xs text-slate-400">Loading strategy posts…</p>}
                {!strategyLoading && strategyPosts.length === 0 && (
                  <p className="text-xs text-slate-400">No strategy posts yet — share the first one.</p>
                )}

                <div className="space-y-3">
                  {strategyPosts.map((post) => (
                    <div
                      key={post.id}
                      className="p-4 border-2 border-slate-200 hover:border-slate-300 transition-all"
                    >
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <h3 className="text-sm font-bold text-slate-900">
                              {post.title}
                            </h3>
                            {post.verified && (
                              <div
                                className="w-4 h-4 rounded-full bg-emerald-600 flex items-center justify-center"
                                title="Matches this student's current real performance trend"
                              >
                                <Check className="w-3 h-3 text-white" />
                              </div>
                            )}
                          </div>
                          <div className="flex items-center gap-2 text-xs text-slate-500">
                            <span>{post.author}</span>
                            <span>•</span>
                            <span className="text-emerald-600 font-semibold">
                              {post.improvement}
                            </span>
                            <span>•</span>
                            <span>{post.readTime} read</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1 mb-3">
                        {post.topics.map((topic, idx) => (
                          <span
                            key={idx}
                            className="text-xs px-2 py-1 bg-slate-100 text-slate-700 border border-slate-200"
                          >
                            {topic}
                          </span>
                        ))}
                      </div>

                      <div className="flex gap-2">
                        <button
                          onClick={() => handleReadStrategy(post.id)}
                          disabled={isLoadingPost}
                          className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold uppercase tracking-wide transition-colors disabled:opacity-50"
                        >
                          Read Strategy
                        </button>
                        {post.isMine && (
                          <button
                            onClick={() => handleDeletePost(post.id)}
                            className="px-4 py-2 border border-red-300 text-red-700 hover:bg-red-50 text-xs font-bold uppercase tracking-wide transition-colors"
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {openPost && (
            <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50 p-4" onClick={() => setOpenPost(null)}>
              <div className="bg-white max-w-2xl w-full max-h-[80vh] overflow-y-auto p-6" onClick={(e) => e.stopPropagation()}>
                <div className="flex items-center gap-2 mb-2">
                  <h2 className="text-lg font-bold text-slate-900">{openPost.title}</h2>
                  {openPost.verified && (
                    <div
                      className="w-4 h-4 rounded-full bg-emerald-600 flex items-center justify-center"
                      title="Matches this student's current real performance trend"
                    >
                      <Check className="w-3 h-3 text-white" />
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-500 mb-4">
                  <span>{openPost.author}</span>
                  <span>•</span>
                  <span className="text-emerald-600 font-semibold">{openPost.improvement}</span>
                  <span>•</span>
                  <span>{openPost.readTime} read</span>
                </div>
                <div className="text-sm text-slate-700 whitespace-pre-wrap mb-4">{openPost.body}</div>
                <div className="flex flex-wrap gap-1 mb-4">
                  {openPost.topics.map((topic, idx) => (
                    <span key={idx} className="text-xs px-2 py-1 bg-slate-100 text-slate-700 border border-slate-200">
                      {topic}
                    </span>
                  ))}
                </div>
                <button
                  onClick={() => setOpenPost(null)}
                  className="px-4 py-2 border border-slate-300 text-xs font-bold uppercase tracking-wide transition-colors"
                >
                  Close
                </button>
              </div>
            </div>
          )}

          {/* Doubt Exchange Section */}
          <div>
            <SectionHeader
              title="Doubt Exchange"
              icon={HelpCircle}
              sectionKey="doubts"
              description="Peer doubt resolution, one post per day"
            />
            
            {expandedSection === 'doubts' && (
              <div className="border-2 border-t-0 border-slate-200 p-6 bg-white">
                {hasPostedDoubtToday && !showAskForm && (
                  <div className="mb-4 p-3 bg-amber-50 border-l-4 border-amber-600">
                    <div className="text-xs font-semibold text-amber-900">
                      Daily limit reached. You can post another doubt tomorrow.
                    </div>
                  </div>
                )}

                {!hasPostedDoubtToday && !showAskForm && (
                  <button
                    onClick={() => setShowAskForm(true)}
                    className="w-full mb-4 p-4 border-2 border-dashed border-slate-300 hover:border-slate-400 transition-colors cursor-pointer text-center"
                  >
                    <HelpCircle className="w-6 h-6 text-slate-400 mx-auto mb-2" />
                    <div className="text-xs font-semibold text-slate-900 mb-1">
                      Post a Doubt
                    </div>
                    <div className="text-xs text-slate-500 mb-3">
                      1 doubt per day • Visible to peers in your institution
                    </div>
                    <span className="inline-block px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold uppercase tracking-wide transition-colors">
                      Ask Doubt
                    </span>
                  </button>
                )}

                {showAskForm && (
                  <div className="mb-4 p-4 border-2 border-slate-300 bg-slate-50 space-y-3">
                    <input
                      type="text"
                      value={askSubject}
                      onChange={(e) => setAskSubject(e.target.value)}
                      placeholder="Subject (e.g. Mathematics)"
                      className="w-full px-3 py-2 border border-slate-300 text-sm"
                    />
                    <textarea
                      value={askQuestion}
                      onChange={(e) => setAskQuestion(e.target.value)}
                      placeholder="What's your doubt?"
                      rows={3}
                      className="w-full px-3 py-2 border border-slate-300 text-sm"
                    />
                    <div className="flex gap-2">
                      <button
                        onClick={handleAskDoubt}
                        disabled={isPosting || !askSubject.trim() || !askQuestion.trim()}
                        className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold uppercase tracking-wide transition-colors disabled:opacity-50"
                      >
                        {isPosting ? 'Posting…' : 'Post Doubt'}
                      </button>
                      <button
                        onClick={() => { setShowAskForm(false); setAskSubject(''); setAskQuestion(''); }}
                        className="px-4 py-2 border border-slate-300 text-xs font-bold uppercase tracking-wide transition-colors"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                <div className="space-y-3">
                  <div className="text-xs font-semibold text-slate-600 uppercase tracking-wide mb-2">
                    Recent Doubts
                  </div>
                  {doubtsLoading && (
                    <p className="text-xs text-slate-400">Loading doubts…</p>
                  )}
                  {!doubtsLoading && doubts.length === 0 && (
                    <p className="text-xs text-slate-400">No doubts posted yet — be the first to ask.</p>
                  )}
                  {doubts.map((doubt) => (
                    <div
                      key={doubt.id}
                      className="p-4 border-2 border-slate-200 hover:border-slate-300 transition-all"
                    >
                      <div className="mb-2">
                        <div className="text-sm font-semibold text-slate-900 mb-1">
                          {doubt.question}
                        </div>
                        <div className="flex items-center gap-2 text-xs text-slate-500">
                          <span className="px-2 py-0.5 bg-slate-100 border border-slate-200">
                            {doubt.subjectName}
                          </span>
                          <span>•</span>
                          <span>{doubt.similarDoubts} other doubts in this subject</span>
                          <span>•</span>
                          <span
                            className={
                              doubt.status === 'answered'
                                ? 'text-emerald-600 font-semibold'
                                : 'text-amber-600 font-semibold'
                            }
                          >
                            {doubt.answerCount} {doubt.answerCount === 1 ? 'answer' : 'answers'}
                          </span>
                        </div>
                      </div>

                      <button
                        onClick={() => handleViewAnswers(doubt.id)}
                        className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold uppercase tracking-wide transition-colors"
                      >
                        {openDoubtId === doubt.id ? 'Hide Answers' : 'View Answers'}
                      </button>

                      {openDoubtId === doubt.id && (
                        <div className="mt-3 pt-3 border-t border-slate-200 space-y-2">
                          {openDoubtAnswers.length === 0 && (
                            <p className="text-xs text-slate-400">No answers yet — be the first to help.</p>
                          )}
                          {openDoubtAnswers.map((a) => (
                            <div key={a.id} className="p-3 bg-slate-50 border border-slate-200">
                              <div className="text-xs text-slate-900 mb-1">{a.answerText}</div>
                              <div className="text-[11px] text-slate-500">
                                {a.authorName} {a.authorRole === 'faculty' ? '(Faculty)' : ''}
                              </div>
                            </div>
                          ))}
                          <div className="flex gap-2 pt-1">
                            <input
                              type="text"
                              value={answerDraft}
                              onChange={(e) => setAnswerDraft(e.target.value)}
                              placeholder="Write an answer…"
                              className="flex-1 px-3 py-1.5 border border-slate-300 text-xs"
                            />
                            <button
                              onClick={() => handlePostAnswer(doubt.id)}
                              disabled={isAnswering || !answerDraft.trim()}
                              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold uppercase tracking-wide transition-colors disabled:opacity-50"
                            >
                              Post
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer Note */}
        <div className="mt-8 p-4 bg-white border-2 border-slate-200">
          <div className="text-xs text-slate-600 text-center">
            This is not social media. These features auto-hide during Focus Mode.
          </div>
        </div>
      </div>
    </div>
  );
}