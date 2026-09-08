import { useEffect, useState } from 'react';
import { AlertTriangle, Sparkles, TrendingDown, Users } from 'lucide-react';
import { facultyApi } from '../../services/apiClient';
import { useFacultyData } from '../../contexts/FacultyDataContext';
import { useToast } from '../../contexts/ToastContext';

interface WeakTopicInsight {
  type: 'weak-topic';
  subjectName: string;
  topic: string;
  studentCount: number;
  studentNames: string[];
  avgAccuracy: number;
  severity: 'high' | 'medium';
}

interface AttendanceInsight {
  type: 'low-attendance';
  batchName: string;
  attendanceRate: number;
  severity: 'high' | 'medium';
}

const GENERATE_TYPES = [
  { id: 'dpp', label: 'Daily Practice Problems' },
  { id: 'chapter-test', label: 'Chapter Test Outline' },
  { id: 'revision-plan', label: 'Revision Plan' },
  { id: 'lesson-plan', label: 'Lesson Plan' },
] as const;

export function FacultyAIAssistantPage() {
  const { subjects } = useFacultyData();
  const { error } = useToast();
  const [activeTab, setActiveTab] = useState<'insights' | 'generate'>('insights');

  const [weakTopicInsights, setWeakTopicInsights] = useState<WeakTopicInsight[]>([]);
  const [attendanceInsights, setAttendanceInsights] = useState<AttendanceInsight[]>([]);
  const [isLoadingInsights, setIsLoadingInsights] = useState(true);

  const [generateType, setGenerateType] = useState<(typeof GENERATE_TYPES)[number]['id']>('dpp');
  const [subjectName, setSubjectName] = useState('');
  const [topic, setTopic] = useState('');
  const [notes, setNotes] = useState('');
  const [output, setOutput] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [notConfigured, setNotConfigured] = useState(false);

  useEffect(() => {
    facultyApi
      .get<{ data: { weakTopicInsights: WeakTopicInsight[]; attendanceInsights: AttendanceInsight[] } }>('/me/insights')
      .then((res) => {
        setWeakTopicInsights(res.data.weakTopicInsights);
        setAttendanceInsights(res.data.attendanceInsights);
      })
      .finally(() => setIsLoadingInsights(false));
  }, []);

  useEffect(() => {
    if (subjects.length > 0 && !subjectName) setSubjectName(subjects[0].subjectName);
  }, [subjects]);

  const handleGenerate = async () => {
    if (!subjectName || !topic.trim()) {
      error('Enter a subject and topic first.');
      return;
    }
    setIsGenerating(true);
    setOutput('');
    setNotConfigured(false);
    try {
      const res = await facultyApi.post<{ data: { output: string } }>('/ai/generate', {
        type: generateType,
        subjectName,
        topic: topic.trim(),
        notes: notes.trim() || undefined,
      });
      setOutput(res.data.output);
    } catch (err) {
      if (err instanceof Error && err.message.includes('not configured')) {
        setNotConfigured(true);
      } else {
        error(err instanceof Error ? err.message : 'Generation failed.');
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const hasInsights = weakTopicInsights.length > 0 || attendanceInsights.length > 0;

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-[20px] text-[#111827] mb-1 flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-[#7c3aed]" />
          AI Assistant
        </h1>
        <p className="text-[13px] text-[#6b7280]">Insights from your real class data, plus AI-generated teaching material</p>
      </div>

      <div className="flex gap-1 mb-6 border-b border-[#e5e7eb]">
        {(['insights', 'generate'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 text-[13px] border-b-2 -mb-px ${
              activeTab === tab ? 'border-[#111827] text-[#111827]' : 'border-transparent text-[#6b7280]'
            }`}
          >
            {tab === 'insights' ? 'Insights' : 'Generate Content'}
          </button>
        ))}
      </div>

      {activeTab === 'insights' && (
        <div className="space-y-3">
          {isLoadingInsights ? (
            <p className="text-[13px] text-[#9ca3af]">Analyzing your students' data…</p>
          ) : !hasInsights ? (
            <div className="bg-white border border-[#d1d5db] py-16 text-center">
              <p className="text-[14px] text-[#6b7280]">No concerning patterns found right now</p>
              <p className="text-[12px] text-[#9ca3af] mt-1">
                Insights appear once your students have taken tests or their attendance drops
              </p>
            </div>
          ) : (
            <>
              {weakTopicInsights.map((insight, i) => (
                <div
                  key={i}
                  className={`p-4 border-l-4 bg-white border ${
                    insight.severity === 'high' ? 'border-l-[#ef4444] border-[#fecaca]' : 'border-l-[#f59e0b] border-[#fde68a]'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <TrendingDown className={`w-4 h-4 flex-shrink-0 mt-0.5 ${insight.severity === 'high' ? 'text-[#dc2626]' : 'text-[#d97706]'}`} />
                    <div>
                      <p className="text-[13px] text-[#111827] font-medium">
                        {insight.studentCount} student{insight.studentCount !== 1 ? 's' : ''} struggling with {insight.topic} ({insight.subjectName})
                      </p>
                      <p className="text-[12px] text-[#6b7280] mt-1">
                        {insight.studentNames.join(', ')}{insight.studentCount > insight.studentNames.length ? ` and ${insight.studentCount - insight.studentNames.length} more` : ''} — avg accuracy {insight.avgAccuracy}%
                      </p>
                    </div>
                  </div>
                </div>
              ))}

              {attendanceInsights.map((insight, i) => (
                <div
                  key={i}
                  className={`p-4 border-l-4 bg-white border ${
                    insight.severity === 'high' ? 'border-l-[#ef4444] border-[#fecaca]' : 'border-l-[#f59e0b] border-[#fde68a]'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <Users className={`w-4 h-4 flex-shrink-0 mt-0.5 ${insight.severity === 'high' ? 'text-[#dc2626]' : 'text-[#d97706]'}`} />
                    <div>
                      <p className="text-[13px] text-[#111827] font-medium">
                        Low attendance — {insight.batchName}
                      </p>
                      <p className="text-[12px] text-[#6b7280] mt-1">
                        {insight.attendanceRate}% attendance over the last 14 days
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </>
          )}
        </div>
      )}

      {activeTab === 'generate' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-[#d1d5db] p-5 space-y-4">
            <div>
              <label className="block text-[11px] text-[#6b7280] uppercase tracking-wider mb-2">Content Type</label>
              <div className="grid grid-cols-2 gap-2">
                {GENERATE_TYPES.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setGenerateType(t.id)}
                    className={`px-3 py-2 text-[12px] border text-left ${
                      generateType === t.id ? 'bg-[#111827] text-white border-[#111827]' : 'bg-white text-[#374151] border-[#d1d5db]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-[#6b7280] uppercase tracking-wider mb-2">Subject</label>
              <select
                value={subjectName}
                onChange={(e) => setSubjectName(e.target.value)}
                className="w-full px-3 py-2 border border-[#d1d5db] text-[13px]"
              >
                {subjects.length === 0 && <option value="">No subjects assigned</option>}
                {Array.from(new Set(subjects.map((s) => s.subjectName))).map((name) => (
                  <option key={name} value={name}>{name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] text-[#6b7280] uppercase tracking-wider mb-2">Topic</label>
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g. Electromagnetic Induction"
                className="w-full px-3 py-2 border border-[#d1d5db] text-[13px]"
              />
            </div>

            <div>
              <label className="block text-[11px] text-[#6b7280] uppercase tracking-wider mb-2">Notes (optional)</label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={3}
                placeholder="Any specific focus areas or difficulty level…"
                className="w-full px-3 py-2 border border-[#d1d5db] text-[13px]"
              />
            </div>

            <button
              onClick={handleGenerate}
              disabled={isGenerating}
              className="w-full px-4 py-2.5 bg-[#111827] text-white text-[13px] hover:bg-[#374151] disabled:opacity-60"
            >
              {isGenerating ? 'Generating…' : 'Generate'}
            </button>
          </div>

          <div className="bg-white border border-[#d1d5db] p-5">
            <label className="block text-[11px] text-[#6b7280] uppercase tracking-wider mb-2">Output</label>
            {notConfigured ? (
              <div className="flex items-start gap-2 text-[13px] text-[#92400e] bg-[#fef3c7] border border-[#fbbf24] p-3">
                <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                AI generation isn't set up yet on this institution. Ask your admin to add an Anthropic API key.
              </div>
            ) : output ? (
              <pre className="text-[13px] text-[#111827] whitespace-pre-wrap font-sans">{output}</pre>
            ) : (
              <p className="text-[13px] text-[#9ca3af]">Generated content will appear here.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
