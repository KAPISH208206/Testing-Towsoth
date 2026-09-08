import { Brain, Activity, Shield, Lock } from "lucide-react";
import { useEffect, useState } from "react";
import { superAdminApi } from "../services/apiClient";

interface ApiResponse<T> { success: boolean; data: T }
interface AIModule {
  id: string;
  name: string;
  description: string;
  model: string;
  provider: string;
  gatedBy: string | null;
  totalRequests: number;
  requestsLast30d: number;
}
interface AIUsageData {
  totalRequestsAllTime: number;
  totalRequestsLast30d: number;
  institutionsWithAIScoringEnabled: number;
  modules: AIModule[];
}

export function AIControlCenter() {
  const [data, setData] = useState<AIUsageData | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    superAdminApi
      .get<ApiResponse<AIUsageData>>("/ai-usage")
      .then((res) => setData(res.data))
      .finally(() => setIsLoading(false));
  }, []);

  return (
    <div className="flex-1 overflow-y-auto bg-[#f5f6f8] p-6">
      <div className="max-w-[1600px] mx-auto space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-[#1f2937] mb-1">AI Infrastructure</h1>
          <p className="text-[13px] text-[#6b7280]">Real usage across this platform's actual AI integrations</p>
        </div>

        {isLoading ? (
          <div className="bg-white border border-[#e8eaed] rounded p-8 text-center text-[13px] text-[#6b7280]">
            Loading real AI usage data…
          </div>
        ) : !data ? (
          <div className="bg-white border border-[#e8eaed] rounded p-8 text-center text-[13px] text-red-600">
            Couldn't load AI usage data.
          </div>
        ) : (
          <>
            {/* Overview Cards — real */}
            <div className="grid grid-cols-3 gap-4">
              <div className="bg-white border border-[#e8eaed] rounded p-4">
                <div className="flex items-center justify-between mb-2.5">
                  <Brain className="w-4 h-4 text-[#1e40af]" />
                  <span className="text-[12px] text-emerald-700 font-medium">Anthropic only</span>
                </div>
                <div className="text-[24px] text-[#1f2937] mb-1 font-semibold tracking-tight">{data.modules.length}</div>
                <div className="text-[12px] text-[#6b7280]">Real AI Integrations</div>
              </div>

              <div className="bg-white border border-[#e8eaed] rounded p-4">
                <div className="flex items-center justify-between mb-2.5">
                  <Activity className="w-4 h-4 text-[#1e40af]" />
                </div>
                <div className="text-[24px] text-[#1f2937] mb-1 font-semibold tracking-tight">{data.totalRequestsLast30d.toLocaleString()}</div>
                <div className="text-[12px] text-[#6b7280]">Real Requests (Last 30 Days)</div>
              </div>

              <div className="bg-white border border-[#e8eaed] rounded p-4">
                <div className="flex items-center justify-between mb-2.5">
                  <Shield className="w-4 h-4 text-[#1e40af]" />
                </div>
                <div className="text-[24px] text-[#1f2937] mb-1 font-semibold tracking-tight">{data.institutionsWithAIScoringEnabled}</div>
                <div className="text-[12px] text-[#6b7280]">Institutions With AI Scoring Enabled</div>
              </div>
            </div>

            {/* AI Modules List — real */}
            <div className="bg-white border border-[#e8eaed] rounded">
              <div className="p-5 border-b border-[#e8eaed]">
                <h2 className="text-[#1f2937]">Real AI Integrations</h2>
                <p className="text-[12px] text-[#6b7280] mt-1">
                  Every AI feature this platform actually has — nothing more
                </p>
              </div>
              <div className="divide-y divide-[#e8eaed]">
                {data.modules.map((module) => (
                  <div key={module.id} className="p-5 hover:bg-[#fafbfc]">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 bg-[#f5f6f8] rounded flex items-center justify-center">
                          <Brain className="w-4 h-4 text-[#1e40af]" />
                        </div>
                        <div>
                          <h3 className="text-[13px] text-[#1f2937] mb-0.5 font-medium">{module.name}</h3>
                          <div className="flex items-center gap-2 text-[12px] text-[#6b7280]">
                            <span className="px-2 py-0.5 bg-[#f5f6f8] rounded text-[#1f2937] font-medium">{module.model}</span>
                            <span>{module.provider}</span>
                            {module.gatedBy && (
                              <span className="flex items-center gap-1 text-emerald-700">
                                <Lock className="w-3 h-3" /> Gated by "{module.gatedBy}"
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-[13px] text-[#1f2937] font-medium">{module.requestsLast30d.toLocaleString()} / 30d</div>
                        <div className="text-[11px] text-[#9ca3af]">{module.totalRequests.toLocaleString()} all-time</div>
                      </div>
                    </div>
                    <p className="text-[12px] text-[#6b7280] mt-1">{module.description}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Honest note replacing the fake multi-vendor / bias / PII sections */}
            <div className="bg-[#fef3c7] border border-[#fcd34d] p-4 rounded">
              <p className="text-[13px] text-[#92400e]">
                This platform integrates a single AI provider (Anthropic) for the three real features above. No
                OpenAI, Google, or custom ML models are used anywhere. There's no automated bias-detection or
                PII-filtering system to report on yet — real data protection here comes from institution-scoping
                (an institution's data is never sent in another institution's AI request) rather than a
                separate compliance layer.
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
