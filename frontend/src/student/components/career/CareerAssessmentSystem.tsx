import { useEffect, useMemo, useState } from 'react';
import { Brain, Clock, Target, CheckCircle, AlertCircle, Play, ChevronRight, Lightbulb, ArrowRight, ArrowLeft } from 'lucide-react';
import { getCareerFit, type CareerFit } from '../../services/careerService';
import { CAREER_CATALOGS, INTEREST_QUESTIONS, type CareerReference, type InterestArea } from '../../data/careerCatalogs';
import { useInstitutionProfile } from '../../../services/institutionProfile';

interface CareerAssessmentSystemProps {
  onClose?: () => void;
  /** Open one path in the career planner. */
  onOpenPath?: (pathId: string) => void;
}

const RATING = ['Not at all', 'A little', 'Somewhat', 'Quite a lot', 'Very much'];

// Three short reasoning questions with one right answer each.
const APTITUDE = [
  { id: 'apt1', question: 'If a train travels 120 km in 2 hours, what is its average speed?', options: ['40 km/h', '50 km/h', '60 km/h', '70 km/h'], answer: '60 km/h' },
  { id: 'apt2', question: 'Complete the series: 2, 6, 12, 20, 30, ?', options: ['36', '40', '42', '44'], answer: '42' },
  { id: 'apt3', question: 'Which word is the odd one out?', options: ['Happy', 'Joyful', 'Elated', 'Angry'], answer: 'Angry' },
];

type Question = { id: string; category: 'interest' | 'aptitude'; question: string; options: string[]; area?: InterestArea };

interface Recommendation {
  path: CareerReference;
  score: number;
  interest: number;
  results: number | null;
  aptitude: number;
  fit: CareerFit | null;
}

/**
 * A short questionnaire (interests + reasoning) combined with the student's
 * real results to rank the career paths of their institution's catalogue.
 * The score breakdown is shown for every path, and nothing is invented:
 * without results the results part is simply left out.
 */
