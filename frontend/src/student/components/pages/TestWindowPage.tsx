import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { EnterpriseTestWindow, TestAnalyticsPage, type TestResults } from '@/features/subjects/components';
import { getQuestionsForTest, submitTestResult } from '@/services/testService';
import { ROUTES } from '@/shared/config/routes';

function getParam(searchParams: URLSearchParams, key: string, fallback: string) {
  const value = searchParams.get(key);
  return value && value.trim().length > 0 ? value : fallback;
}

export function TestWindowPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [testResults, setTestResults] = useState<TestResults | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [questions, setQuestions] = useState<any[]>([]);
  const [isLoadingQuestions, setIsLoadingQuestions] = useState(true);

  const subject = getParam(searchParams, 'subject', 'Physics');
  const topic = getParam(searchParams, 'topic', 'Practice Test');

  useEffect(() => {
    const loadQuestions = async () => {
      setIsLoadingQuestions(true);
      try {
        const items = await getQuestionsForTest(subject, topic);
        setQuestions(items);
      } catch {
        setQuestions([]);
      } finally {
        setIsLoadingQuestions(false);
      }
    };
    void loadQuestions();
  }, [subject, topic]);

  const returnTo = useMemo(() => {
    const candidate = searchParams.get('returnTo');

    if (!candidate || !candidate.startsWith('/student/')) {
      return ROUTES.student['tests-guidelines'];
    }

    return candidate;
  }, [searchParams]);

  // Persist the real result to the backend (TestResult model, real
  // WeakTopic detection, real fix-plan generation) — previously this only
  // set local component state, meaning results were invisible to the
  // backend and disappeared entirely on refresh.
  const handleTestSubmit = async (results: TestResults) => {
    setTestResults(results);
    setIsSaving(true);
    setSaveError(null);
    try {
      await submitTestResult({
        testName: topic,
        subjectName: subject,
        score: results.percentage,
        testType: 'mock',
        maxScore: results.totalQuestions,
        accuracy: results.attempted > 0 ? (results.correct / results.attempted) * 100 : 0,
        speed: results.timeTaken > 0 ? Math.min(100, Math.round((results.totalQuestions / (results.timeTaken / 60)) * 20)) : 0,
        weakConcepts: Array.from(
          new Set(
            results.questions
              .filter((q, i) => results.answers[i]?.selectedAnswer !== q.correctAnswer)
              .map((q) => q.topic)
          )
        ),
        questions: results.questions,
        answers: results.answers,
      });
    } catch (err) {
      // Don't block the student from seeing their results just because the
      // save failed — but do tell them plainly, since a silent failure
      // here would mean the test outcome is lost with no way to know.
      setSaveError(err instanceof Error ? err.message : 'Could not save this result — it may not appear in your test history.');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoadingQuestions) {
    return <div className="p-6 text-sm text-slate-600">Loading question bank…</div>;
  }

  if (testResults) {
    return (
      <div className="p-4 md:p-6">
        <div className="max-w-[1600px] mx-auto">
          {isSaving && (
            <div className="mb-3 text-xs text-slate-500">Saving your result…</div>
          )}
          {saveError && (
            <div className="mb-3 text-xs text-red-700 bg-red-50 border border-red-200 px-3 py-2">
              ⚠️ {saveError}
            </div>
          )}
          <TestAnalyticsPage
            results={testResults}
            onBack={() => {
              setTestResults(null);
              navigate(returnTo);
            }}
            onRetakeTest={() => {
              setTestResults(null);
            }}
            onReviewAnswers={() => {
            }}
            onStartPractice={() => {
              setTestResults(null);
            }}
          />
        </div>
      </div>
    );
  }

  return (
    <EnterpriseTestWindow
      subject={subject}
      topic={topic}
      onBack={() => navigate(returnTo)}
      onSubmit={handleTestSubmit}
      questions={questions}
    />
  );
}
