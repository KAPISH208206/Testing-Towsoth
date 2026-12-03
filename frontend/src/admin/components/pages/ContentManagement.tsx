import { useState } from 'react';
import { Upload, FileText, Trash2, ExternalLink, X } from 'lucide-react';
import { UploadContentModal } from '../modals/UploadContentModal';
import { FilterBar } from '../filters/FilterBar';
import { useContentManagementData } from '../../hooks/useContentManagementData';
import { useData } from '../../contexts/DataContext';
import { useToast } from '../../contexts/ToastContext';

type ConfirmDelete = { id: string; title: string } | null;

export function ContentManagement() {
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<ConfirmDelete>(null);
  const {
    selectedTab,
    setSelectedTab,
    setActiveFilters,
    content,
    filteredContent,
    filterConfigs,
    stats,
    refetch,
  } = useContentManagementData();
  const { deleteContent } = useData();
  const { success, error } = useToast();

  const byType = content.reduce<Record<string, number>>((acc, item) => {
    acc[item.type] = (acc[item.type] || 0) + 1;
    return acc;
  }, {});
  const byTypeList = Object.entries(byType)
    .map(([type, count]) => ({ type, count, percentage: content.length ? Math.round((count / content.length) * 100) : 0 }))
    .sort((a, b) => b.count - a.count);

  const handleDelete = (id: string, title: string) => {
    setConfirmDelete({ id, title });
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    const { id } = confirmDelete;
    setConfirmDelete(null);
    try {
      await deleteContent(id);
      success('Content deleted');
    } catch (err) {
      error(err instanceof Error ? err.message : 'Failed to delete content.');
    }
  };

  return (
    <div className="p-6">
      {/* Inline confirm dialog */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-lg shadow-xl p-6 max-w-sm w-full mx-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-[15px] font-semibold text-[#1f2937]">Delete content?</h2>
              <button onClick={() => setConfirmDelete(null)} className="p-1 hover:bg-gray-100 rounded">
                <X className="w-4 h-4 text-[#6b7280]" />
              </button>
            </div>
            <p className="text-[13px] text-[#6b7280] mb-5">
              Delete &quot;{confirmDelete.title}&quot;? This can't be undone.
            </p>
            <div className="flex justify-end gap-3">
              <button onClick={() => setConfirmDelete(null)} className="px-4 py-2 text-[13px] font-medium text-[#374151] bg-[#f3f4f6] hover:bg-[#e5e7eb] rounded">Cancel</button>
              <button onClick={handleConfirmDelete} className="px-4 py-2 text-[13px] font-medium text-white bg-red-600 hover:bg-red-700 rounded">Delete</button>
            </div>
          </div>
        </div>
      )}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-[20px] text-[#111827] mb-1">Course Content Management</h1>
          <p className="text-[13px] text-[#6b7280]">Upload and manage learning materials for your students</p>
        </div>
        <button
          className="px-4 py-2 bg-[#111827] text-white text-[13px] hover:bg-[#374151] transition-colors flex items-center gap-2"
          onClick={() => setIsUploadModalOpen(true)}
        >
          <Upload className="w-4 h-4" />
          Upload Content
        </button>
      </div>

      <div className="grid grid-cols-4 gap-4 mb-6">
        <div className="bg-white border border-[#d1d5db] p-4">
          <p className="text-[11px] text-[#6b7280] uppercase tracking-wider mb-2">Total Content</p>
          <p className="text-[28px] text-[#111827]">{stats.total}</p>
        </div>
        <div className="bg-white border border-[#d1d5db] p-4">
          <p className="text-[11px] text-[#6b7280] uppercase tracking-wider mb-2">Published</p>
          <p className="text-[28px] text-[#059669]">{stats.published}</p>
        </div>
        <div className="bg-white border border-[#d1d5db] p-4">
          <p className="text-[11px] text-[#6b7280] uppercase tracking-wider mb-2">Draft</p>
          <p className="text-[28px] text-[#d97706]">{stats.draft}</p>
        </div>
        <div className="bg-white border border-[#d1d5db] p-4">
          <p className="text-[11px] text-[#6b7280] uppercase tracking-wider mb-2">This Month</p>
          <p className="text-[28px] text-[#111827]">{stats.thisMonth}</p>
        </div>
      </div>

      <div className="bg-white border-b border-[#d1d5db] mb-4">
        <div className="flex gap-6 px-6">
          {[
            { id: 'all', label: 'All Content' },
            { id: 'published', label: 'Published' },
            { id: 'draft', label: 'Draft' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setSelectedTab(tab.id)}
              className={`py-3 text-[13px] border-b-2 transition-colors ${
                selectedTab === tab.id
                  ? 'border-[#111827] text-[#111827]'
                  : 'border-transparent text-[#6b7280] hover:text-[#374151]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <FilterBar
        filters={filterConfigs}
        onFiltersChange={setActiveFilters}
        resultCount={filteredContent.length}
        totalCount={content.length}
        storageKey="content-filters"
      />

      <div className="bg-white border border-[#d1d5db]">
        {filteredContent.length === 0 ? (
          <div className="py-16 text-center">
            <p className="text-[15px] text-[#6b7280] mb-2">
              {content.length === 0 ? 'No content uploaded yet' : 'No content matches your filters'}
            </p>
            {content.length === 0 && (
              <p className="text-[13px] text-[#9ca3af]">Click "Upload Content" to add your first resource</p>
            )}
          </div>
        ) : (
        <div className="overflow-x-auto">
          <table className="w-full" style={{ tableLayout: 'fixed' }}>
            <colgroup>
              <col style={{ width: '34%' }} />
              <col style={{ width: '14%' }} />
              <col style={{ width: '16%' }} />
              <col style={{ width: '14%' }} />
              <col style={{ width: '12%' }} />
              <col style={{ width: '10%' }} />
            </colgroup>
            <thead className="bg-[#f9fafb] border-b border-[#d1d5db]">
              <tr>
                <th className="px-5 py-3 text-left text-[11px] text-[#6b7280] uppercase tracking-wider">Content Title</th>
                <th className="px-5 py-3 text-left text-[11px] text-[#6b7280] uppercase tracking-wider">Type</th>
                <th className="px-5 py-3 text-left text-[11px] text-[#6b7280] uppercase tracking-wider">Subject</th>
                <th className="px-5 py-3 text-left text-[11px] text-[#6b7280] uppercase tracking-wider">Date</th>
                <th className="px-5 py-3 text-center text-[11px] text-[#6b7280] uppercase tracking-wider">Status</th>
                <th className="px-5 py-3 text-center text-[11px] text-[#6b7280] uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredContent.map((item) => (
                <tr key={item.id} className="border-b border-[#e5e7eb] hover:bg-[#f9fafb] transition-colors">
                  <td className="px-5 py-4 align-middle">
                    <div className="flex items-start gap-3">
                      <FileText className="w-4 h-4 text-[#6b7280] flex-shrink-0 mt-0.5" />
                      <span className="text-[13px] text-[#111827] leading-relaxed">{item.title}</span>
                    </div>
                  </td>
                  <td className="px-5 py-4 align-middle">
                    <span className="text-[13px] text-[#6b7280] block truncate">{item.type}</span>
                  </td>
                  <td className="px-5 py-4 align-middle">
                    <span className="text-[13px] text-[#374151] block truncate">{item.subject}</span>
                  </td>
                  <td className="px-5 py-4 align-middle">
                    <span className="text-[13px] text-[#6b7280] whitespace-nowrap">
                      {new Date(item.uploadDate).toLocaleDateString()}
                    </span>
                  </td>
                  <td className="px-5 py-4 align-middle">
                    <div className="flex items-center justify-center">
                      <span
                        className={`inline-flex items-center px-2.5 py-1 text-[11px] whitespace-nowrap ${
                          item.status === 'Published'
                            ? 'bg-[#d1fae5] border border-[#86efac] text-[#059669]'
                            : 'bg-[#fef3c7] border border-[#fcd34d] text-[#d97706]'
                        }`}
                      >
                        {item.status}
                      </span>
                    </div>
                  </td>
                  <td className="px-5 py-4 align-middle">
                    <div className="flex items-center justify-center gap-3">
                      {item.url && /^https?:\/\//i.test(item.url) && (
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[12px] text-[#3b82f6] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
                        >
                          <ExternalLink className="w-3 h-3 flex-shrink-0" />
                          View
                        </a>
                      )}
                      <button
                        onClick={() => handleDelete(item.id, item.title)}
                        className="text-[12px] text-[#dc2626] hover:underline inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-3 h-3" />
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        )}
      </div>

      {content.length > 0 && (
        <div className="mt-6 bg-white border border-[#d1d5db] p-6">
          <h2 className="text-[15px] text-[#111827] mb-4">Content by Type</h2>
          <div className="space-y-3">
            {byTypeList.map((item) => (
              <div key={item.type}>
                <div className="flex justify-between mb-1">
                  <span className="text-[13px] text-[#374151]">{item.type}</span>
                  <span className="text-[13px] text-[#6b7280]">{item.count}</span>
                </div>
                <div className="h-2 bg-[#e5e7eb]">
                  <div className="h-full bg-[#3b82f6]" style={{ width: `${item.percentage}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <UploadContentModal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        onSuccess={() => {
          refetch();
          setIsUploadModalOpen(false);
        }}
      />
    </div>
  );
}
