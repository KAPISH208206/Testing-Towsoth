import { Shield, FileText, AlertTriangle, Clock } from "lucide-react";

export function Governance() {
  return (
    <div className="flex-1 overflow-y-auto bg-[#f5f6f8]">
      <div className="p-6 border-b border-[#e8eaed] bg-white">
        <div className="max-w-[1200px] mx-auto">
          <h1 className="text-[#1f2937] mb-1">Governance & Policies</h1>
          <p className="text-[13px] text-[#6b7280]">Honest status: none of this is built yet</p>
        </div>
      </div>

      <div className="p-6">
        <div className="max-w-[1200px] mx-auto space-y-5">
          <div className="bg-red-50 border border-red-200 rounded p-5">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
              <div>
                <h2 className="text-red-800 font-medium mb-2">Previously misleading — now corrected</h2>
                <p className="text-[13px] text-red-700 leading-relaxed">
                  This page previously displayed specific, named regulatory and security certifications — SOC 2
                  Type II, ISO 27001, GDPR, FERPA, COPPA — each marked "Certified" or "Verified" with fabricated
                  audit dates. None of these certifications have actually been obtained. This platform has not
                  undergone any of these audits. Claiming otherwise could have real legal and business
                  consequences if anyone relied on it, which is why this page was rebuilt rather than adjusted.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-5">
            <div className="bg-white border border-[#e8eaed] rounded p-5">
              <div className="flex items-center gap-2 mb-3">
                <Shield className="w-4 h-4 text-[#6b7280]" />
                <h2 className="text-[#1f2937]">Compliance Certifications</h2>
              </div>
              <p className="text-[13px] text-[#6b7280]">
                No compliance certifications (SOC 2, ISO 27001, GDPR, FERPA, COPPA, or otherwise) have been
                obtained for this platform. No certification-tracking system exists here.
              </p>
            </div>

            <div className="bg-white border border-[#e8eaed] rounded p-5">
              <div className="flex items-center gap-2 mb-3">
                <FileText className="w-4 h-4 text-[#6b7280]" />
                <h2 className="text-[#1f2937]">Policy Management</h2>
              </div>
              <p className="text-[13px] text-[#6b7280]">
                No formal policy documents (privacy policy, acceptable use, security policy, etc.) are drafted,
                versioned, or stored in this platform yet.
              </p>
            </div>

            <div className="bg-white border border-[#e8eaed] rounded p-5">
              <div className="flex items-center gap-2 mb-3">
                <AlertTriangle className="w-4 h-4 text-[#6b7280]" />
                <h2 className="text-[#1f2937]">Risk Register</h2>
              </div>
              <p className="text-[13px] text-[#6b7280]">
                No formal risk-tracking process (severity, probability, mitigation status) exists in this
                platform yet.
              </p>
            </div>

            <div className="bg-white border border-[#e8eaed] rounded p-5">
              <div className="flex items-center gap-2 mb-3">
                <Clock className="w-4 h-4 text-[#6b7280]" />
                <h2 className="text-[#1f2937]">Service Level Agreements</h2>
              </div>
              <p className="text-[13px] text-[#6b7280]">
                No uptime, latency, or support-response monitoring is instrumented in this platform yet, so no
                real SLA metrics can be reported. (Emergency Controls does report real database connectivity —
                see that section for what's actually monitored today.)
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
