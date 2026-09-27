import { useState, useEffect, useMemo } from 'react';
import { ArrowLeft, ChevronRight, TrendingUp, Clock, Target, Zap, AlertTriangle, Lightbulb, CheckCircle, Circle, AlertCircle, Calculator, GitCompare, Layers, Brain, X } from 'lucide-react';
import { CareerAssessmentSystem } from '../career/CareerAssessmentSystem';
import { getCareerFit, getCareerInsight, SKILL_LABELS, type CareerFit, type CareerSkillMatch, type FitEvidence } from '../../services/careerService';
import { getMyStudentSummary } from '../../services/subjectService';
import { getRealSubjects } from '../../services/subjectService';
import { CAREER_CATALOGS, type CareerReference } from '../../data/careerCatalogs';
import { useInstitutionProfile } from '../../../services/institutionProfile';

type Level = 1 | 2 | 3 | 4;
type DepthMode = 1 | 2 | 3 | 4;
type CareerSortBy = 'match' | 'difficulty' | 'competition';

const CAREER_SORT_OPTIONS: CareerSortBy[] = ['match', 'difficulty', 'competition'];

const isCareerSortBy = (value: string): value is CareerSortBy => {
  return CAREER_SORT_OPTIONS.includes(value as CareerSortBy);
};

/** Signals under this are flagged as areas to work on. */
const WEAK_SIGNAL_BELOW = 70;

// A catalogue path (general reference content) merged with the student's
// own fit from the server. Without a fit there are no personal numbers.
type CareerPath = CareerReference & {
  hasFit: boolean;
  /** 0 when there's no fit (only shown when hasFit). */
  aiMatchConfidence: number;
  /** The student's signals that have data (null ones left out). */
  skillMatch: Partial<Record<keyof CareerSkillMatch, number>>;
  weakSkills: string[];
  aiInsight: string;
  basedOn: FitEvidence[];
};

// LocalStorage key for depth preferences
const DEPTH_PREFERENCE_KEY = 'futureIntelligence_depthPreferences';

