import { useEffect, useState } from 'react';
import { Trophy, TrendingUp, Globe, Users } from 'lucide-react';
import { adminApi } from '../../services/apiClient';

interface MetricBenchmark {
  yourValue: number;
  rank: number;
  outOf: number;
  peerAverage: number;
  topDecileAverage: number;
}

interface BenchmarkResponse {
  totalInstitutions: number;
  hasEnoughData: boolean;
  attendance: MetricBenchmark | null;
  assessmentScore: MetricBenchmark | null;
}

interface ApiResponse<T> { success: boolean; data: T; }

export function TowsothGlobal() {
  const [benchmark, setBenchmark] = useState<BenchmarkResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    adminApi
      .get<ApiResponse<BenchmarkResponse>>('/data/global-benchmark')
      .then((res) => setBenchmark(res.data))
      .catch((err) => setLoadError(err instanceof Error ? err.message : 'Failed to load benchmark.'))
      .finally(() => setIsLoading(false));
  }, []);

  const renderMetricCard = (label: string, metric: MetricBenchmark | null, unit: string) => {
    if (!metric) {
      return (
        <div className="bg-white border border-[#d1d5db] p-4">
          <p className="text-[11px] text-[#6b7280] uppercase tracking-wider mb-2">{label}</p>
          <p className="text-[13px] text-[#9ca3af]">Not enough real data yet to compare</p>
        </div>
      );
    }
    const percentile = Math.round(((metric.outOf - metric.rank + 1) / metric.outOf) * 100);
    return (
      <div className="bg-white border border-[#d1d5db] p-4">
        <p className="text-[11px] text-[#6b7280] uppercase tracking-wider mb-2">{label}</p>
        <p className="text-[28px] text-[#111827]">{metric.yourValue}{unit}</p>
        <p className="text-[12px] text-[#6b7280] mt-1">
          Rank #{metric.rank} of {metric.outOf} · Top {100 - percentile < 1 ? '1' : 100 - percentile}%
        </p>
      </div>
    );
  };

  return (
    <div className="p-6">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center gap-2 mb-2">
          <Globe className="w-5 h-5 text-[#374151]" />
          <h1 className="text-[20px] text-[#111827]">Towsoth Global</h1>
          <span className="px-2 py-0.5 bg-[#e0e7ff] border border-[#a5b4fc] text-[#4f46e5] text-[11px]">READ-ONLY</span>
        </div>
        <p className="text-[13px] text-[#6b7280]">
          Real, anonymized comparison against other institutions using this platform
        </p>
      </div>

      {isLoading && <p className="text-[13px] text-[#9ca3af]">Loading real benchmark data…</p>}
      {loadError && <p className="text-[13px] text-[#dc2626]">{loadError}</p>}

      {!isLoading && !loadError && benchmark && (
        <>
          {/* Real platform scale — no fabricated "4,823 institutions worldwide" */}
          <div className="bg-white border-2 border-[#3b82f6] p-6 mb-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] text-[#6b7280] uppercase tracking-wider mb-1">Institutions on This Platform</p>
                <p className="text-[48px] text-[#111827] leading-none">{benchmark.totalInstitutions}</p>
                <p className="text-[13px] text-[#6b7280] mt-2">
                  {benchmark.totalInstitutions <= 1
                    ? "You're currently the only institution — comparisons will appear as more join."
                    : 'Real comparisons below are anonymized: no institution names are ever shown.'}
                </p>
              </div>
              <Trophy className="w-16 h-16 text-[#f59e0b]" />
            </div>
          </div>

          {!benchmark.hasEnoughData ? (
            <div className="bg-white border border-[#d1d5db] p-8 text-center">
              <Users className="w-10 h-10 text-[#d1d5db] mx-auto mb-3" />
              <p className="text-[13px] text-[#6b7280]">
                Not enough real attendance or assessment data exists yet — across any institution — to compute a
                meaningful comparison.
              </p>
            </div>
          ) : (
            <>
              {/* Real Rankings */}
              <div className="grid grid-cols-2 gap-4 mb-6">
                {renderMetricCard('Average Attendance', benchmark.attendance, '%')}
                {renderMetricCard('Average Assessment Score', benchmark.assessmentScore, '%')}
              </div>

              {/* Real Peer Benchmarks table */}
              <div className="bg-white border border-[#d1d5db] p-6">
                <h2 className="text-[15px] text-[#111827] mb-4">Peer Institution Benchmarks</h2>
                <table className="w-full">
                  <thead className="bg-[#f9fafb] border-b border-[#d1d5db]">
                    <tr>
                      <th className="px-4 py-3 text-left text-[11px] text-[#6b7280] uppercase tracking-wider">Metric</th>
                      <th className="px-4 py-3 text-center text-[11px] text-[#6b7280] uppercase tracking-wider">Your Institution</th>
                      <th className="px-4 py-3 text-center text-[11px] text-[#6b7280] uppercase tracking-wider">Peer Average</th>
                      <th className="px-4 py-3 text-center text-[11px] text-[#6b7280] uppercase tracking-wider">Top 10%</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      { label: 'Average Attendance', metric: benchmark.attendance, unit: '%' },
                      { label: 'Average Assessment Score', metric: benchmark.assessmentScore, unit: '%' },
                    ].map(({ label, metric, unit }) => (
                      <tr key={label} className="border-b border-[#e5e7eb]">
                        <td className="px-4 py-3 text-[13px] text-[#374151]">{label}</td>
                        {metric ? (
                          <>
                            <td className="px-4 py-3 text-center text-[13px] text-[#111827]">{metric.yourValue}{unit}</td>
                            <td className="px-4 py-3 text-center text-[13px] text-[#6b7280]">{metric.peerAverage}{unit}</td>
                            <td className="px-4 py-3 text-center text-[13px] text-[#6b7280]">{metric.topDecileAverage}{unit}</td>
                          </>
                        ) : (
                          <td colSpan={3} className="px-4 py-3 text-center text-[12px] text-[#9ca3af]">Not enough data yet</td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="text-[11px] text-[#9ca3af] mt-3">
                  <TrendingUp className="w-3 h-3 inline mr-1" />
                  Computed from real attendance and assessment records across every institution on this platform —
                  no institution's identity is ever revealed to another.
                </p>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
