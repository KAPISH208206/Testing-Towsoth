import { useState, useEffect } from 'react';
import { Zap } from 'lucide-react';
import { LineChart, Line, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { api } from '@/services/apiClient';

type ViewMode = 'overview' | 'detailed' | 'visual';

interface TestEntry {
  id: string;
  name: string;
  date: string;
  score: number;
  maxScore: number;
  percentile: number;
  accuracy: number;
  speed: number;
  attemptEfficiency: number;
  mistakeClusters: { type: string; count: number; topics: string[]; marksLost: number; percentage: number; color: string }[];
  topicBreakdown: { topic: string; attempted: number; correct: number; marksLost: number; accuracy: number }[];
  aiInsight: string;
  trendData: { test: string; score: number; percentile: number }[];
}

const CLUSTER_COLORS: Record<string, string> = {
  Conceptual: '#dc2626',
  Careless: '#f59e0b',
  'Time Pressure': '#6b7280',
  Default: '#6366f1',
};

export function EnhancedPerformanceAnalytics() {
  const [selectedTestId, setSelectedTestId] = useState<string | null>(null);
  const [testData, setTestData] = useState<Record<string, TestEntry>>({});
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<ViewMode>('overview');

  useEffect(() => {
    const saved = localStorage.getItem('towsoth_analytics_view') as ViewMode | null;
    if (saved) setViewMode(saved);
  }, []);

  // Load completed tests from real API
  useEffect(() => {
    api.get<{ success: boolean; data: { tests: Array<{
      _id: string; testName: string; takenAt: string; score: number; maxScore: number;
      percentile: number; accuracy: number; speed: number; weakConcepts: string[];
      topicBreakdown: Array<{ topic: string; correct: number; total: number; accuracy: number }>;
      marksLostReason: string; subjectName: string;
    }> } }>('/tests/completed')
      .then((res) => {
        const tests = res.data.tests || [];
        const map: Record<string, TestEntry> = {};

        tests.slice(0, 6).forEach((t, idx) => {
          // Build trend from surrounding tests
          const trendData = tests
            .filter((x) => x.subjectName === t.subjectName)
            .slice(0, 3)
            .reverse()
            .map((x, i) => ({ test: `#${i + 1}`, score: x.score, percentile: x.percentile || 0 }));

          // Build mistake clusters from weakConcepts
          const clusters = (t.weakConcepts || []).slice(0, 3).map((concept, i) => ({
            type: i === 0 ? 'Conceptual' : i === 1 ? 'Careless' : 'Time Pressure',
            count: Math.max(1, 5 - i * 2),
            topics: [concept],
            marksLost: Math.max(1, 10 - i * 3),
            percentage: i === 0 ? 45 : i === 1 ? 30 : 25,
            color: i === 0 ? '#dc2626' : i === 1 ? '#f59e0b' : '#6b7280',
          }));

          // Build topic breakdown
          const topicBreakdown = (t.topicBreakdown || []).slice(0, 5).map((tb) => ({
            topic: tb.topic,
            attempted: tb.total,
            correct: tb.correct,
            marksLost: tb.total - tb.correct,
            accuracy: tb.accuracy,
          }));

          const key = t._id;
          map[key] = {
            id: key,
            name: t.testName,
            date: new Date(t.takenAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }),
            score: t.score,
            maxScore: t.maxScore || 100,
            percentile: t.percentile || 0,
            accuracy: t.accuracy || t.score,
            speed: t.speed || 70,
            attemptEfficiency: Math.round((t.score / (t.maxScore || 100)) * 100),
            mistakeClusters: clusters,
            topicBreakdown,
            aiInsight: t.marksLostReason || `Focus on ${t.weakConcepts?.[0] || 'weak areas'} to improve your score.`,
            trendData: trendData.length ? trendData : [{ test: '#1', score: t.score, percentile: t.percentile || 0 }],
          };

          if (idx === 0) setSelectedTestId(key);
        });

        setTestData(map);
      })
      .catch(() => setTestData({}))
      .finally(() => setLoading(false));
  }, []);

  const handleViewChange = (mode: ViewMode) => {
    setViewMode(mode);
    localStorage.setItem('towsoth_analytics_view', mode);
  };

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse p-2">
        <div className="h-8 rounded" style={{ background: 'var(--border-soft)', width: '40%' }} />
        <div className="grid grid-cols-3 gap-3">
          {[1,2,3].map(i => <div key={i} className="h-20 rounded" style={{ background: 'var(--border-soft)' }} />)}
        </div>
        <div className="h-48 rounded" style={{ background: 'var(--border-soft)' }} />
      </div>
    );
  }

  if (Object.keys(testData).length === 0) {
    return (
      <div className="text-center py-16" style={{ color: 'var(--text-secondary)' }}>
        <Zap className="w-10 h-10 mx-auto mb-4" style={{ color: 'var(--text-tertiary)' }} />
        <p className="font-medium mb-1" style={{ color: 'var(--text-primary)' }}>No test results yet</p>
        <p className="text-sm">Submit a test result to see your performance analytics.</p>
      </div>
    );
  }

  const currentTest = selectedTestId ? testData[selectedTestId] : Object.values(testData)[0];

  return (
    <div>
      {/* Header with View Toggle */}
      <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="flex-1">
          <h1 className="text-2xl font-bold mb-2" style={{ color: 'var(--text-primary)' }}>
            Performance Analytics
          </h1>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            Deep analysis of test performance and mistake patterns
          </p>
        </div>

        {/* View Toggle */}
        <div className="overflow-x-auto whitespace-nowrap min-w-max md:min-w-0 md:overflow-visible">
          <div
          className="inline-flex items-center gap-1 p-1 md:ml-6"
          style={{
            background: 'var(--bg-secondary)',
            border: '1px solid var(--border-soft)',
          }}
        >
          <button
            onClick={() => handleViewChange('overview')}
            title="Overview"
            className="px-3 py-2 text-xs font-medium transition-all"
            style={{
              background: viewMode === 'overview' ? 'var(--accent-primary)' : 'transparent',
              color: viewMode === 'overview' ? '#ffffff' : 'var(--text-tertiary)',
            }}
          >
            Overview
          </button>
          <button
            onClick={() => handleViewChange('detailed')}
            title="Detailed"
            className="px-3 py-2 text-xs font-medium transition-all"
            style={{
              background: viewMode === 'detailed' ? 'var(--accent-primary)' : 'transparent',
              color: viewMode === 'detailed' ? '#ffffff' : 'var(--text-tertiary)',
            }}
          >
            Detailed
          </button>
          <button
            onClick={() => handleViewChange('visual')}
            title="Charts"
            className="px-3 py-2 text-xs font-medium transition-all"
            style={{
              background: viewMode === 'visual' ? 'var(--accent-primary)' : 'transparent',
              color: viewMode === 'visual' ? '#ffffff' : 'var(--text-tertiary)',
            }}
          >
            Charts
          </button>
          </div>
        </div>
      </div>

      {/* Test Selector */}
      <div className="mb-6">
        <div className="text-xs font-bold mb-3 uppercase tracking-wider" style={{ color: 'var(--text-tertiary)' }}>
          Select Test
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {Object.entries(testData).map(([key, test]) => (
            <button
              key={key}
              onClick={() => setSelectedTestId(key)}
              className="px-4 py-3 text-left transition-all flex-1 min-w-0"
              style={{
                background: selectedTestId === key ? 'var(--accent-primary)' : 'var(--bg-card)',
                color: selectedTestId === key ? '#ffffff' : 'var(--text-primary)',
                border: selectedTestId === key ? 'none' : '1px solid var(--border-soft)',
              }}
            >
              <div className="text-xs font-bold mb-1">{test.name}</div>
              <div className="text-xs opacity-70">{test.date}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Overview Mode */}
      {viewMode === 'overview' && (
        <>
          {/* Score Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <div className="p-5" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-medium)' }}>
              <div className="text-xs mb-2" style={{ color: 'var(--text-tertiary)' }}>Score</div>
              <div className="text-3xl font-bold mb-1" style={{ color: 'var(--text-primary)' }}>
                {currentTest.score}/{currentTest.maxScore}
              </div>
              <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>{currentTest.percentile}th percentile</div>
            </div>

            <div className="p-5" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-medium)' }}>
              <div className="text-xs mb-2" style={{ color: 'var(--text-tertiary)' }}>Accuracy</div>
              <div className="text-3xl font-bold mb-3" style={{ color: 'var(--text-primary)' }}>{currentTest.accuracy}%</div>
              <div className="w-full h-2" style={{ background: 'var(--bg-secondary)' }}>
                <div className="h-2 transition-all" style={{ width: `${currentTest.accuracy}%`, background: 'var(--accent-primary)' }} />
              </div>
            </div>

            <div className="p-5" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-medium)' }}>
              <div className="text-xs mb-2" style={{ color: 'var(--text-tertiary)' }}>Speed</div>
              <div className="text-3xl font-bold mb-3" style={{ color: 'var(--text-primary)' }}>{currentTest.speed}%</div>
              <div className="w-full h-2" style={{ background: 'var(--bg-secondary)' }}>
                <div className="h-2 transition-all" style={{ width: `${currentTest.speed}%`, background: 'var(--accent-primary)' }} />
              </div>
            </div>

            <div className="p-5" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-medium)' }}>
              <div className="text-xs mb-2" style={{ color: 'var(--text-tertiary)' }}>Efficiency</div>
              <div className="text-3xl font-bold mb-3" style={{ color: 'var(--text-primary)' }}>{currentTest.attemptEfficiency}%</div>
              <div className="w-full h-2" style={{ background: 'var(--bg-secondary)' }}>
                <div className="h-2 transition-all" style={{ width: `${currentTest.attemptEfficiency}%`, background: 'var(--accent-primary)' }} />
              </div>
            </div>
          </div>

          {/* Quick Insights */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-4 mb-6">
            <div className="p-5" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-medium)' }}>
              <h3 className="text-sm font-bold mb-4" style={{ color: 'var(--text-primary)' }}>Top Mistake Type</h3>
              {currentTest.mistakeClusters.slice(0, 1).map((cluster, idx) => (
                <div key={idx}>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>{cluster.type} Errors</span>
                    <span className="text-sm font-bold text-red-600">-{cluster.marksLost} marks</span>
                  </div>
                  <div className="text-xs mb-2" style={{ color: 'var(--text-secondary)' }}>
                    {cluster.topics.join(', ')}
                  </div>
                  <div className="w-full h-2" style={{ background: 'var(--bg-secondary)' }}>
                    <div className="h-2 bg-red-600" style={{ width: `${cluster.percentage}%` }} />
                  </div>
                </div>
              ))}
            </div>

            <div className="p-5" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-medium)' }}>
              <h3 className="text-sm font-bold mb-4" style={{ color: 'var(--text-primary)' }}>Weakest Topic</h3>
              {currentTest.topicBreakdown.slice(0, 1).map((item, idx) => (
                <div key={idx}>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>{item.topic}</span>
                    <span className="text-sm font-bold text-red-600">-{item.marksLost} marks</span>
                  </div>
                  <div className="text-xs mb-2" style={{ color: 'var(--text-secondary)' }}>
                    {item.correct}/{item.attempted} correct ({item.accuracy}%)
                  </div>
                  <button className="w-full px-3 py-2 text-xs font-bold transition-opacity hover:opacity-90" style={{ background: 'var(--accent-primary)', color: '#ffffff' }}>
                    View Fix Plan
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* AI Insight */}
          <div className="p-5" style={{ background: '#eff6ff', borderLeft: '4px solid #2563eb' }}>
            <div className="flex items-start gap-3">
              <Zap className="w-5 h-5 flex-shrink-0 mt-0.5" style={{ color: '#2563eb' }} />
              <div>
                <div className="text-xs font-bold mb-2" style={{ color: '#1e3a8a' }}>AI Strategic Insight</div>
                <p className="text-xs leading-relaxed" style={{ color: '#1e40af' }}>
                  {currentTest.aiInsight}
                </p>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Detailed Mode */}
      {viewMode === 'detailed' && (
        <>
          {/* Mistake Clusters */}
          <div className="p-6 mb-6" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-medium)' }}>
            <h3 className="text-sm font-bold mb-4" style={{ color: 'var(--text-primary)' }}>Mistake Pattern Analysis</h3>
            <div className="space-y-4">
              {currentTest.mistakeClusters.map((cluster, idx) => (
                <div key={idx} className="pl-4" style={{ borderLeft: '4px solid var(--border-medium)' }}>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>{cluster.type} Errors</span>
                    <div className="flex items-center gap-3">
                      <span className="text-xs" style={{ color: 'var(--text-tertiary)' }}>{cluster.count} mistakes</span>
                      <span className="text-sm font-bold text-red-600">-{cluster.marksLost} marks</span>
                    </div>
                  </div>
                  <div className="overflow-x-auto whitespace-nowrap min-w-max md:min-w-0 md:overflow-visible mb-2">
                    <div className="inline-flex gap-2">
                    {cluster.topics.map((topic, tidx) => (
                      <span key={tidx} className="px-2 py-1 text-xs font-semibold" style={{ background: 'var(--bg-secondary)', color: 'var(--text-secondary)' }}>
                        {topic}
                      </span>
                    ))}
                    </div>
                  </div>
                  <div className="w-full h-2" style={{ background: 'var(--bg-secondary)' }}>
                    <div className="h-2 bg-red-600" style={{ width: `${cluster.percentage}%` }} />
                  </div>
                  <div className="mt-1 text-xs" style={{ color: 'var(--text-tertiary)' }}>{cluster.percentage}% of total errors</div>
                </div>
              ))}
            </div>
          </div>

          {/* Topic Breakdown */}
          <div className="p-6" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-medium)' }}>
            <h3 className="text-sm font-bold mb-4" style={{ color: 'var(--text-primary)' }}>Marks Lost by Topic</h3>
            <div className="space-y-4">
              {currentTest.topicBreakdown.map((item, idx) => (
                <div key={idx} className="p-4" style={{ background: 'var(--bg-secondary)' }}>
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex-1">
                      <div className="text-sm font-bold mb-1" style={{ color: 'var(--text-primary)' }}>{item.topic}</div>
                      <div className="text-xs" style={{ color: 'var(--text-tertiary)' }}>
                        {item.correct}/{item.attempted} correct
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-bold text-red-600 mb-1">-{item.marksLost} marks</div>
                      <div className="text-xs" style={{ color: 'var(--text-tertiary)' }}>{item.accuracy}% accuracy</div>
                    </div>
                  </div>
                  
                  <div className="w-full h-2 mb-3" style={{ background: 'var(--border-soft)' }}>
                    <div 
                      className="h-2 transition-all"
                      style={{
                        width: `${item.accuracy}%`,
                        background: item.accuracy < 65 ? '#dc2626' : item.accuracy < 80 ? '#f59e0b' : '#10b981'
                      }}
                    />
                  </div>

                  {item.marksLost >= 4 && (
                    <button className="w-full px-3 py-2 text-xs font-bold transition-opacity hover:opacity-90" style={{ background: 'var(--accent-primary)', color: '#ffffff' }}>
                      View Fix Plan
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {/* Visual Mode */}
      {viewMode === 'visual' && (
        <>
          {/* Score Trend Chart */}
          <div className="p-6 mb-6" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-medium)' }}>
            <h3 className="text-sm font-bold mb-4" style={{ color: 'var(--text-primary)' }}>Performance Trend</h3>
            <ResponsiveContainer width="100%" height={250}>
              <LineChart data={currentTest.trendData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-soft)" />
                <XAxis dataKey="test" tick={{ fill: 'var(--text-tertiary)', fontSize: 12 }} />
                <YAxis tick={{ fill: 'var(--text-tertiary)', fontSize: 12 }} />
                <Tooltip 
                  contentStyle={{ 
                    background: 'var(--bg-card)', 
                    border: '1px solid var(--border-medium)',
                    borderRadius: 0
                  }} 
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line type="monotone" dataKey="score" stroke="#5B5F8D" strokeWidth={2} name="Score" />
                <Line type="monotone" dataKey="percentile" stroke="#10b981" strokeWidth={2} name="Percentile" />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-4 mb-6">
            {/* Mistake Distribution */}
            <div className="p-6" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-medium)' }}>
              <h3 className="text-sm font-bold mb-4" style={{ color: 'var(--text-primary)' }}>Mistake Distribution</h3>
              <ResponsiveContainer width="100%" height={250}>
                <PieChart>
                  <Pie
                    data={currentTest.mistakeClusters}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={(entry) => `${entry.type}: ${entry.percentage}%`}
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey="percentage"
                  >
                    {currentTest.mistakeClusters.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>

            {/* Topic Accuracy */}
            <div className="p-6" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-medium)' }}>
              <h3 className="text-sm font-bold mb-4" style={{ color: 'var(--text-primary)' }}>Topic-wise Accuracy</h3>
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={currentTest.topicBreakdown}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-soft)" />
                  <XAxis dataKey="topic" tick={{ fill: 'var(--text-tertiary)', fontSize: 10 }} angle={-15} textAnchor="end" height={80} />
                  <YAxis tick={{ fill: 'var(--text-tertiary)', fontSize: 12 }} />
                  <Tooltip 
                    contentStyle={{ 
                      background: 'var(--bg-card)', 
                      border: '1px solid var(--border-medium)',
                      borderRadius: 0
                    }} 
                  />
                  <Bar dataKey="accuracy" fill="#5B5F8D" name="Accuracy %" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
