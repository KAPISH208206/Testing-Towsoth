import { useEffect, useMemo, useState } from 'react';
import { Search, Filter, Download, AlertCircle } from 'lucide-react';
import { DataTable } from '../ui/DataTable';
import { StudentDetailModal } from '../modals/StudentDetailModal';
import { useStudentManagementData } from '../../hooks/useStudentManagementData';

const PAGE_SIZE = 5;

export function StudentManagement() {
  const {
    searchTerm,
    setSearchTerm,
    selectedFilter,
    setSelectedFilter,
    tableData,
    summary,
  } = useStudentManagementData();

  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, selectedFilter]);

  const totalPages = Math.max(1, Math.ceil(tableData.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedRows = useMemo(
    () => tableData.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [tableData, safePage]
  );
  const rangeStart = tableData.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(safePage * PAGE_SIZE, tableData.length);

  const columns = [
    { key: 'rollNo', label: 'Roll Number', width: '120px' },
    { key: 'name', label: 'Student Name', width: '200px' },
    { key: 'batch', label: 'Batch', width: '100px' },
    { key: 'attendance', label: 'Attendance', width: '100px', align: 'center' as const },
    { key: 'performance', label: 'GPA', width: '80px', align: 'center' as const },
    { key: 'riskBadge', label: 'Risk Level', width: '120px', align: 'center' as const },
    { key: 'trendIcon', label: 'Trend', width: '80px', align: 'center' as const },
    { key: 'status', label: 'Status', width: '100px' },
  ];

  // Exports exactly what's currently visible (respects the active search/
  // filter) — tableData still carries the plain-text fields (risk, trend)
  // underneath the JSX badge/icon versions used for display, via spread.
  const handleExport = () => {
    const headers = ['Roll Number', 'Student Name', 'Batch', 'Attendance', 'GPA', 'Risk Level', 'Trend', 'Status'];
    const rows = tableData.map((row) => [
      row.rollNo, row.name, row.batch, row.attendance, row.performance, row.risk, row.trend, row.status,
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `students-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="p-6">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-[20px] text-[#111827] mb-1">Student Management</h1>
        <p className="text-[13px] text-[#6b7280]">Monitor student performance, attendance, and engagement</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-5 gap-4 mb-6">
        <div className="bg-white border border-[#d1d5db] p-4">
          <p className="text-[11px] text-[#6b7280] uppercase tracking-wider mb-2">Total Students</p>
          <p className="text-[28px] text-[#111827]">{summary.totalStudents.toLocaleString()}</p>
        </div>
        <div className="bg-white border border-[#d1d5db] p-4">
          <p className="text-[11px] text-[#6b7280] uppercase tracking-wider mb-2">Active</p>
          <p className="text-[28px] text-[#111827]">{summary.activeStudents.toLocaleString()}</p>
        </div>
        <div className="bg-white border border-[#d1d5db] p-4">
          <p className="text-[11px] text-[#6b7280] uppercase tracking-wider mb-2">Avg. Attendance</p>
          <p className="text-[28px] text-[#111827]">{summary.averageAttendance.toFixed(1)}%</p>
        </div>
        <div className="bg-white border border-[#d1d5db] p-4">
          <p className="text-[11px] text-[#6b7280] uppercase tracking-wider mb-2">Avg. GPA</p>
          <p className="text-[28px] text-[#111827]">{summary.averageGpa.toFixed(1)}</p>
        </div>
        <div className="bg-white border border-[#d1d5db] p-4 border-[#f59e0b]">
          <p className="text-[11px] text-[#6b7280] uppercase tracking-wider mb-2">At Risk</p>
          <p className="text-[28px] text-[#dc2626]">{summary.atRiskStudents}</p>
        </div>
      </div>

      {/* Filters and Actions */}
      <div className="bg-white border border-[#d1d5db] p-4 mb-4">
        <div className="flex items-center gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-[#6b7280]" />
            <input
              type="text"
              placeholder="Search by name, roll number, or batch..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-[#d1d5db] text-[13px] focus:outline-none focus:border-[#374151]"
            />
          </div>
          <select
            value={selectedFilter}
            onChange={(e) => setSelectedFilter(e.target.value)}
            className="px-4 py-2 border border-[#d1d5db] text-[13px] focus:outline-none focus:border-[#374151]"
          >
            <option value="all">All Students</option>
            <option value="high-risk">High Risk</option>
            <option value="low-attendance">Low Attendance</option>
            <option value="high-performers">High Performers</option>
          </select>
          <button
            disabled
            title="Additional filter criteria beyond the dropdown above aren't built yet"
            className="px-4 py-2 border border-[#d1d5db] text-[13px] text-[#9ca3af] flex items-center gap-2 cursor-not-allowed"
          >
            <Filter className="w-4 h-4" />
            More Filters
          </button>
          <button
            onClick={handleExport}
            disabled={tableData.length === 0}
            className="px-4 py-2 bg-[#111827] text-white text-[13px] hover:bg-[#374151] transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Download className="w-4 h-4" />
            Export
          </button>
        </div>
      </div>

      {/* Risk Alerts */}
      <div className="bg-[#fef3c7] border border-[#fcd34d] p-4 mb-4 flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-[#d97706] shrink-0 mt-0.5" />
        <div>
          <p className="text-[13px] text-[#111827]">
            <strong>{summary.atRiskStudents} students flagged for academic risk.</strong> Review performance trends and attendance patterns.
          </p>
          <button className="text-[13px] text-[#d97706] hover:underline mt-1">View detailed report →</button>
        </div>
      </div>

      {/* Student Table */}
      <DataTable
        columns={columns}
        data={paginatedRows}
        onRowClick={(row) => setSelectedStudentId(row.id as string)}
      />

      {/* Pagination */}
      <div className="mt-4 flex items-center justify-between">
        <p className="text-[13px] text-[#6b7280]">
          Showing {rangeStart}-{rangeEnd} of {tableData.length} students
        </p>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            disabled={safePage <= 1}
            className="px-3 py-1.5 border border-[#d1d5db] text-[13px] hover:bg-[#f9fafb] disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-transparent"
          >
            Previous
          </button>
          <span className="px-3 py-1.5 text-[13px] text-[#374151]">
            Page {safePage} of {totalPages}
          </span>
          <button
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            disabled={safePage >= totalPages}
            className="px-3 py-1.5 border border-[#d1d5db] text-[13px] hover:bg-[#f9fafb] disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-transparent"
          >
            Next
          </button>
        </div>
      </div>

      {selectedStudentId && (
        <StudentDetailModal
          isOpen={!!selectedStudentId}
          onClose={() => setSelectedStudentId(null)}
          studentId={selectedStudentId}
        />
      )}
    </div>
  );
}
