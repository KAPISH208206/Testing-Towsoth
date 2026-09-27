import { useState, useEffect } from 'react';
import { List, LayoutGrid } from 'lucide-react';
import { api } from '@/services/apiClient';

interface MistakeCluster {
  cluster: string;
  topics: string[];
  frequency: number;
  severity: 'High' | 'Medium' | 'Low';
  impact: string;
}

interface MistakeAnalysisProps {
  onViewFixPlan: (cluster: MistakeCluster) => void;
}

type ViewMode = 'list' | 'cards';

export function MistakeAnalysis({ onViewFixPlan }: MistakeAnalysisProps) {
  const [viewMode, setViewMode] = useState<ViewMode>('cards');
  const [mistakeClusters, setMistakeClusters] = useState<MistakeCluster[]>([]);
  const [loading, setLoading] = useState(true);

  // Load view preference
  useEffect(() => {
    const saved = localStorage.getItem('towsoth_mistakes_view') as ViewMode | null;
    if (saved) setViewMode(saved);
  }, []);

  // Load real weak topics from API
  useEffect(() => {
    api.get<{ success: boolean; data: { tests: Array<{ weakConcepts: string[]; subjectName: string; marksLostReason: string; topicBreakdown: Array<{ topic: string; accuracy: number }> }> } }>('/student/tests/completed')
      .then((res) => {
        const results = res.data.tests || [];
        // Aggregate weak concepts across all tests into clusters
        const clusterMap: Record<string, { topics: Set<string>; frequency: number; subject: string }> = {};
        results.forEach((r) => {
          (r.weakConcepts || []).forEach((concept) => {
            if (!clusterMap[concept]) clusterMap[concept] = { topics: new Set(), frequency: 0, subject: r.subjectName };
            clusterMap[concept].frequency += 1;
            clusterMap[concept].topics.add(r.subjectName);
          });
          (r.topicBreakdown || []).filter((t) => t.accuracy < 50).forEach((t) => {
            if (!clusterMap[t.topic]) clusterMap[t.topic] = { topics: new Set(), frequency: 0, subject: r.subjectName };
            clusterMap[t.topic].frequency += 1;
            clusterMap[t.topic].topics.add(r.subjectName);
          });
        });
        const totalFreq = Object.values(clusterMap).reduce((s, c) => s + c.frequency, 0) || 1;
        const clusters: MistakeCluster[] = Object.entries(clusterMap)
          .sort(([, a], [, b]) => b.frequency - a.frequency)
          .slice(0, 6)
          .map(([cluster, data]) => ({
            cluster,
            topics: Array.from(data.topics),
            frequency: data.frequency,
            severity: data.frequency >= 5 ? 'High' : data.frequency >= 3 ? 'Medium' : 'Low',
            impact: `${Math.round((data.frequency / totalFreq) * 100)}% of total errors`,
          }));
        setMistakeClusters(clusters);
      })
      .catch(() => setMistakeClusters([]))
      .finally(() => setLoading(false));
  }, []);

  const handleViewChange = (mode: ViewMode) => {
    setViewMode(mode);
    localStorage.setItem('towsoth_mistakes_view', mode);
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'High':
        return {
          bg: '#fef2f2',
          text: '#991b1b',
          border: '#fca5a5',
        };
      case 'Medium':
        return {
          bg: '#fffbeb',
          text: '#92400e',
          border: '#fcd34d',
        };
      case 'Low':
        return {
          bg: '#f8fafc',
          text: '#475569',
          border: '#cbd5e1',
        };
      default:
        return {
          bg: '#f8fafc',
          text: '#475569',
          border: '#cbd5e1',
        };
    }
  };

  if (loading) {
    return (
      <div className="space-y-3">
        {[1,2,3].map(i => (
          <div key={i} className="border p-4 animate-pulse" style={{ background: 'var(--bg-card)', borderColor: 'var(--border-soft)' }}>
            <div className="h-4 rounded mb-2" style={{ background: 'var(--border-soft)', width: '60%' }} />
            <div className="h-3 rounded" style={{ background: 'var(--border-soft)', width: '40%' }} />
          </div>
        ))}
      </div>
    );
  }

  if (mistakeClusters.length === 0) {
    return (
      <div className="text-center py-12" style={{ color: 'var(--text-secondary)' }}>
        <p className="text-sm">No mistake patterns yet. Submit test results to see your analysis here.</p>
      </div>
    );
  }

  return (
    <div>
      {/* Header with View Toggle */}
      <div className="mb-6 flex items-start justify-between">
        <div className="flex-1">
          <h1 className="text-2xl font-bold mb-2" style={{ color: 'var(--text-primary)' }}>
            Mistake Analysis
          </h1>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            AI-identified error patterns with severity classification
          </p>
        </div>

        {/* View Toggle - Top Right */}
        <div
          className="inline-flex items-center gap-1 p-1 ml-6"
          style={{
            background: 'var(--bg-tertiary)',
            border: '1px solid var(--border-soft)',
          }}
        >
          <button
            onClick={() => handleViewChange('list')}
            title="List View"
            className="p-2 transition-all"
            style={{
              background: viewMode === 'list' ? 'var(--accent-primary)' : 'transparent',
              color: viewMode === 'list' ? '#ffffff' : 'var(--text-tertiary)',
            }}
          >
            <List className="w-4 h-4" />
          </button>
          <button
            onClick={() => handleViewChange('cards')}
            title="Card View"
            className="p-2 transition-all"
            style={{
              background: viewMode === 'cards' ? 'var(--accent-primary)' : 'transparent',
              color: viewMode === 'cards' ? '#ffffff' : 'var(--text-tertiary)',
            }}
          >
            <LayoutGrid className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* List View - Horizontal Rows */}
      {viewMode === 'list' && (
        <div className="space-y-3">
          {mistakeClusters.map((cluster, idx) => {
            const colors = getSeverityColor(cluster.severity);

            return (
              <div
                key={idx}
                className="p-5"
                style={{
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-medium)',
                }}
              >
                <div className="flex items-start justify-between mb-4">
                  <div className="flex-1">
                    <div className="text-sm font-bold mb-2" style={{ color: 'var(--text-primary)' }}>
                      {cluster.cluster}
                    </div>
                    <div className="flex flex-wrap gap-2 mb-3">
                      {cluster.topics.map((topic, tidx) => (
                        <span
                          key={tidx}
                          className="px-2 py-1 text-xs font-semibold"
                          style={{
                            background: 'var(--bg-secondary)',
                            color: 'var(--text-secondary)',
                          }}
                        >
                          {topic}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="text-right ml-6">
                    <div className="text-xs mb-1" style={{ color: 'var(--text-tertiary)' }}>
                      Frequency
                    </div>
                    <div className="text-2xl font-bold" style={{ color: colors.text }}>
                      {cluster.frequency}×
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 mb-4">
                  <span
                    className="px-3 py-1 text-xs font-bold"
                    style={{
                      background: colors.bg,
                      color: colors.text,
                    }}
                  >
                    {cluster.severity} Severity
                  </span>
                  <span className="text-xs" style={{ color: 'var(--text-tertiary)' }}>
                    {cluster.impact}
                  </span>
                </div>

                <button
                  onClick={() => onViewFixPlan(cluster)}
                  className="w-full px-4 py-2.5 text-xs font-bold transition-opacity hover:opacity-90"
                  style={{
                    background: cluster.severity === 'High' ? '#dc2626' : 'var(--accent-primary)',
                    color: '#ffffff',
                  }}
                >
                  View Fix Plan
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Card View - Visual Grid */}
      {viewMode === 'cards' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {mistakeClusters.map((cluster, idx) => {
            const colors = getSeverityColor(cluster.severity);

            return (
              <div
                key={idx}
                className="relative"
                style={{
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-soft)',
                  boxShadow: '0 1px 3px rgba(0, 0, 0, 0.05)',
                }}
              >
                {/* Severity Color Strip */}
                <div
                  className="absolute top-0 left-0 right-0 h-1"
                  style={{ background: colors.border }}
                />

                <div className="p-5 pt-6">
                  {/* Category Title */}
                  <div className="text-sm font-bold mb-3" style={{ color: 'var(--text-primary)' }}>
                    {cluster.cluster}
                  </div>

                  {/* Frequency - Large but Muted */}
                  <div className="mb-4">
                    <div className="text-4xl font-bold mb-1" style={{ color: colors.text }}>
                      {cluster.frequency}×
                    </div>
                    <div className="text-[10px] uppercase tracking-wider" style={{ color: 'var(--text-tertiary)' }}>
                      Occurrences
                    </div>
                  </div>

                  {/* Subtopics - Stacked Tags */}
                  <div className="flex flex-wrap gap-1.5 mb-4">
                    {cluster.topics.map((topic, tidx) => (
                      <span
                        key={tidx}
                        className="px-2 py-0.5 text-[10px] font-semibold"
                        style={{
                          background: 'var(--bg-secondary)',
                          color: 'var(--text-secondary)',
                        }}
                      >
                        {topic}
                      </span>
                    ))}
                  </div>

                  {/* Severity Badge */}
                  <div className="flex items-center justify-between mb-4 pb-4" style={{ borderBottom: '1px solid var(--border-soft)' }}>
                    <span
                      className="px-2 py-1 text-[10px] font-bold"
                      style={{
                        background: colors.bg,
                        color: colors.text,
                      }}
                    >
                      {cluster.severity}
                    </span>
                    <span className="text-[10px] font-semibold" style={{ color: 'var(--text-tertiary)' }}>
                      {cluster.impact}
                    </span>
                  </div>

                  {/* CTA Button */}
                  <button
                    onClick={() => onViewFixPlan(cluster)}
                    className="w-full px-4 py-2.5 text-xs font-bold transition-opacity hover:opacity-90"
                    style={{
                      background: cluster.severity === 'High' ? '#dc2626' : 'var(--accent-primary)',
                      color: '#ffffff',
                    }}
                  >
                    Fix Now
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}