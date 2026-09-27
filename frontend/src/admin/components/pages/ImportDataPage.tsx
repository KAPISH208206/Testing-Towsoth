import { useEffect, useMemo, useState } from 'react';
import { Upload, Database, History, FileText, Download, CheckCircle } from 'lucide-react';
import { DataImportWizard, downloadImportTemplate, IMPORT_TEMPLATES, type DataType } from '../import/DataImportWizard';
import { useData } from '../../contexts/DataContext';
import { adminApi } from '../../services/apiClient';
import type { RecentActivityItem } from '../../data/entities';

type TabType = 'import' | 'history' | 'templates';

const TEMPLATE_INFO: Array<{ type: DataType; name: string; description: string }> = [
  { type: 'academic', name: 'Academic structure', description: 'Streams and batches — import these first so students can be placed in batches.' },
  { type: 'students', name: 'Students', description: 'Stream and Batch must match existing names exactly. Each student gets a temporary password.' },
  { type: 'faculty', name: 'Faculty', description: 'Each faculty member gets a temporary password; assign subjects afterwards in Faculty.' },
  { type: 'staff', name: 'Staff', description: 'HR records for non-teaching staff (no sign-in).' },
];

// Audit-log actions that represent a record being added to the institution.
const ADDED_ACTIONS: Record<string, string> = {
  'student.created': 'Student',
  'student.self_joined': 'Student (joining link)',
  'faculty.created': 'Faculty',
  'staff.created': 'Staff',
  'stream.created': 'Stream',
  'batch.created': 'Batch',
};

