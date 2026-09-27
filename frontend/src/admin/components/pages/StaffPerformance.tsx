import { useState } from 'react';
import { Search, X, Star, Users, Filter, SlidersHorizontal } from 'lucide-react';
import { useStaffPerformanceData } from '../../hooks/useStaffPerformanceData';
import { useEscapeKey } from '../../hooks/useEscapeKey';

export function StaffPerformance() {
  const {
    isLoading,
    searchTerm,
    setSearchTerm,
    showFilters,
    setShowFilters,
    selectedDepartments,
    minOverallScore,
    setMinOverallScore,
    sortBy,
    setSortBy,
    departments,
    sortedStaff,
    allStaff,
    activeFiltersCount,
    resetFilters,
    toggleDepartment,
    submitReview,
  } = useStaffPerformanceData();

  const [reviewTargetId, setReviewTargetId] = useState<string | null>(null);
  useEscapeKey(reviewTargetId !== null, () => setReviewTargetId(null));
  const [period, setPeriod] = useState('');
  const [productivity, setProductivity] = useState(3);
  const [punctuality, setPunctuality] = useState(3);
  const [teamwork, setTeamwork] = useState(3);
  const [initiative, setInitiative] = useState(3);
  const [comments, setComments] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const renderStars = (rating: number | null) => {
    if (rating === null) return <span className="text-[11px] text-[#9ca3af]">No review yet</span>;
    return (
      <div className="flex items-center gap-0.5 flex-shrink-0">
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            className={`w-3 h-3 flex-shrink-0 ${
              star <= Math.round(rating) ? 'fill-[#f59e0b] text-[#f59e0b]' : 'text-[#d1d5db]'
            }`}
          />
        ))}
      </div>
    );
  };

  const openReviewForm = (staffMemberId: string) => {
    setReviewTargetId(staffMemberId);
    setPeriod('');
    setProductivity(3);
    setPunctuality(3);
    setTeamwork(3);
    setInitiative(3);
    setComments('');
  };

  const handleSubmitReview = async () => {
    if (!reviewTargetId || !period.trim()) return;
    setIsSubmitting(true);
    try {
      await submitReview(reviewTargetId, { period: period.trim(), productivity, punctuality, teamwork, initiative, comments: comments.trim() });
      setReviewTargetId(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="p-6">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-[20px] text-[#111827] mb-1">Staff Performance & Evaluation</h1>
        <p className="text-[13px] text-[#6b7280]">
          Filter, compare, and record real performance reviews for staff
        </p>
      </div>

      {/* Search & Sort Bar */}
      <div className="bg-white border border-[#d1d5db] p-4 mb-6 flex items-center gap-4">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-[#6b7280]" />
          <input
            type="text"
            placeholder="Search by name, staff ID, or department..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-[#d1d5db] text-[13px] focus:outline-none focus:border-[#374151]"
          />
        </div>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as 'overall' | 'productivity' | 'punctuality')}
          className="px-4 py-2 border border-[#d1d5db] text-[13px] focus:outline-none focus:border-[#374151] min-w-[200px]"
        >
          <option value="overall">Highest Overall Score First</option>
          <option value="productivity">Best Productivity</option>
          <option value="punctuality">Best Punctuality</option>
        </select>
        <button
          onClick={() => setShowFilters(!showFilters)}
          className="px-4 py-2 border border-[#d1d5db] text-[13px] hover:bg-[#f9fafb] flex items-center gap-2"
        >
          <SlidersHorizontal className="w-4 h-4" />
          Filters
          {activeFiltersCount > 0 && (
            <span className="bg-[#111827] text-white text-[11px] px-1.5 py-0.5 rounded">
              {activeFiltersCount}
            </span>
          )}
        </button>
      </div>

      <div className="flex gap-6">
        {/* Filters Sidebar */}
        {showFilters && (
          <div className="w-80 flex-shrink-0">
            <div className="bg-white border border-[#d1d5db] p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-[15px] text-[#111827]">Filter Criteria</h2>
                <button onClick={resetFilters} className="text-[13px] text-[#6b7280] hover:text-[#111827] flex items-center gap-1">
                  <X className="w-4 h-4" />
                  Reset
                </button>
              </div>

              <div className="space-y-6">
                <div>
                  <label className="text-[12px] text-[#374151] mb-3 block uppercase tracking-wider">Department</label>
                  <div className="space-y-2">
                    {departments.length === 0 && <p className="text-[12px] text-[#9ca3af]">No staff yet.</p>}
                    {departments.map((dept) => (
                      <label key={dept} className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={selectedDepartments.includes(dept)}
                          onChange={() => toggleDepartment(dept)}
                          className="w-4 h-4 border-[#d1d5db] text-[#111827] focus:ring-0"
                        />
                        <span className="text-[13px] text-[#374151]">{dept}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-[12px] text-[#374151] uppercase tracking-wider">Min. Overall Score</label>
                    <span className="text-[13px] text-[#111827]">{minOverallScore.toFixed(1)}</span>
                  </div>
                  <input
                    type="range"
                    min="1"
                    max="5"
                    step="0.1"
                    value={minOverallScore}
                    onChange={(e) => setMinOverallScore(parseFloat(e.target.value))}
                    className="w-full h-2 bg-[#e5e7eb] rounded-lg appearance-none cursor-pointer"
                  />
                  <div className="flex justify-between text-[11px] text-[#6b7280] mt-1">
                    <span>1</span>
                    <span>5</span>
                  </div>
                  <p className="text-[10px] text-[#9ca3af] mt-1">Staff with no review yet are always shown</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Staff Performance Cards Grid */}
        <div className="flex-1">
          <div className="mb-4">
            <p className="text-[13px] text-[#6b7280]">
              {isLoading ? 'Loading…' : `Showing ${sortedStaff.length} of ${allStaff.length} staff members`}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {sortedStaff.map((staff) => (
              <div
                key={staff.id}
                className="bg-white border border-[#d1d5db] p-5 hover:border-[#9ca3af] transition-colors h-full flex flex-col overflow-hidden box-border"
              >
                <div className="flex items-start gap-4 mb-5 pb-5 border-b border-[#e5e7eb]">
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <div className="w-14 h-14 bg-[#e5e7eb] rounded-full flex items-center justify-center flex-shrink-0">
                      <Users className="w-7 h-7 text-[#6b7280]" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="text-[15px] text-[#111827] mb-1 truncate">{staff.name}</h3>
                      <p className="text-[12px] text-[#6b7280] truncate">{staff.role}</p>
                      <p className="text-[11px] text-[#9ca3af] truncate">{staff.department}</p>
                    </div>
                  </div>

                  <div className="text-center flex-shrink-0 w-16">
                    <div className="text-[32px] text-[#111827] leading-none mb-1.5">
                      {staff.overallScore !== null ? staff.overallScore.toFixed(1) : '—'}
                    </div>
                    <div className="flex justify-center mb-1">{renderStars(staff.overallScore)}</div>
                    <p className="text-[10px] text-[#6b7280] uppercase tracking-wider leading-tight">
                      Overall<br />Score
                    </p>
                  </div>
                </div>

                {staff.hasReview ? (
                  <div className="space-y-3 flex-1">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[13px] text-[#6b7280]">Productivity</span>
                      <div className="flex items-center gap-2 flex-shrink-0 whitespace-nowrap">
                        <span className="text-[15px] text-[#111827] w-8 text-right">{staff.productivity?.toFixed(1)}</span>
                        {renderStars(staff.productivity)}
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[13px] text-[#6b7280]">Punctuality</span>
                      <div className="flex items-center gap-2 flex-shrink-0 whitespace-nowrap">
                        <span className="text-[15px] text-[#111827] w-8 text-right">{staff.punctuality?.toFixed(1)}</span>
                        {renderStars(staff.punctuality)}
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[13px] text-[#6b7280]">Teamwork</span>
                      <div className="flex items-center gap-2 flex-shrink-0 whitespace-nowrap">
                        <span className="text-[15px] text-[#111827] w-8 text-right">{staff.teamwork?.toFixed(1)}</span>
                        {renderStars(staff.teamwork)}
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[13px] text-[#6b7280]">Initiative</span>
                      <div className="flex items-center gap-2 flex-shrink-0 whitespace-nowrap">
                        <span className="text-[15px] text-[#111827] w-8 text-right">{staff.initiative?.toFixed(1)}</span>
                        {renderStars(staff.initiative)}
                      </div>
                    </div>
                    <p className="text-[10px] text-[#9ca3af] pt-1">Last reviewed: {staff.period}</p>
                  </div>
                ) : (
                  <div className="flex-1 flex items-center justify-center py-4">
                    <p className="text-[12px] text-[#9ca3af]">No performance review yet</p>
                  </div>
                )}

                <button
                  onClick={() => openReviewForm(staff.id)}
                  className="mt-4 w-full px-3 py-2 border border-[#d1d5db] text-[12px] text-[#374151] hover:bg-[#f9fafb] transition-colors"
                >
                  {staff.hasReview ? 'Add New Review' : 'Record Review'}
                </button>
              </div>
            ))}
          </div>

          {!isLoading && sortedStaff.length === 0 && (
            <div className="bg-white border border-[#d1d5db] p-12 text-center">
              <Filter className="w-12 h-12 text-[#d1d5db] mx-auto mb-4" />
              <h3 className="text-[15px] text-[#111827] mb-2">No staff found</h3>
              <p className="text-[13px] text-[#6b7280] mb-4">Try adjusting your filters or search criteria</p>
              <button onClick={resetFilters} className="px-4 py-2 bg-[#111827] text-white text-[13px] hover:bg-[#374151] transition-colors">
                Reset All Filters
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Review Form Modal */}
      {reviewTargetId && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50 p-4" onClick={() => setReviewTargetId(null)}>
          <div className="bg-white max-w-md w-full p-6" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-[15px] text-[#111827] mb-4">Record Performance Review</h2>
            <div className="space-y-4">
              <input
                type="text"
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
                placeholder="Period (e.g. Q1 2026)"
                className="w-full px-3 py-2 border border-[#d1d5db] text-[13px]"
              />
              {([
                ['Productivity', productivity, setProductivity],
                ['Punctuality', punctuality, setPunctuality],
                ['Teamwork', teamwork, setTeamwork],
                ['Initiative', initiative, setInitiative],
              ] as const).map(([label, value, setter]) => (
                <div key={label}>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[12px] text-[#374151]">{label}</label>
                    <span className="text-[13px] text-[#111827]">{value}/5</span>
                  </div>
                  <input
                    type="range"
                    min="1"
                    max="5"
                    step="1"
                    value={value}
                    onChange={(e) => setter(Number(e.target.value))}
                    className="w-full h-2 bg-[#e5e7eb] rounded-lg appearance-none cursor-pointer"
                  />
                </div>
              ))}
              <textarea
                value={comments}
                onChange={(e) => setComments(e.target.value)}
                placeholder="Comments (optional)"
                rows={3}
                className="w-full px-3 py-2 border border-[#d1d5db] text-[13px]"
              />
              <div className="flex gap-2">
                <button
                  onClick={handleSubmitReview}
                  disabled={isSubmitting || !period.trim()}
                  className="px-4 py-2 bg-[#111827] text-white text-[13px] hover:bg-[#374151] disabled:opacity-50"
                >
                  {isSubmitting ? 'Saving…' : 'Save Review'}
                </button>
                <button
                  onClick={() => setReviewTargetId(null)}
                  className="px-4 py-2 border border-[#d1d5db] text-[13px]"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