export function FutureIntelligencePage() {
  const [currentLevel, setCurrentLevel] = useState<Level>(1);
  const [selectedPath, setSelectedPath] = useState<CareerPath | null>(null);
  const [depthMode, setDepthMode] = useState<DepthMode>(1);
  const [dailyHours, setDailyHours] = useState(6);
  const [showAssessment, setShowAssessment] = useState(false);

  const [compareMode, setCompareMode] = useState(false);
  const [selectedForComparison, setSelectedForComparison] = useState<string[]>([]);
  const [filterDifficulty, setFilterDifficulty] = useState<number | null>(null);
  const [sortBy, setSortBy] = useState<CareerSortBy>('match');
  const [showComparison, setShowComparison] = useState(false);
  const { template } = useInstitutionProfile().profile;
  const catalog = CAREER_CATALOGS[template.careerCatalog] ?? CAREER_CATALOGS.skills;

  // Animation state
  const [isTransitioning, setIsTransitioning] = useState(false);

  const [realUserData, setRealUserData] = useState<{
    /** Average practice mastery; null until any subject has been practised. */
    currentReadiness: number | null;
    currentPace: number | null;
  } | null>(null);
  const [fitsError, setFitsError] = useState<string | null>(null);
  const [careerFits, setCareerFits] = useState<Record<string, CareerFit>>({});
  const [careerInsights, setCareerInsights] = useState<Record<string, string>>({});
  const [insightsLoading, setInsightsLoading] = useState(true);
  const [insightStatus, setInsightStatus] = useState<Record<string, 'loading' | string>>({});

  // AI insight for one path, only when the student asks (each is a paid,
  // rate-limited request).
  const requestInsight = async (pathId: string) => {
    setInsightStatus((prev) => ({ ...prev, [pathId]: 'loading' }));
    try {
      const insight = await getCareerInsight(pathId);
      setCareerInsights((prev) => ({ ...prev, [pathId]: insight }));
      setInsightStatus((prev) => { const next = { ...prev }; delete next[pathId]; return next; });
    } catch (err) {
      setInsightStatus((prev) => ({ ...prev, [pathId]: err instanceof Error ? err.message : 'AI insight is not available right now.' }));
    }
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [summary, subjects, fitResult] = await Promise.allSettled([
        getMyStudentSummary(),
        getRealSubjects(),
        getCareerFit(),
      ]);
      if (cancelled) return;

      const practised = subjects.status === 'fulfilled' ? subjects.value.filter((x) => x.mastery > 0) : [];
      setRealUserData({
        currentReadiness: practised.length ? Math.round(practised.reduce((sum, x) => sum + x.mastery, 0) / practised.length) : null,
        currentPace: summary.status === 'fulfilled' && typeof summary.value.recentAccuracy === 'number' ? summary.value.recentAccuracy : null,
      });

      if (fitResult.status === 'fulfilled') {
        const fitMap: Record<string, CareerFit> = {};
        fitResult.value.fits.forEach((fit) => { fitMap[fit.careerId] = fit; });
        setCareerFits(fitMap);
        setFitsError(null);
      } else {
        setFitsError("Couldn't load how these paths fit your results. The paths below are general guidance only.");
      }
      setInsightsLoading(false);
    })();
    return () => { cancelled = true; };
  }, []);

  // The institution's catalogue merged with the student's real fit from the
  // server. Reference content (routes, stages, outcomes) is about the path;
  // every personal number comes from the fit and is absent without one.
  const mergedCareerPaths = useMemo<CareerPath[]>(
    () =>
      catalog.map((path) => {
        const fit = careerFits[path.id];
        const skillMatch: CareerPath['skillMatch'] = {};
        if (fit) {
          for (const [key, value] of Object.entries(fit.skillMatch) as [keyof CareerSkillMatch, number | null][]) {
            if (typeof value === 'number') skillMatch[key] = value;
          }
        }
        const weakSkills = (Object.entries(skillMatch) as [keyof CareerSkillMatch, number][])
          .filter(([, v]) => v < WEAK_SIGNAL_BELOW)
          .sort((a, b) => a[1] - b[1])
          .map(([k]) => SKILL_LABELS[k]);
        const basedOn = fit?.basedOn ?? [];
        return {
          ...path,
          hasFit: !!fit,
          aiMatchConfidence: fit?.matchPercentage ?? 0,
          skillMatch,
          weakSkills,
          basedOn,
          aiInsight: careerInsights[path.id] ?? (fit
            ? `Your match is ${fit.matchPercentage}%, from your results in ${basedOn.slice(0, 3).map((b) => b.subject).join(', ')}.`
            : `No results yet in the subjects this path relies on (${path.subjectAlignment.map((a) => a.subject).slice(0, 2).join(', ')}).`),
        };
      }),
    [catalog, careerFits, careerInsights]
  );

  const userData = realUserData ?? { currentReadiness: null, currentPace: null };

  // Load saved depth preference for this path
  useEffect(() => {
    if (selectedPath) {
      const saved = localStorage.getItem(DEPTH_PREFERENCE_KEY);
      if (saved) {
        try {
          const preferences = JSON.parse(saved);
          if (preferences[selectedPath.id]) {
            setDepthMode(preferences[selectedPath.id]);
          }
        } catch (e) {
          // Ignore parse errors
        }
      }
    }
  }, [selectedPath]);

  // Save depth preference when changed
  const handleDepthModeChange = (newMode: DepthMode) => {
    setIsTransitioning(true);

    setTimeout(() => {
      setDepthMode(newMode);
      setIsTransitioning(false);

      // Save preference
      if (selectedPath) {
        const saved = localStorage.getItem(DEPTH_PREFERENCE_KEY);
        const preferences = saved ? JSON.parse(saved) : {};
        preferences[selectedPath.id] = newMode;
        localStorage.setItem(DEPTH_PREFERENCE_KEY, JSON.stringify(preferences));
      }
    }, 200);
  };

  const handlePathSelect = (path: CareerPath, targetDepth: DepthMode = 1) => {
    setSelectedPath(path);
    setCurrentLevel(2);

    // Check if there's a saved preference
    const saved = localStorage.getItem(DEPTH_PREFERENCE_KEY);
    if (saved) {
      try {
        const preferences = JSON.parse(saved);
        setDepthMode(preferences[path.id] || targetDepth);
      } catch (e) {
        setDepthMode(targetDepth);
      }
    } else {
      setDepthMode(targetDepth);
    }
  };

  const handleBackToLevel1 = () => {
    setCurrentLevel(1);
    setSelectedPath(null);
    setDepthMode(1);
    setCompareMode(false);
    setSelectedForComparison([]);
  };

  // Illustrative planning heuristic, not a validated formula — compares
  // against a generic reference baseline rather than a fabricated
  // "your current daily hours" data point we have no real way to track.

  const toggleCompareSelection = (pathId: string) => {
    if (selectedForComparison.includes(pathId)) {
      setSelectedForComparison(selectedForComparison.filter(id => id !== pathId));
    } else if (selectedForComparison.length < 3) {
      setSelectedForComparison([...selectedForComparison, pathId]);
    }
  };

  const filteredAndSortedPaths = mergedCareerPaths
    .filter((path) => !filterDifficulty || path.difficulty <= filterDifficulty)
    .sort((a, b) => {
      // Paths with a real fit first (by match); the rest keep catalogue order.
      if (sortBy === 'match') return (b.hasFit ? b.aiMatchConfidence : -1) - (a.hasFit ? a.aiMatchConfidence : -1);
      if (sortBy === 'difficulty') return a.difficulty - b.difficulty;
      if (sortBy === 'competition') return a.competitionIntensity - b.competitionIntensity;
      return 0;
    });
  const comparedPaths = mergedCareerPaths.filter((p) => selectedForComparison.includes(p.id));

  const getDifficultyLabel = (difficulty: number) => {
    if (difficulty <= 3) return { label: 'Easy', color: '#059669' };
    if (difficulty <= 6) return { label: 'Moderate', color: '#3B82F6' };
    if (difficulty <= 8) return { label: 'Hard', color: '#F59E0B' };
    return { label: 'Very Hard', color: '#EF4444' };
  };

  const getMatchColor = (confidence: number) => {
    if (confidence >= 75) return 'var(--accent-primary)';
    if (confidence >= 60) return '#3B82F6';
    if (confidence >= 45) return '#F59E0B';
    return '#EF4444';
  };

  const getAIPersonality = (mode: DepthMode) => {
    switch (mode) {
      case 1:
        return 'Explorer Guide';
      case 2:
        return 'Analyst';
      case 3:
        return 'Strategic Coach';
      case 4:
        return 'Precision Advisor';
      default:
        return 'Guide';
    }
  };

  const getAIMessage = (path: CareerPath, mode: DepthMode) => {
    switch (mode) {
      case 1:
        return `${path.title} path focuses on ${path.topSkills[0].toLowerCase()} and ${path.topSkills[1].toLowerCase()}. This journey spans ${path.timeline} with clear milestones.`;
      case 2:
        if (!path.hasFit) return 'Take a few tests to measure how your skills compare with what this path needs.';
        return `Your results in the subjects this path relies on average ${path.aiMatchConfidence}%.${path.weakSkills.length ? ` Focus area: ${path.weakSkills[0].toLowerCase()}.` : ''}`;
      case 3:
        return `Typical effort for this path: ${path.dailyEffort}. A steady daily routine you can keep matters more than occasional long days.`;
      case 4:
        if (!path.hasFit) return 'Skill gaps appear here once you have test results.';
        return path.weakSkills.length
          ? `${path.weakSkills.length} signal${path.weakSkills.length === 1 ? '' : 's'} below ${WEAK_SIGNAL_BELOW}%. Start with ${path.weakSkills[0].toLowerCase()}.`
          : `Nothing is below ${WEAK_SIGNAL_BELOW}% for this path right now — keep your current routine.`;
      default:
        return path.aiInsight;
    }
  };

  const depthModes = [
    { id: 1, label: 'Overview', icon: Circle, tooltip: 'Simple high-level view' },
    { id: 2, label: 'Structured Plan', icon: Layers, tooltip: 'Understand requirements' },
    { id: 3, label: 'Strategic Roadmap', icon: Target, tooltip: 'Plan realistically' },
    { id: 4, label: 'Expert Intelligence', icon: Brain, tooltip: 'Advanced planning tools' },
  ];

  // Show assessment if requested
  if (showAssessment) {
    return (
      <CareerAssessmentSystem
        onClose={() => setShowAssessment(false)}
        onOpenPath={(pathId) => {
          const path = mergedCareerPaths.find((p) => p.id === pathId);
          setShowAssessment(false);
          if (path) handlePathSelect(path, 1);
        }}
      />
    );
  }

  return (
    <div style={{ background: 'var(--bg-secondary)' }}>
      <div className="max-w-[1600px] mx-auto">
        {/* LEVEL 1: GRID VIEW */}
        {currentLevel === 1 && (
          <div>
            {/* Top Bar */}
            <div
              className="px-4 md:px-6 py-4 mb-4 md:mb-6"
              style={{
                background: 'var(--bg-card)',
                border: '1px solid var(--border-soft)',
              }}
            >
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-4">
                <div>
                  <h1 className="text-xl md:text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
                    {template.labels.careerPlanner}
                  </h1>
                  <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                    Paths that suit your {template.terms.student.toLowerCase()} stage. Match scores come only from your own results.
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                  <button
                    onClick={() => setShowAssessment(true)}
                    className="px-4 md:px-5 py-2.5 text-xs md:text-sm font-bold uppercase tracking-wide transition-all duration-200 flex items-center justify-center gap-2"
                    style={{
                      background: 'linear-gradient(135deg, var(--accent-primary) 0%, var(--accent-hover) 100%)',
                      color: '#ffffff',
                      boxShadow: '0 2px 8px rgba(91, 95, 141, 0.3)',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.transform = 'translateY(-2px)';
                      e.currentTarget.style.boxShadow = '0 4px 12px rgba(91, 95, 141, 0.4)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.transform = 'translateY(0)';
                      e.currentTarget.style.boxShadow = '0 2px 8px rgba(91, 95, 141, 0.3)';
                    }}
                  >
                    <Brain className="w-4 h-4" />
                    <span className="hidden sm:inline">Take Career Assessment</span>
                    <span className="sm:hidden">Take Assessment</span>
                  </button>

                  <button
                    onClick={() => {
                      setCompareMode(!compareMode);
                      setSelectedForComparison([]);
                      setShowComparison(false);
                    }}
                    className="px-4 py-2 text-xs font-bold uppercase tracking-wide transition-all duration-200 flex items-center justify-center gap-2"
                    style={{
                      background: compareMode ? 'var(--accent-primary)' : 'transparent',
                      color: compareMode ? '#ffffff' : 'var(--accent-primary)',
                      border: '1px solid var(--accent-primary)',
                    }}
                  >
                    <GitCompare className="w-4 h-4" />
                    {compareMode ? 'Exit Compare' : 'Compare Paths'}
                  </button>
                </div>
              </div>

              {/* Filters */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 sm:gap-4 flex-wrap">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold whitespace-nowrap" style={{ color: 'var(--text-secondary)' }}>Sort:</span>
                  <select
                    value={sortBy}
                    onChange={(e) => {
                      if (isCareerSortBy(e.target.value)) {
                        setSortBy(e.target.value);
                      }
                    }}
                    className="flex-1 sm:flex-initial px-3 py-1.5 text-xs font-semibold"
                    style={{
                      background: 'var(--bg-secondary)',
                      color: 'var(--text-primary)',
                      border: '1px solid var(--border-soft)',
                    }}
                  >
                    <option value="match">Best Match</option>
                    <option value="difficulty">Difficulty</option>
                    <option value="competition">Competition</option>
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold whitespace-nowrap" style={{ color: 'var(--text-secondary)' }}>Max Difficulty:</span>
                  <select
                    value={filterDifficulty || ''}
                    onChange={(e) => setFilterDifficulty(e.target.value ? Number(e.target.value) : null)}
                    className="flex-1 sm:flex-initial px-3 py-1.5 text-xs font-semibold"
                    style={{
                      background: 'var(--bg-secondary)',
                      color: 'var(--text-primary)',
                      border: '1px solid var(--border-soft)',
                    }}
                  >
                    <option value="">All Levels</option>
                    <option value="5">Easy (≤5)</option>
                    <option value="7">Moderate (≤7)</option>
                    <option value="10">All</option>
                  </select>
                </div>

                <div className="sm:ml-auto text-xs text-center sm:text-left" style={{ color: 'var(--text-tertiary)' }}>
                  {filteredAndSortedPaths.length} paths
                </div>
              </div>

              {compareMode && (
                <div
                  className="mt-4 p-3 flex items-center justify-between"
                  style={{
                    background: 'var(--accent-soft)',
                    border: '1px solid var(--accent-border)',
                  }}
                >
                  <div className="flex items-center gap-2">
                    <Lightbulb className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
                    <span className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                      Select up to 3 paths to compare
                    </span>
                  </div>
                  {selectedForComparison.length >= 2 && (
                    <button
                      onClick={() => setShowComparison(true)}
                      className="px-3 py-1.5 text-xs font-bold uppercase"
                      style={{
                        background: 'var(--accent-primary)',
                        color: '#ffffff',
                      }}
                    >
                      View Comparison ({selectedForComparison.length})
                    </button>
                  )}
                </div>
              )}

              {fitsError && (
                <div role="alert" className="mt-4 p-3 text-xs" style={{ background: '#FEF3C7', border: '1px solid #FDE68A', color: '#78350F' }}>
                  {fitsError}
                </div>
              )}
            </div>

            {/* Comparison */}
            {showComparison && comparedPaths.length >= 2 && (
              <div className="px-4 md:px-6 mb-4">
                <div style={{ background: 'var(--bg-card)', border: '2px solid var(--accent-primary)' }}>
                  <div className="px-4 py-3 flex items-center justify-between" style={{ borderBottom: '1px solid var(--border-soft)' }}>
                    <h2 className="text-sm font-bold uppercase tracking-wide" style={{ color: 'var(--text-primary)' }}>Comparing {comparedPaths.length} paths</h2>
                    <button onClick={() => setShowComparison(false)} aria-label="Close comparison" className="p-1" style={{ color: 'var(--text-secondary)' }}>
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr>
                          <th className="px-4 py-2 text-left" style={{ color: 'var(--text-tertiary)' }} />
                          {comparedPaths.map((p) => (
                            <th key={p.id} className="px-4 py-2 text-left font-bold" style={{ color: 'var(--text-primary)' }}>{p.title}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {[
                          { label: 'Your match', value: (p: CareerPath) => (p.hasFit ? `${p.aiMatchConfidence}%` : '—') },
                          { label: 'Based on', value: (p: CareerPath) => (p.basedOn.length ? p.basedOn.slice(0, 3).map((b) => b.subject).join(', ') : 'No results yet') },
                          { label: 'Timeline', value: (p: CareerPath) => p.timeline },
                          { label: 'Difficulty', value: (p: CareerPath) => getDifficultyLabel(p.difficulty).label },
                          { label: 'Competition', value: (p: CareerPath) => `${p.competitionIntensity}/10` },
                          { label: 'Daily effort', value: (p: CareerPath) => p.dailyEffort },
                          { label: 'Exams & routes', value: (p: CareerPath) => p.examRequired.join(', ') },
                          { label: 'Outcomes', value: (p: CareerPath) => p.careerOutcomes.slice(0, 3).join(', ') },
                        ].map((row) => (
                          <tr key={row.label} style={{ borderTop: '1px solid var(--border-soft)' }}>
                            <td className="px-4 py-2 font-bold whitespace-nowrap" style={{ color: 'var(--text-secondary)' }}>{row.label}</td>
                            {comparedPaths.map((p) => (
                              <td key={p.id} className="px-4 py-2 align-top" style={{ color: 'var(--text-primary)' }}>{row.value(p)}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* Career Paths Grid */}
            <div className="px-4 md:px-6 pb-12">
              <div className="grid grid-cols-1 gap-4">
                {filteredAndSortedPaths.map((path) => {
                  const difficultyInfo = getDifficultyLabel(path.difficulty);
                  const isSelectedForCompare = selectedForComparison.includes(path.id);

                  return (
                    <div
                      key={path.id}
                      className="group relative transition-all duration-200"
                      style={{
                        background: 'var(--bg-card)',
                        border: '2px solid',
                        borderColor: isSelectedForCompare ? 'var(--accent-primary)' : 'var(--border-soft)',
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.transform = 'translateY(-2px)';
                        e.currentTarget.style.boxShadow = '0 4px 12px rgba(0,0,0,0.08)';
                        if (!isSelectedForCompare) {
                          e.currentTarget.style.borderLeftWidth = '4px';
                          e.currentTarget.style.borderLeftColor = 'var(--accent-primary)';
                        }
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.transform = 'translateY(0)';
                        e.currentTarget.style.boxShadow = 'none';
                        if (!isSelectedForCompare) {
                          e.currentTarget.style.borderLeftWidth = '2px';
                          e.currentTarget.style.borderLeftColor = 'var(--border-soft)';
                        }
                      }}
                    >
                      {compareMode && (
                        <button
                          onClick={() => toggleCompareSelection(path.id)}
                          className="absolute top-4 left-4 z-10 w-6 h-6 flex items-center justify-center"
                          style={{
                            background: isSelectedForCompare ? 'var(--accent-primary)' : 'var(--bg-secondary)',
                            border: '2px solid',
                            borderColor: isSelectedForCompare ? 'var(--accent-primary)' : 'var(--border-medium)',
                          }}
                        >
                          {isSelectedForCompare && <CheckCircle className="w-4 h-4" style={{ color: '#ffffff' }} />}
                        </button>
                      )}

                      <div className="p-4 md:p-6 flex flex-col lg:flex-row items-start gap-4 md:gap-6">
                        {/* LEFT SECTION */}
                        <div className="w-full lg:flex-shrink-0 lg:w-[280px]">
                          <div className="mb-3">
                            <h3 className="text-lg font-bold mb-1" style={{ color: 'var(--text-primary)' }}>
                              {path.title}
                            </h3>
                            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                              {path.positioningStatement}
                            </p>
                          </div>

                          <div
                            className="p-3"
                            style={{
                              background: 'var(--bg-secondary)',
                              border: '1px solid var(--border-soft)',
                            }}
                          >
                            <div className="flex items-center justify-between mb-2">
                              <span className="text-xs font-bold" style={{ color: 'var(--text-secondary)' }}>
                                Match Score
                              </span>
                              <span
                                className="text-xl font-bold"
                                style={{ color: path.hasFit ? getMatchColor(path.aiMatchConfidence) : 'var(--text-tertiary)' }}
                              >
                                {path.hasFit ? `${path.aiMatchConfidence}%` : '—'}
                              </span>
                            </div>
                            <div
                              className="w-full h-2 mb-2"
                              style={{ background: 'var(--border-soft)' }}
                            >
                              <div
                                className="h-2 transition-all duration-500"
                                style={{
                                  width: `${path.hasFit ? path.aiMatchConfidence : 0}%`,
                                  background: getMatchColor(path.aiMatchConfidence),
                                }}
                              />
                            </div>
                            <div className="text-[10px]" style={{ color: 'var(--text-tertiary)' }}>
                              {path.hasFit ? `Based on your results in: ${path.basedOn.slice(0, 3).map((b) => b.subject).join(', ')}` : 'No results yet in the subjects this path relies on'}
                            </div>
                          </div>
                        </div>

                        {/* MIDDLE SECTION */}
                        <div className="w-full flex-1 grid grid-cols-2 md:grid-cols-2 gap-3 md:gap-4">
                          <div className="flex items-start gap-3">
                            <div
                              className="w-10 h-10 flex items-center justify-center flex-shrink-0"
                              style={{
                                background: 'var(--accent-soft)',
                                border: '1px solid var(--accent-border)',
                              }}
                            >
                              <Clock className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} />
                            </div>
                            <div>
                              <div className="text-[10px] uppercase font-bold tracking-wide mb-1" style={{ color: 'var(--text-tertiary)' }}>
                                Timeline
                              </div>
                              <div className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                                {path.timeline}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-start gap-3">
                            <div
                              className="w-10 h-10 flex items-center justify-center flex-shrink-0"
                              style={{
                                background: 'var(--accent-soft)',
                                border: '1px solid var(--accent-border)',
                              }}
                            >
                              <TrendingUp className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} />
                            </div>
                            <div>
                              <div className="text-[10px] uppercase font-bold tracking-wide mb-1" style={{ color: 'var(--text-tertiary)' }}>
                                Competition
                              </div>
                              <div className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                                {path.competitionIntensity}/10
                              </div>
                            </div>
                          </div>

                          <div className="flex items-start gap-3">
                            <div
                              className="w-10 h-10 flex items-center justify-center flex-shrink-0"
                              style={{
                                background: 'var(--accent-soft)',
                                border: '1px solid var(--accent-border)',
                              }}
                            >
                              <Zap className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} />
                            </div>
                            <div>
                              <div className="text-[10px] uppercase font-bold tracking-wide mb-1" style={{ color: 'var(--text-tertiary)' }}>
                                Daily Effort
                              </div>
                              <div className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                                {path.dailyEffort}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-start gap-3">
                            <div
                              className="w-10 h-10 flex items-center justify-center flex-shrink-0"
                              style={{
                                background: 'var(--accent-soft)',
                                border: '1px solid var(--accent-border)',
                              }}
                            >
                              <Target className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} />
                            </div>
                            <div>
                              <div className="text-[10px] uppercase font-bold tracking-wide mb-1" style={{ color: 'var(--text-tertiary)' }}>
                                Difficulty
                              </div>
                              <div
                                className="text-sm font-bold"
                                style={{ color: difficultyInfo.color }}
                              >
                                {difficultyInfo.label}
                              </div>
                            </div>
                          </div>

                          <div className="col-span-2">
                            <div className="text-[10px] uppercase font-bold tracking-wide mb-2" style={{ color: 'var(--text-tertiary)' }}>
                              Key Skills
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {path.topSkills.map((skill, idx) => (
                                <span
                                  key={idx}
                                  className="px-2 py-1 text-[10px] font-semibold"
                                  style={{
                                    background: 'var(--bg-secondary)',
                                    color: 'var(--text-primary)',
                                    border: '1px solid var(--border-soft)',
                                  }}
                                >
                                  {skill}
                                </span>
                              ))}
                            </div>
                          </div>

                          <div
                            className="col-span-2 p-3"
                            style={{
                              background: 'var(--accent-soft)',
                              border: '1px solid var(--accent-border)',
                            }}
                          >
                            <div className="flex items-start gap-2">
                              <Lightbulb className="w-4 h-4 flex-shrink-0 mt-0.5" style={{ color: 'var(--accent-primary)' }} />
                              <div>
                                <div className="text-[10px] uppercase font-bold tracking-wide mb-1" style={{ color: 'var(--text-secondary)' }}>
                                  AI Insight
                                </div>
                                <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                                  {insightsLoading && !path.hasFit ? 'Loading your results…' : path.aiInsight}
                                  {path.hasFit && !careerInsights[path.id] && (
                                    <div className="mt-2">
                                      {insightStatus[path.id] && insightStatus[path.id] !== 'loading' && (
                                        <p className="text-[11px] mb-1" style={{ color: '#B45309' }}>{insightStatus[path.id]}</p>
                                      )}
                                      <button
                                        type="button"
                                        onClick={(e) => { e.stopPropagation(); void requestInsight(path.id); }}
                                        disabled={insightStatus[path.id] === 'loading'}
                                        className="text-[11px] font-bold underline disabled:opacity-50"
                                        style={{ color: 'var(--accent-primary)' }}
                                      >
                                        {insightStatus[path.id] === 'loading' ? 'Generating…' : 'Get AI insight'}
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* RIGHT SECTION - DEPTH SELECTOR */}
                        <div className="w-full lg:flex-shrink-0 lg:w-[240px]">
                          <div
                            className="p-4"
                            style={{
                              background: 'var(--bg-secondary)',
                              border: '1px solid var(--border-soft)',
                            }}
                          >
                            <div className="text-xs font-bold uppercase tracking-wide mb-3 text-center lg:text-left" style={{ color: 'var(--text-primary)' }}>
                              Explore Roadmap
                            </div>

                            <div className="grid grid-cols-2 lg:grid-cols-1 gap-2">
                              {depthModes.map((mode) => {
                                const Icon = mode.icon;
                                return (
                                  <button
                                    key={mode.id}
                                    onClick={() => handlePathSelect(path, mode.id as DepthMode)}
                                    className="w-full px-3 py-2 text-left text-xs font-semibold transition-all duration-200 flex items-center justify-between group/btn relative"
                                    style={{
                                      background: 'var(--bg-card)',
                                      color: 'var(--text-primary)',
                                      border: '1px solid var(--border-soft)',
                                    }}
                                    onMouseEnter={(e) => {
                                      e.currentTarget.style.background = 'var(--accent-soft)';
                                      e.currentTarget.style.borderColor = 'var(--accent-border)';
                                    }}
                                    onMouseLeave={(e) => {
                                      e.currentTarget.style.background = 'var(--bg-card)';
                                      e.currentTarget.style.borderColor = 'var(--border-soft)';
                                    }}
                                    title={mode.tooltip}
                                  >
                                    <div className="flex items-center gap-2 min-w-0">
                                      <Icon className="w-3 h-3 flex-shrink-0" style={{ color: 'var(--accent-primary)' }} />
                                      <span className="truncate">{mode.label}</span>
                                    </div>
                                    <ChevronRight className="w-3 h-3 opacity-0 group-hover/btn:opacity-100 transition-opacity flex-shrink-0" />
                                  </button>
                                );
                              })}
                            </div>

                            <div
                              className="mt-3 p-2 text-[10px]"
                              style={{
                                background: 'var(--accent-soft)',
                                color: 'var(--text-secondary)',
                                border: '1px solid var(--accent-border)',
                              }}
                            >
                              Choose your preferred depth level
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* LEVEL 2: DEPTH MODE VIEW */}
        {currentLevel === 2 && selectedPath && (
          <div>
            {/* Header */}
            <div
              className="px-4 md:px-6 py-5 mb-4 md:mb-6"
              style={{
                background: 'var(--bg-card)',
                borderBottom: '1px solid var(--border-soft)',
              }}
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex items-center gap-4">
                  <button
                    onClick={handleBackToLevel1}
                    className="p-2 transition-all duration-200"
                    style={{
                      background: 'var(--bg-secondary)',
                      color: 'var(--text-secondary)',
                      border: '1px solid var(--border-soft)',
                    }}
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>

                  <div>
                    <h1 className="text-xl md:text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
                      {selectedPath.title}
                    </h1>
                    <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                      {depthModes.find(m => m.id === depthMode)?.label} • AI: {getAIPersonality(depthMode)}
                    </p>
                  </div>
                </div>

                <div className="hidden sm:flex items-center gap-2 text-xs" style={{ color: 'var(--text-tertiary)' }}>
                  <span>Future Intelligence</span>
                  <ChevronRight className="w-3 h-3" />
                  <span>{selectedPath.title}</span>
                </div>
              </div>

              {/* DEPTH MODE SELECTOR - Segmented Control */}
              <div
                className="mt-6 grid grid-cols-2 lg:flex lg:items-center gap-1 p-1"
                style={{
                  background: 'var(--bg-secondary)',
                  border: '1px solid var(--border-soft)',
                }}
              >
                {depthModes.map((mode) => {
                  const Icon = mode.icon;
                  const isActive = depthMode === mode.id;

                  return (
                    <button
                      key={mode.id}
                      onClick={() => handleDepthModeChange(mode.id as DepthMode)}
                      className="lg:flex-1 px-2 md:px-4 py-3 text-[10px] md:text-xs font-bold uppercase tracking-wide transition-all duration-200 flex items-center justify-center gap-2 relative"
                      style={{
                        background: isActive ? 'var(--accent-soft)' : 'transparent',
                        color: isActive ? 'var(--accent-primary)' : 'var(--text-secondary)',
                        borderLeft: isActive ? '3px solid var(--accent-primary)' : '3px solid transparent',
                      }}
                      title={mode.tooltip}
                    >
                      <Icon className="w-3 md:w-4 h-3 md:h-4" />
                      <span className="hidden sm:inline">{mode.label}</span>
                      <span className="sm:hidden truncate">{mode.label.split(' ')[0]}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* AI Message Banner */}
            <div className="px-4 md:px-6 mb-4 md:mb-6">
              <div
                className="p-4"
                style={{
                  background: 'var(--accent-soft)',
                  border: '1px solid var(--accent-border)',
                  borderLeft: '4px solid var(--accent-primary)',
                }}
              >
                <div className="flex items-start gap-3">
                  <Brain className="w-5 h-5 flex-shrink-0 mt-0.5" style={{ color: 'var(--accent-primary)' }} />
                  <div>
                    <div className="text-xs font-bold mb-1" style={{ color: 'var(--text-primary)' }}>
                      {getAIPersonality(depthMode)}
                    </div>
                    <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                      {getAIMessage(selectedPath, depthMode)}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Content Area with Transition */}
            <div
              className="px-4 md:px-6 pb-12 transition-opacity duration-200"
              style={{ opacity: isTransitioning ? 0 : 1 }}
            >
              {/* MODE 1: OVERVIEW */}
              {depthMode === 1 && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-6">
                  {/* Journey Phases */}
                  <div
                    className="lg:col-span-2"
                    style={{
                      background: 'var(--bg-card)',
                      border: '1px solid var(--border-soft)',
                    }}
                  >
                    <div
                      className="px-5 py-4"
                      style={{ borderBottom: '1px solid var(--border-soft)' }}
                    >
                      <h2 className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>
                        Journey Phases
                      </h2>
                      <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                        High-level roadmap overview
                      </p>
                    </div>
                    <div className="p-5">
                      <div className="space-y-4">
                        {selectedPath.journeyPhases.map((phase, idx) => (
                          <div key={idx} className="flex items-center gap-4">
                            <div
                              className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 text-sm font-bold"
                              style={{
                                background: 'var(--accent-soft)',
                                color: 'var(--accent-primary)',
                                border: '2px solid var(--accent-border)',
                              }}
                            >
                              {idx + 1}
                            </div>
                            <div className="flex-1">
                              <h3 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                                {phase}
                              </h3>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Career Outcomes */}
                  <div
                    style={{
                      background: 'var(--bg-card)',
                      border: '1px solid var(--border-soft)',
                    }}
                  >
                    <div
                      className="px-5 py-4"
                      style={{ borderBottom: '1px solid var(--border-soft)' }}
                    >
                      <h2 className="text-sm font-bold uppercase tracking-wide" style={{ color: 'var(--text-primary)' }}>
                        Career Outcomes
                      </h2>
                    </div>
                    <div className="p-5">
                      <div className="space-y-2">
                        {selectedPath.careerOutcomes.map((outcome, idx) => (
                          <div
                            key={idx}
                            className="px-3 py-2 text-xs font-semibold"
                            style={{
                              background: 'var(--bg-secondary)',
                              border: '1px solid var(--border-soft)',
                            }}
                          >
                            {outcome}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Timeline */}
                  <div
                    className="lg:col-span-3"
                    style={{
                      background: 'var(--bg-card)',
                      border: '1px solid var(--border-soft)',
                    }}
                  >
                    <div
                      className="px-5 py-4"
                      style={{ borderBottom: '1px solid var(--border-soft)' }}
                    >
                      <h2 className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>
                        Timeline Overview
                      </h2>
                    </div>
                    <div className="p-5">
                      <div className="grid grid-cols-2 md:flex md:items-center md:justify-between gap-2">
                        {selectedPath.studyStages.map((stage, idx) => (
                          <div key={idx} className="md:flex-1 text-center">
                            <div
                              className="px-3 py-2 text-xs font-semibold"
                              style={{
                                background: 'var(--accent-soft)',
                                border: '1px solid var(--accent-border)',
                              }}
                            >
                              {stage}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* MODE 2: STRUCTURED PLAN */}
              {depthMode === 2 && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-6">
                  {/* Required Skills with Match */}
                  <div
                    className="lg:col-span-2"
                    style={{
                      background: 'var(--bg-card)',
                      border: '1px solid var(--border-soft)',
                    }}
                  >
                    <div
                      className="px-5 py-4"
                      style={{ borderBottom: '1px solid var(--border-soft)' }}
                    >
                      <h2 className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>
                        Your Results for This Path
                      </h2>
                    </div>
                    <div className="p-5">
                      <div className="space-y-4">
                        {!selectedPath.hasFit ? (
                          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>Your match appears here once you have results in {selectedPath.subjectAlignment.map((a) => a.subject).slice(0, 2).join(' or ')}.</p>
                        ) : (Object.entries(selectedPath.skillMatch) as [keyof CareerSkillMatch, number][]).map(([skill, value]) => (
                          <div key={skill}>
                            <div className="flex items-center justify-between mb-2">
                              <span className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                                {SKILL_LABELS[skill]}
                              </span>
                              <span className="text-xs font-bold" style={{ color: value < WEAK_SIGNAL_BELOW ? '#EF4444' : 'var(--accent-primary)' }}>
                                {value}%
                              </span>
                            </div>
                            <div
                              className="w-full h-2"
                              style={{ background: 'var(--bg-secondary)' }}
                            >
                              <div
                                className="h-2"
                                style={{
                                  width: `${value}%`,
                                  background: value >= 75 ? 'var(--accent-primary)' : value >= 60 ? '#3B82F6' : '#F59E0B',
                                }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Weak Skills Highlight */}
                      {selectedPath.weakSkills.length > 0 && (
                        <div
                          className="mt-6 p-4"
                          style={{
                            background: '#FEF3C7',
                            border: '1px solid #FDE68A',
                          }}
                        >
                          <div className="text-xs font-bold mb-2" style={{ color: '#78350F' }}>
                            Areas to Work On
                          </div>
                          {selectedPath.weakSkills.map((skill, idx) => (
                            <div key={idx} className="text-xs" style={{ color: '#78350F' }}>
                              • {skill}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Subject Alignment */}
                  <div
                    style={{
                      background: 'var(--bg-card)',
                      border: '1px solid var(--border-soft)',
                    }}
                  >
                    <div
                      className="px-5 py-4"
                      style={{ borderBottom: '1px solid var(--border-soft)' }}
                    >
                      <h2 className="text-sm font-bold uppercase tracking-wide" style={{ color: 'var(--text-primary)' }}>
                        Subject Alignment
                      </h2>
                    </div>
                    <div className="p-5 space-y-4">
                      {selectedPath.subjectAlignment.map((item, idx) => (
                        <div key={idx}>
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                              {item.subject}
                            </span>
                            <span className="text-xs font-bold" style={{ color: 'var(--accent-primary)' }}>
                              {item.importance}%
                            </span>
                          </div>
                          <div
                            className="w-full h-1.5"
                            style={{ background: 'var(--bg-secondary)' }}
                          >
                            <div
                              className="h-1.5"
                              style={{
                                width: `${item.importance}%`,
                                background: 'var(--accent-primary)',
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Exams Required */}
                  <div
                    className="lg:col-span-3"
                    style={{
                      background: 'var(--bg-card)',
                      border: '1px solid var(--border-soft)',
                    }}
                  >
                    <div
                      className="px-5 py-4"
                      style={{ borderBottom: '1px solid var(--border-soft)' }}
                    >
                      <h2 className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>
                        Exams & Routes
                      </h2>
                    </div>
                    <div className="p-5">
                      <div className="grid grid-cols-2 md:grid-cols-2 lg:grid-cols-4 gap-3">
                        {selectedPath.examRequired.map((exam, idx) => (
                          <div
                            key={idx}
                            className="px-3 py-2 text-xs font-semibold text-center"
                            style={{
                              background: 'var(--accent-soft)',
                              border: '1px solid var(--accent-border)',
                            }}
                          >
                            {exam}
                          </div>
                        ))}
                      </div>
                      {selectedPath.alternativeRoutes.length > 0 && (
                        <p className="text-xs mt-4" style={{ color: 'var(--text-secondary)' }}>
                          <span className="font-bold">Other ways in: </span>{selectedPath.alternativeRoutes.join(' · ')}
                        </p>
                      )}
                      {selectedPath.hasFit && selectedPath.basedOn.length > 0 && (
                        <p className="text-xs mt-2" style={{ color: 'var(--text-secondary)' }}>
                          <span className="font-bold">Your match is based on: </span>
                          {selectedPath.basedOn.map((b) => `${b.subject} ${b.score}%${b.source === 'practice' ? ' (practice)' : ''}`).join(' · ')}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* MODE 3: STRATEGIC ROADMAP */}
              {depthMode === 3 && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-6">
                  {/* Daily Time Breakdown */}
                  <div
                    className="lg:col-span-2"
                    style={{
                      background: 'var(--bg-card)',
                      border: '1px solid var(--border-soft)',
                    }}
                  >
                    <div
                      className="px-5 py-4"
                      style={{ borderBottom: '1px solid var(--border-soft)' }}
                    >
                      <h2 className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>
                        Daily Time Breakdown
                      </h2>
                      <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                        Recommended daily study allocation
                      </p>
                    </div>
                    <div className="p-5">
                      <div className="space-y-4">
                        {selectedPath.dailyTimeBreakdown.map((item, idx) => (
                          <div key={idx}>
                            <div className="flex items-center justify-between mb-2">
                              <span className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                                {item.phase}
                              </span>
                              <span className="text-sm font-bold" style={{ color: 'var(--accent-primary)' }}>
                                {item.hours}h
                              </span>
                            </div>
                            <div
                              className="w-full h-3"
                              style={{ background: 'var(--bg-secondary)' }}
                            >
                              <div
                                className="h-3"
                                style={{
                                  width: `${(item.hours / 8) * 100}%`,
                                  background: 'var(--accent-primary)',
                                }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Total */}
                      <div
                        className="mt-6 p-4"
                        style={{
                          background: 'var(--accent-soft)',
                          border: '1px solid var(--accent-border)',
                        }}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                            Total Daily Commitment
                          </span>
                          <span className="text-2xl font-bold" style={{ color: 'var(--accent-primary)' }}>
                            {selectedPath.dailyTimeBreakdown.reduce((sum, item) => sum + item.hours, 0)}h
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Success Probability */}
                  <div
                    style={{
                      background: 'var(--bg-card)',
                      border: '1px solid var(--border-soft)',
                    }}
                  >
                    <div
                      className="px-5 py-4"
                      style={{ borderBottom: '1px solid var(--border-soft)' }}
                    >
                      <h2 className="text-sm font-bold uppercase tracking-wide" style={{ color: 'var(--text-primary)' }}>
                        Your Readiness
                      </h2>
                    </div>
                    <div className="p-5">
                      <div className="text-center mb-4">
                        <div
                          className="text-4xl font-bold mb-2"
                          style={{ color: 'var(--accent-primary)' }}
                        >
                          {userData.currentReadiness === null ? '—' : `${userData.currentReadiness}%`}
                        </div>
                        <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                          Average practice mastery
                        </p>
                      </div>

                      <div className="space-y-3">
                        <div
                          className="p-3"
                          style={{
                            background: 'var(--bg-secondary)',
                            border: '1px solid var(--border-soft)',
                          }}
                        >
                          <p className="text-xs mb-1" style={{ color: 'var(--text-secondary)' }}>
                            Recent test accuracy
                          </p>
                          <p className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>
                            {userData.currentPace === null ? '—' : `${userData.currentPace}%`}
                          </p>
                        </div>

                        <div
                          className="p-3"
                          style={{
                            background: 'var(--accent-soft)',
                            border: '1px solid var(--accent-border)',
                          }}
                        >
                          <p className="text-xs mb-1" style={{ color: 'var(--text-secondary)' }}>
                            Planned study time
                          </p>
                          <p className="text-lg font-bold" style={{ color: 'var(--accent-primary)' }}>
                            {dailyHours}h/day · {Math.round(dailyHours * 7)}h/week
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Bottleneck Warnings */}
                  <div
                    className="lg:col-span-3"
                    style={{
                      background: 'var(--bg-card)',
                      border: '1px solid var(--border-soft)',
                      borderLeft: '4px solid #F59E0B',
                    }}
                  >
                    <div
                      className="px-5 py-4"
                      style={{ borderBottom: '1px solid var(--border-soft)' }}
                    >
                      <h2 className="text-lg font-bold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
                        <AlertTriangle className="w-5 h-5" style={{ color: '#F59E0B' }} />
                        Bottleneck Warnings
                      </h2>
                    </div>
                    <div className="p-5">
                      <div className="grid grid-cols-2 gap-4">
                        {selectedPath.weakSkills.length === 0 && (
                          <p className="col-span-2 text-xs" style={{ color: 'var(--text-secondary)' }}>
                            {selectedPath.hasFit ? `Nothing is below ${WEAK_SIGNAL_BELOW}% for this path.` : 'Bottlenecks appear here once you have results in this path’s subjects.'}
                          </p>
                        )}
                        {selectedPath.weakSkills.map((skill, idx) => (
                          <div
                            key={idx}
                            className="p-3"
                            style={{
                              background: '#FEF3C7',
                              border: '1px solid #FDE68A',
                            }}
                          >
                            <div className="flex items-start gap-2">
                              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" style={{ color: '#B45309' }} />
                              <div className="text-xs font-semibold" style={{ color: '#78350F' }}>
                                {skill}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* MODE 4: EXPERT INTELLIGENCE */}
              {depthMode === 4 && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-6">
                  {/* Effort Simulation */}
                  <div
                    className="lg:col-span-2"
                    style={{
                      background: 'var(--bg-card)',
                      border: '1px solid var(--border-soft)',
                    }}
                  >
                    <div
                      className="px-5 py-4"
                      style={{ borderBottom: '1px solid var(--border-soft)' }}
                    >
                      <h2 className="text-lg font-bold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
                        <Calculator className="w-5 h-5" />
                        Study Time Planner
                      </h2>
                      <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                        See what a daily routine adds up to. Results depend on many things, so no rank or success is predicted.
                      </p>
                    </div>
                    <div className="p-5">
                      <div className="mb-6">
                        <div className="flex items-center justify-between mb-3">
                          <span className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                            Daily Study Hours
                          </span>
                          <span className="text-3xl font-bold" style={{ color: 'var(--accent-primary)' }}>
                            {dailyHours}h
                          </span>
                        </div>
                        <input
                          type="range"
                          min="1"
                          max="12"
                          step="0.5"
                          value={dailyHours}
                          onChange={(e) => setDailyHours(Number(e.target.value))}
                          className="w-full"
                          style={{ accentColor: 'var(--accent-primary)' }}
                        />
                        <div className="flex items-center justify-between text-xs mt-2" style={{ color: 'var(--text-tertiary)' }}>
                          <span>1h</span>
                          <span>12h</span>
                        </div>
                      </div>

                      {/* What the routine adds up to */}
                      <div className="grid grid-cols-3 gap-3">
                        {[
                          { label: 'Per week', value: `${Math.round(dailyHours * 7)}h` },
                          { label: 'Per month', value: `${Math.round(dailyHours * 30)}h` },
                          { label: 'Per year', value: `${Math.round(dailyHours * 365).toLocaleString()}h` },
                        ].map((row) => (
                          <div key={row.label} className="p-4 text-center" style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-soft)' }}>
                            <div className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>{row.value}</div>
                            <div className="text-[10px] uppercase tracking-wide" style={{ color: 'var(--text-secondary)' }}>{row.label}</div>
                          </div>
                        ))}
                      </div>
                      <p className="text-xs mt-4" style={{ color: 'var(--text-secondary)' }}>
                        Typical effort for {selectedPath.title}: {selectedPath.dailyEffort}.
                      </p>
                    </div>
                  </div>

                  {/* Skill Gap Matrix */}
                  <div
                    style={{
                      background: 'var(--bg-card)',
                      border: '1px solid var(--border-soft)',
                    }}
                  >
                    <div
                      className="px-5 py-4"
                      style={{ borderBottom: '1px solid var(--border-soft)' }}
                    >
                      <h2 className="text-sm font-bold uppercase tracking-wide" style={{ color: 'var(--text-primary)' }}>
                        Gap to ${WEAK_SIGNAL_BELOW}%
                      </h2>
                    </div>
                    <div className="p-5 space-y-3">
                      {!selectedPath.hasFit ? (
                        <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>Skill gaps appear here once you have test results.</p>
                      ) : (Object.entries(selectedPath.skillMatch) as [keyof CareerSkillMatch, number][]).map(([skill, value]) => {
                        const required = WEAK_SIGNAL_BELOW;
                        const gap = Math.max(0, required - value);

                        return (
                          <div key={skill}>
                            <div className="text-[10px] font-bold mb-1" style={{ color: 'var(--text-secondary)' }}>
                              {SKILL_LABELS[skill]}
                            </div>
                            <div className="flex items-center gap-2">
                              <div
                                className="flex-1 h-2"
                                style={{ background: 'var(--bg-secondary)' }}
                              >
                                <div
                                  className="h-2"
                                  style={{
                                    width: `${value}%`,
                                    background: value >= required ? '#10B981' : '#F59E0B',
                                  }}
                                />
                              </div>
                              <span className="text-[10px] font-bold" style={{ color: gap > 0 ? '#EF4444' : '#10B981' }}>
                                {gap > 0 ? `-${gap}%` : '✓'}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