export function ImportDataPage() {
  const [activeTab, setActiveTab] = useState<TabType>('import');
  const [isWizardOpen, setIsWizardOpen] = useState(false);
  const { students, faculty, staff, batches } = useData();
  const [activity, setActivity] = useState<RecentActivityItem[] | null>(null);
  const [activityError, setActivityError] = useState<string | null>(null);

  // The real audit trail of records added to this institution (by any
  // route: import wizard, forms, or joining links).
  const loadActivity = () => {
    setActivityError(null);
    adminApi
      .get<{ data: { activity: RecentActivityItem[] } }>('/data/recent-activity?limit=100')
      .then((res) => setActivity(res.data.activity))
      .catch((err) => setActivityError(err instanceof Error ? err.message : 'Failed to load history.'));
  };
  useEffect(loadActivity, []);

  const addedRecords = useMemo(() => (activity ?? []).filter((a) => ADDED_ACTIONS[a.action]), [activity]);
  const lastAdded = addedRecords[0]?.timestamp;

  return (
    <div className="p-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Database className="w-5 h-5 text-[#6b7280]" />
            <h1 className="text-[20px] text-[#111827]">Import Data</h1>
          </div>
          <p className="text-[13px] text-[#6b7280]">Add streams, batches, students, faculty and staff in bulk from CSV files</p>
        </div>
        <button
          onClick={() => setIsWizardOpen(true)}
          className="px-4 py-2 bg-[#111827] text-white text-[13px] hover:bg-[#374151] transition-colors flex items-center gap-2 self-start"
        >
          <Upload className="w-4 h-4" />
          Start Import
        </button>
      </div>

      {/* Real counts */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {[
          { label: 'Students', value: students.length },
          { label: 'Faculty', value: faculty.length },
          { label: 'Staff', value: staff.length },
          { label: 'Last record added', value: lastAdded ? new Date(lastAdded).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—' },
        ].map((stat) => (
          <div key={stat.label} className="bg-white border border-[#d1d5db] p-4">
            <p className="text-[11px] text-[#6b7280] uppercase tracking-wider mb-2">{stat.label}</p>
            <p className={typeof stat.value === 'number' ? 'text-[28px] text-[#111827]' : 'text-[15px] text-[#111827] mt-2'}>{stat.value}</p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="bg-white border-b border-[#d1d5db] mb-4 overflow-x-auto">
        <div className="flex gap-6 px-6 min-w-max">
          {[
            { id: 'import' as TabType, label: 'Import Data', icon: Upload },
            { id: 'history' as TabType, label: 'Recently Added', icon: History },
            { id: 'templates' as TabType, label: 'Templates', icon: FileText },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                aria-pressed={activeTab === tab.id}
                className={`py-3 text-[13px] border-b-2 transition-colors flex items-center gap-2 ${
                  activeTab === tab.id ? 'border-[#111827] text-[#111827]' : 'border-transparent text-[#6b7280] hover:text-[#374151]'
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {activeTab === 'import' && (
        <div className="bg-white border border-[#d1d5db] p-8">
          <div className="max-w-2xl mx-auto text-center">
            <div className="w-16 h-16 bg-[#dbeafe] flex items-center justify-center mx-auto mb-4">
              <Upload className="w-8 h-8 text-[#3b82f6]" />
            </div>
            <h2 className="text-[17px] text-[#111827] mb-2">Import Your Data</h2>
            <p className="text-[13px] text-[#6b7280] mb-6">
              Upload CSV files to add records to your institution. Every row is validated and created through the same checks as the regular forms.
            </p>

            <div className="bg-[#f9fafb] border border-[#e5e7eb] p-6 mb-6 text-left">
              <h3 className="text-[13px] text-[#111827] font-medium mb-3">Before you start</h3>
              <ul className="text-[12px] text-[#6b7280] space-y-2">
                {[
                  'Download a template from the Templates tab — its column headers map automatically.',
                  batches.length === 0 ? 'You have no batches yet: import the Academic structure file first (or create batches), then students.' : 'Student rows must name an existing Stream and Batch exactly.',
                  'CSV files only. From Excel or Google Sheets use File → Save As / Download → CSV.',
                  'Up to 2,000 rows and 5 MB per file. New accounts get temporary passwords you can download after the import.',
                ].map((text) => (
                  <li key={text} className="flex items-start gap-2">
                    <CheckCircle className="w-4 h-4 text-[#059669] flex-shrink-0 mt-0.5" />
                    <span>{text}</span>
                  </li>
                ))}
              </ul>
            </div>

            <button
              onClick={() => setIsWizardOpen(true)}
              className="px-6 py-3 bg-[#3b82f6] hover:bg-[#2563eb] text-white text-[13px] transition-colors flex items-center justify-center gap-2 mx-auto"
            >
              <Upload className="w-4 h-4" />
              Start Import Wizard
            </button>
          </div>
        </div>
      )}

      {activeTab === 'history' && (
        <div className="bg-white border border-[#d1d5db]">
          {activityError ? (
            <div className="p-6 text-[13px] text-[#991b1b] flex items-center justify-between gap-4">
              <span>{activityError}</span>
              <button onClick={loadActivity} className="px-3 py-1.5 text-[12px] border border-[#fecaca] bg-white hover:bg-[#fff5f5]">Retry</button>
            </div>
          ) : activity === null ? (
            <div className="p-6 text-[13px] text-[#6b7280]">Loading…</div>
          ) : addedRecords.length === 0 ? (
            <div className="p-10 text-center text-[13px] text-[#6b7280]">No records have been added yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-[#f9fafb] border-b border-[#e5e7eb]">
                  <tr>
                    {['When', 'Type', 'Details', 'Added by'].map((h) => (
                      <th key={h} className="px-5 py-3 text-left text-[11px] text-[#6b7280] uppercase tracking-wider font-medium">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e5e7eb]">
                  {addedRecords.map((entry) => (
                    <tr key={entry.id} className="hover:bg-[#f9fafb]">
                      <td className="px-5 py-3 text-[13px] text-[#374151] whitespace-nowrap">{new Date(entry.timestamp).toLocaleString()}</td>
                      <td className="px-5 py-3 text-[13px] text-[#111827] whitespace-nowrap">{ADDED_ACTIONS[entry.action]}</td>
                      <td className="px-5 py-3 text-[13px] text-[#6b7280]">{entry.details}</td>
                      <td className="px-5 py-3 text-[13px] text-[#374151] whitespace-nowrap">{entry.user}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'templates' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {TEMPLATE_INFO.map((template) => (
            <div key={template.type} className="bg-white border border-[#d1d5db] p-5 flex flex-col">
              <div className="flex items-start gap-3 mb-3">
                <div className="w-10 h-10 bg-[#f3f4f6] flex items-center justify-center flex-shrink-0">
                  <FileText className="w-5 h-5 text-[#6b7280]" />
                </div>
                <div>
                  <h3 className="text-[14px] text-[#111827] mb-1">{template.name}</h3>
                  <p className="text-[12px] text-[#6b7280]">{template.description}</p>
                </div>
              </div>
              <p className="text-[11px] text-[#6b7280] mb-4 font-mono break-words">{IMPORT_TEMPLATES[template.type].split('\n')[0]}</p>
              <button
                onClick={() => downloadImportTemplate(template.type)}
                className="mt-auto w-full px-4 py-2 border border-[#d1d5db] text-[13px] text-[#374151] hover:bg-[#f9fafb] transition-colors flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4" />
                Download {template.type}_template.csv
              </button>
            </div>
          ))}
        </div>
      )}

      <DataImportWizard
        isOpen={isWizardOpen}
        onClose={() => setIsWizardOpen(false)}
        onSuccess={() => {
          setIsWizardOpen(false);
          loadActivity();
          setActiveTab('history');
        }}
      />
    </div>
  );
}