export function CareerAssessmentSystem({ onClose, onOpenPath }: CareerAssessmentSystemProps) {
  const { template } = useInstitutionProfile().profile;
  const catalog = CAREER_CATALOGS[template.careerCatalog] ?? CAREER_CATALOGS.skills;
  const [stage, setStage] = useState<'intro' | 'assessment' | 'results'>('intro');
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [fits, setFits] = useState<Record<string, CareerFit>>({});
  const [expanded, setExpanded] = useState<string | null>(null);

  const questions: Question[] = useMemo(() => [
    ...INTEREST_QUESTIONS.map((q) => ({ id: `int-${q.area}`, category: 'interest' as const, question: q.question, options: RATING, area: q.area })),
    ...APTITUDE.map((q) => ({ id: q.id, category: 'aptitude' as const, question: q.question, options: q.options })),
  ], []);

  useEffect(() => {
    let cancelled = false;
    getCareerFit()
      .then((res) => {
        if (cancelled) return;
        const map: Record<string, CareerFit> = {};
        res.fits.forEach((f) => { map[f.careerId] = f; });
        setFits(map);
      })
      .catch(() => { /* the assessment still works from the answers alone */ });
    return () => { cancelled = true; };
  }, []);

  const current = questions[index];
  const answeredCount = Object.keys(answers).length;

  const aptitudeCorrect = APTITUDE.filter((q) => answers[q.id] === q.answer).length;

  const recommendations: Recommendation[] = useMemo(() => {
    const interestOf = (area: InterestArea) => {
      const a = answers[`int-${area}`];
      return a ? (RATING.indexOf(a) / (RATING.length - 1)) * 100 : null;
    };
    const aptitude = (aptitudeCorrect / APTITUDE.length) * 100;
    return catalog
      .map((path) => {
        const ratings = path.interests.map(interestOf).filter((v): v is number => v !== null);
        const interest = ratings.length ? ratings.reduce((s, v) => s + v, 0) / ratings.length : 0;
        const fit = fits[path.id] ?? null;
        const results = fit ? fit.matchPercentage : null;
        // Interest 60%, results 30%, reasoning 10% — results' share goes to
        // interest when there are no results for this path yet.
        const score = results === null
          ? interest * 0.9 + aptitude * 0.1
          : interest * 0.6 + results * 0.3 + aptitude * 0.1;
        return { path, score: Math.round(score), interest: Math.round(interest), results, aptitude: Math.round(aptitude), fit };
      })
      .sort((a, b) => b.score - a.score);
  }, [answers, aptitudeCorrect, catalog, fits]);

  const next = () => {
    if (index < questions.length - 1) setIndex(index + 1);
    else setStage('results');
  };

  const shell = (children: React.ReactNode) => (
    <div className="min-h-screen" style={{ background: 'var(--bg-secondary)' }}>
      <div className="max-w-[1000px] mx-auto px-4 md:px-6 py-8">{children}</div>
    </div>
  );

  if (stage === 'intro') {
    return shell(
      <div className="p-6 md:p-8 text-center" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-soft)' }}>
        <div className="inline-flex items-center justify-center w-20 h-20 mb-6" style={{ background: 'var(--accent-soft)', border: '2px solid var(--accent-primary)', borderRadius: '50%' }}>
          <Brain className="w-10 h-10" style={{ color: 'var(--accent-primary)' }} />
        </div>
        <h1 className="text-2xl md:text-3xl font-bold mb-3" style={{ color: 'var(--text-primary)' }}>Career Interest Check</h1>
        <p className="text-sm md:text-base mb-8 max-w-[600px] mx-auto" style={{ color: 'var(--text-secondary)' }}>
          {questions.length} quick questions about what you enjoy, plus three short reasoning questions. We combine your answers with your real results to suggest paths from {template.labels.careerPlanner.toLowerCase()}.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
          {[
            { icon: Target, title: `${questions.length} questions`, text: 'Interests and reasoning' },
            { icon: Clock, title: 'About 3 minutes', text: 'No time limit' },
            { icon: Lightbulb, title: 'Instant results', text: 'With the reasons shown' },
          ].map(({ icon: Icon, title, text }) => (
            <div key={title} className="p-4" style={{ background: 'var(--bg-secondary)' }}>
              <Icon className="w-8 h-8 mx-auto mb-2" style={{ color: 'var(--accent-primary)' }} />
              <div className="text-sm font-bold mb-1" style={{ color: 'var(--text-primary)' }}>{title}</div>
              <div className="text-xs" style={{ color: 'var(--text-tertiary)' }}>{text}</div>
            </div>
          ))}
        </div>
        <div className="p-4 mb-8 text-left text-sm" style={{ background: '#FEF3C7', border: '1px solid #FDE68A', color: '#78350F' }}>
          <strong>How the score works:</strong> your interest in each area counts most (60%), your real results in the subjects a path relies on count 30% (if you have them yet), and the reasoning questions 10%. It's a starting point for exploring, not a prediction.
        </div>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          {onClose && (
            <button onClick={onClose} className="px-6 py-3 text-sm font-semibold" style={{ border: '1px solid var(--border-medium)', color: 'var(--text-secondary)' }}>
              Back to career plan
            </button>
          )}
          <button
            onClick={() => { setAnswers({}); setIndex(0); setStage('assessment'); }}
            className="px-10 py-3 text-sm font-bold uppercase tracking-wide flex items-center justify-center gap-2"
            style={{ background: 'var(--accent-primary)', color: '#ffffff' }}
          >
            <Play className="w-4 h-4" /> Start
          </button>
        </div>
      </div>
    );
  }

  if (stage === 'assessment' && current) {
    const selected = answers[current.id];
    return shell(
      <>
        <div className="mb-6">
          <div className="flex items-center justify-between mb-2 text-sm font-bold" style={{ color: 'var(--text-secondary)' }}>
            <span>Question {index + 1} of {questions.length}</span>
            <span className="text-xs uppercase">{current.category === 'interest' ? 'Interests' : 'Reasoning'}</span>
          </div>
          <div className="w-full h-2" style={{ background: 'var(--border-soft)' }}>
            <div className="h-2 transition-all duration-300" style={{ width: `${(index / questions.length) * 100}%`, background: 'var(--accent-primary)' }} />
          </div>
        </div>

        <div className="p-6 md:p-8 mb-6" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-soft)' }}>
          <h2 className="text-lg md:text-xl font-bold mb-6" style={{ color: 'var(--text-primary)' }}>{current.question}</h2>
          <div className="space-y-3" role="radiogroup" aria-label={current.question}>
            {current.options.map((option) => {
              const isSelected = selected === option;
              return (
                <button
                  key={option}
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => setAnswers({ ...answers, [current.id]: option })}
                  className="w-full p-4 text-left flex items-center gap-3"
                  style={{
                    background: isSelected ? 'var(--accent-soft)' : 'var(--bg-secondary)',
                    border: '2px solid',
                    borderColor: isSelected ? 'var(--accent-primary)' : 'var(--border-soft)',
                  }}
                >
                  <span className="w-5 h-5 flex items-center justify-center flex-shrink-0" style={{ border: '2px solid', borderColor: isSelected ? 'var(--accent-primary)' : 'var(--border-medium)', borderRadius: '50%', background: isSelected ? 'var(--accent-primary)' : 'transparent' }}>
                    {isSelected && <span className="w-2 h-2 rounded-full bg-white" />}
                  </span>
                  <span className="text-sm font-semibold" style={{ color: isSelected ? 'var(--accent-primary)' : 'var(--text-primary)' }}>{option}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3">
          <button
            onClick={() => (index === 0 ? setStage('intro') : setIndex(index - 1))}
            className="px-5 py-3 text-sm font-semibold flex items-center gap-2"
            style={{ border: '1px solid var(--border-medium)', color: 'var(--text-secondary)' }}
          >
            <ArrowLeft className="w-4 h-4" /> Back
          </button>
          <div className="flex gap-3">
            <button onClick={next} className="px-5 py-3 text-sm font-semibold" style={{ border: '1px solid var(--border-medium)', color: 'var(--text-secondary)' }}>
              Skip
            </button>
            <button
              onClick={next}
              disabled={!selected}
              className="px-8 py-3 text-sm font-bold uppercase tracking-wide flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ background: selected ? 'var(--accent-primary)' : 'var(--bg-secondary)', color: selected ? '#ffffff' : 'var(--text-tertiary)' }}
            >
              {index === questions.length - 1 ? 'See results' : 'Next'} <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </>
    );
  }

  // ── Results ───────────────────────────────────────────────
  const withResults = recommendations.filter((r) => r.results !== null).length;
  return shell(
    <>
      <div className="p-6 mb-6" style={{ background: 'linear-gradient(135deg, var(--accent-primary) 0%, var(--accent-hover) 100%)' }}>
        <div className="flex items-center gap-3 mb-2">
          <CheckCircle className="w-6 h-6 text-white" />
          <h1 className="text-xl md:text-2xl font-bold text-white">Your suggested paths</h1>
        </div>
        <p className="text-sm text-white/90">Ranked from your interests, your real results and the reasoning questions. Open any path to see why.</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {[
          { label: 'Questions answered', value: `${answeredCount}/${questions.length}` },
          { label: 'Reasoning', value: `${aptitudeCorrect}/${APTITUDE.length} correct` },
          { label: 'Paths with your results', value: `${withResults}/${recommendations.length}` },
          { label: 'Top suggestion', value: recommendations[0]?.path.title ?? '—' },
        ].map((tile) => (
          <div key={tile.label} className="p-4" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-soft)' }}>
            <div className="text-xs font-bold uppercase tracking-wide mb-1" style={{ color: 'var(--text-tertiary)' }}>{tile.label}</div>
            <div className="text-lg font-bold" style={{ color: 'var(--accent-primary)' }}>{tile.value}</div>
          </div>
        ))}
      </div>

      <div className="space-y-4 mb-8">
        {recommendations.map((rec, i) => {
          const isOpen = expanded === rec.path.id;
          return (
            <div key={rec.path.id} style={{ background: 'var(--bg-card)', border: '2px solid', borderColor: isOpen ? 'var(--accent-primary)' : 'var(--border-soft)' }}>
              <button className="w-full p-5 text-left" onClick={() => setExpanded(isOpen ? null : rec.path.id)} aria-expanded={isOpen}>
                <div className="flex items-start gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 mb-1 flex-wrap">
                      {i === 0 && <span className="px-2 py-0.5 text-xs font-bold uppercase" style={{ background: '#FEF3C7', color: '#92400E' }}>Best match</span>}
                      <h3 className="text-base md:text-lg font-bold" style={{ color: 'var(--text-primary)' }}>{rec.path.title}</h3>
                    </div>
                    <p className="text-sm mb-3" style={{ color: 'var(--text-secondary)' }}>{rec.path.positioningStatement}</p>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
                      <span><strong style={{ color: 'var(--accent-primary)' }}>{rec.score}%</strong> overall</span>
                      <span>Interest {rec.interest}%</span>
                      <span>Your results {rec.results === null ? '— (none yet)' : `${rec.results}%`}</span>
                      <span>Reasoning {rec.aptitude}%</span>
                      <span>Timeline: {rec.path.timeline}</span>
                    </div>
                    <div className="w-full h-2 mt-3" style={{ background: 'var(--bg-secondary)' }}>
                      <div className="h-2" style={{ width: `${rec.score}%`, background: 'var(--accent-primary)' }} />
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 flex-shrink-0 transition-transform" style={{ color: 'var(--text-tertiary)', transform: isOpen ? 'rotate(90deg)' : 'none' }} />
                </div>
              </button>

              {isOpen && (
                <div className="px-5 pb-5" style={{ borderTop: '1px solid var(--border-soft)' }}>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-5">
                    <div>
                      <h4 className="text-sm font-bold mb-2 flex items-center gap-2" style={{ color: 'var(--text-primary)' }}><Target className="w-4 h-4" /> Key skills</h4>
                      <div className="flex flex-wrap gap-2">
                        {rec.path.topSkills.map((skill) => (
                          <span key={skill} className="px-3 py-1 text-xs font-semibold" style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-soft)' }}>{skill}</span>
                        ))}
                      </div>
                      <h4 className="text-sm font-bold mt-4 mb-2" style={{ color: 'var(--text-primary)' }}>Exams & routes</h4>
                      <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>{rec.path.examRequired.join(' · ')}</p>
                    </div>
                    <div>
                      <h4 className="text-sm font-bold mb-2 flex items-center gap-2" style={{ color: 'var(--text-primary)' }}><Lightbulb className="w-4 h-4" /> First steps</h4>
                      <ul className="space-y-1.5">
                        {rec.path.nextSteps.map((step) => (
                          <li key={step} className="flex items-start gap-2 text-xs" style={{ color: 'var(--text-secondary)' }}>
                            <CheckCircle className="w-3 h-3 mt-0.5 flex-shrink-0" style={{ color: 'var(--accent-primary)' }} /> {step}
                          </li>
                        ))}
                      </ul>
                      {rec.fit ? (
                        <p className="text-xs mt-4" style={{ color: 'var(--text-secondary)' }}>
                          <strong>Your results used:</strong> {rec.fit.basedOn.map((b) => `${b.subject} ${b.score}%`).join(' · ')}
                        </p>
                      ) : (
                        <p className="text-xs mt-4 flex items-start gap-2" style={{ color: '#92400E' }}>
                          <AlertCircle className="w-3 h-3 mt-0.5 flex-shrink-0" /> No results yet in {rec.path.subjectAlignment.slice(0, 2).map((a) => a.subject).join(' or ')}, so this suggestion is based on your answers only.
                        </p>
                      )}
                    </div>
                  </div>
                  {onOpenPath && (
                    <button
                      className="mt-5 w-full py-3 text-sm font-bold uppercase tracking-wide flex items-center justify-center gap-2"
                      style={{ background: 'var(--accent-primary)', color: '#ffffff' }}
                      onClick={() => onOpenPath(rec.path.id)}
                    >
                      Open in career plan <ArrowRight className="w-4 h-4" />
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
        <button onClick={() => { setAnswers({}); setIndex(0); setStage('assessment'); }} className="px-6 py-3 text-sm font-semibold" style={{ border: '1px solid var(--border-medium)', color: 'var(--text-secondary)' }}>
          Retake
        </button>
        {onClose && (
          <button onClick={onClose} className="px-8 py-3 text-sm font-bold uppercase tracking-wide" style={{ background: 'var(--accent-primary)', color: '#ffffff' }}>
            Back to career plan
          </button>
        )}
      </div>
    </>
  );
}
