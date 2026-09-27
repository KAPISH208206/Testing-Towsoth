import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ClipboardList, CalendarCheck, GraduationCap, ChevronDown, ChevronUp, Info } from 'lucide-react';
import { getClassResults } from '@/features/tests/services';
import { LIVE_REFRESH_MS } from '@/services/queryClient';
import { assessmentTypeLabel, useInstitutionProfile } from '../../../../services/institutionProfile';
import { formatGradeValue, gradeRanges } from '../../../../services/grading';

const formatDate = (value: string | null) =>
  value ? new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

const pct = (value: number | null | undefined) => (typeof value === 'number' ? `${value}%` : '—');
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 'es'}`;

function Tile({ label, value, hint, tone = 'normal' }: { label: string; value: string | number; hint?: string; tone?: 'normal' | 'bad' | 'good' }) {
  return (
    <div className="bg-white border-2 border-slate-200 p-4">
      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">{label}</div>
      <div className={`text-2xl font-bold ${tone === 'bad' ? 'text-red-700' : tone === 'good' ? 'text-emerald-700' : 'text-slate-900'}`}>{value}</div>
      {hint && <div className="text-[11px] text-slate-500 mt-1">{hint}</div>}
    </div>
  );
}

/**
 * Grades and attendance recorded by faculty, worked out with the
 * institution's own academic policy (grading scale, pass mark, minimum
 * attendance) — CGPA/SGPA by semester for a college, percentage and grades
 * for a school, and so on. Refreshes itself while open.
 */
export function ClassResultsSection() {
  const { template } = useInstitutionProfile().profile;
  const { terms } = template;
  const [showRules, setShowRules] = useState(false);
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['class-results'],
    queryFn: getClassResults,
    staleTime: 30_000,
    refetchInterval: LIVE_REFRESH_MS,
  });

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900 mb-2">{template.labels.results}</h1>
        <p className="text-sm text-slate-600">
          Marks, grades, feedback and attendance recorded by your {terms.facultyPlural.toLowerCase()}, worked out with your institution's rules.
        </p>
      </div>

      {isLoading ? (
        <div className="space-y-4">{[0, 1, 2].map((i) => <div key={i} className="h-24 bg-slate-100 animate-pulse" />)}</div>
      ) : isError || !data ? (
        <div role="alert" className="bg-white border-2 border-slate-200 p-8 text-center">
          <p className="text-sm font-bold text-slate-900 mb-3">Couldn't load your results</p>
          <button onClick={() => refetch()} className="px-4 py-2 text-xs font-bold bg-slate-900 text-white">Try again</button>
        </div>
      ) : (
        (() => {
          const { policy, overall, attendanceOverall } = data;
          const { scale } = policy;
          const usesCredits = template.structure.usesCredits;
          const usesTerms = data.terms.length > 0;
          const gradedSubjects = data.subjects.filter((s) => s.percentage !== null);
          const passedSubjects = gradedSubjects.filter((s) => s.passed);
          const attendanceTone = attendanceOverall.meetsMinimum === false ? 'bad' : attendanceOverall.meetsMinimum ? 'good' : 'normal';
          const bySemester = new Map<number | null, typeof data.subjects>();
          for (const s of data.subjects) bySemester.set(s.semester, [...(bySemester.get(s.semester) ?? []), s]);

          return (
            <>
              {/* ── Summary ───────────────────────────────────────── */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                <Tile
                  label={scale.usesPoints ? `${scale.short} (out of ${scale.maxPoints})` : scale.short}
                  value={formatGradeValue(overall.value, scale)}
                  hint={overall.value === null ? 'No graded work yet' : scale.usesPoints ? `${overall.percentage}% average` : overall.grade ? `Grade ${overall.grade}` : undefined}
                />
                <Tile
                  label="Attendance"
                  value={pct(attendanceOverall.percentage)}
                  tone={attendanceTone}
                  hint={attendanceOverall.meetsMinimum === null
                    ? `Minimum ${policy.attendanceMinimum}%`
                    : attendanceOverall.meetsMinimum
                      ? `Meets the ${policy.attendanceMinimum}% minimum`
                      : attendanceOverall.mustAttend
                        ? `Below ${policy.attendanceMinimum}% — attend the next ${plural(attendanceOverall.mustAttend, 'class')}`
                        : `Below the ${policy.attendanceMinimum}% minimum`}
                />
                {usesCredits ? (
                  <Tile label={`${terms.credits} earned`} value={overall.credits ? `${overall.earnedCredits}/${overall.credits}` : '—'} hint={`Passed ${terms.subjects.toLowerCase()} only`} />
                ) : (
                  <Tile label={`${terms.subjects} passed`} value={gradedSubjects.length ? `${passedSubjects.length}/${gradedSubjects.length}` : '—'} hint={`Pass mark ${policy.passPercentage}%`} />
                )}
                <Tile label="Awaiting marks" value={data.summary.pendingCount} hint={`${data.summary.gradedCount} graded so far`} />
              </div>

              {/* ── How it's worked out ───────────────────────────── */}
              <div className="mb-8 bg-white border-2 border-slate-200">
                <button
                  onClick={() => setShowRules((v) => !v)}
                  aria-expanded={showRules}
                  className="w-full px-4 py-3 flex items-center justify-between text-left"
                >
                  <span className="flex items-center gap-2 text-xs font-bold text-slate-700 uppercase tracking-wide">
                    <Info className="w-4 h-4" /> How your results are worked out
                  </span>
                  {showRules ? <ChevronUp className="w-4 h-4 text-slate-500" /> : <ChevronDown className="w-4 h-4 text-slate-500" />}
                </button>
                {showRules && (
                  <div className="px-4 pb-4 text-xs text-slate-700 space-y-3">
                    <ul className="list-disc pl-5 space-y-1">
                      <li>Each {terms.subject.toLowerCase()}'s mark combines its graded assessments by their weightage (equally if none has a weightage).</li>
                      <li>
                        {scale.usesPoints
                          ? `${scale.short} is the average of grade points weighted by ${terms.credits.toLowerCase()}; a zero-${terms.credits.toLowerCase()} ${terms.subject.toLowerCase()} doesn't count towards it.`
                          : `The overall figure is the average mark weighted by each ${terms.subject.toLowerCase()}'s ${terms.credits.toLowerCase()}.`}
                        {usesTerms ? ` ${scale.termShort} is the same, for one ${terms.term.toLowerCase()}.` : ''}
                      </li>
                      <li>The pass mark is {policy.passPercentage}%. The minimum attendance is {policy.attendanceMinimum}%; late counts as attended and excused classes don't count either way.</li>
                    </ul>
                    <div className="overflow-x-auto">
                      <table className="text-xs border border-slate-200">
                        <thead className="bg-slate-50">
                          <tr>
                            <th className="px-3 py-1.5 text-left font-bold">Marks</th>
                            <th className="px-3 py-1.5 text-left font-bold">Grade</th>
                            {scale.usesPoints && <th className="px-3 py-1.5 text-left font-bold">Points</th>}
                          </tr>
                        </thead>
                        <tbody>
                          {gradeRanges(scale, policy.passPercentage).map((r) => (
                            <tr key={r.grade} className="border-t border-slate-100">
                              <td className="px-3 py-1.5">{!r.passed ? `Below ${r.to}%` : r.to === null ? `${r.from}% and above` : `${r.from}% – under ${r.to}%`}</td>
                              <td className="px-3 py-1.5 font-bold">{r.grade} <span className="font-normal text-slate-500">{r.label}</span></td>
                              {scale.usesPoints && <td className="px-3 py-1.5">{r.points}</td>}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>

              {/* ── Per term ──────────────────────────────────────── */}
              {usesTerms && (
                <div className="mb-8">
                  <div className="flex items-center gap-2 mb-4">
                    <GraduationCap className="w-5 h-5 text-slate-700" />
                    <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wide">{terms.terms}</h2>
                  </div>
                  <div className="bg-white border-2 border-slate-200 overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                        <tr>
                          <th className="px-4 py-2 text-left">{terms.term}</th>
                          <th className="px-4 py-2 text-left">{scale.termShort}</th>
                          <th className="px-4 py-2 text-left">{terms.credits}</th>
                          <th className="px-4 py-2 text-left">{terms.subjects} graded</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.terms.map((t) => (
                          <tr key={t.semester} className="border-t border-slate-100">
                            <td className="px-4 py-2 font-semibold">{terms.term} {t.semester}</td>
                            <td className="px-4 py-2 font-bold">{formatGradeValue(t.value, scale)}</td>
                            <td className="px-4 py-2">{t.credits ? `${t.earnedCredits} earned of ${t.credits} graded` : '—'}</td>
                            <td className="px-4 py-2">{t.gradedSubjects}/{t.subjectCount}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* ── Per subject ───────────────────────────────────── */}
              <div className="mb-8">
                <div className="flex items-center gap-2 mb-4">
                  <GraduationCap className="w-5 h-5 text-slate-700" />
                  <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wide">{terms.subjects}</h2>
                </div>
                {data.subjects.length === 0 ? (
                  <div className="bg-white border-2 border-slate-200 p-8 text-center text-sm text-slate-600">
                    No {terms.subjects.toLowerCase()} have been set up for your {terms.batch.toLowerCase()} yet.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {[...bySemester.entries()].map(([semester, list]) => (
                      <div key={String(semester)} className="bg-white border-2 border-slate-200 overflow-x-auto">
                        {usesTerms && <div className="px-4 py-2 text-xs font-bold text-slate-700 bg-slate-50 border-b border-slate-200">{terms.term} {semester}</div>}
                        <table className="w-full text-sm">
                          <thead className="text-[11px] uppercase tracking-wider text-slate-500">
                            <tr>
                              <th className="px-4 py-2 text-left">{terms.subject}</th>
                              {usesCredits && <th className="px-4 py-2 text-left">{terms.credits}</th>}
                              <th className="px-4 py-2 text-left">Marks</th>
                              <th className="px-4 py-2 text-left">Grade</th>
                              {scale.usesPoints && <th className="px-4 py-2 text-left">Points</th>}
                              <th className="px-4 py-2 text-left">Attendance</th>
                            </tr>
                          </thead>
                          <tbody>
                            {list.map((s) => (
                              <tr key={s.subjectId} className="border-t border-slate-100">
                                <td className="px-4 py-2">
                                  <div className="font-semibold text-slate-900">{s.name}</div>
                                  <div className="text-[11px] text-slate-500">{[s.code, s.type].filter(Boolean).join(' · ')}{s.assessmentCount ? ` · ${s.gradedCount}/${s.assessmentCount} graded` : ''}</div>
                                </td>
                                {usesCredits && <td className="px-4 py-2">{s.credits}</td>}
                                <td className="px-4 py-2">{s.percentage === null ? <span className="text-slate-400">No marks yet</span> : `${s.percentage}%`}</td>
                                <td className={`px-4 py-2 font-bold ${s.passed === false ? 'text-red-700' : 'text-slate-900'}`}>{s.grade ?? '—'}</td>
                                {scale.usesPoints && <td className="px-4 py-2">{s.points ?? '—'}</td>}
                                <td className={`px-4 py-2 ${s.attendancePercentage !== null && s.attendancePercentage < policy.attendanceMinimum ? 'text-red-700 font-bold' : ''}`}>{pct(s.attendancePercentage)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* ── Attendance ────────────────────────────────────── */}
              <div className="mb-8">
                <div className="flex items-center gap-2 mb-4">
                  <CalendarCheck className="w-5 h-5 text-slate-700" />
                  <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wide">Attendance by {terms.subject.toLowerCase()}</h2>
                </div>
                {data.attendance.length === 0 ? (
                  <div className="bg-white border-2 border-slate-200 p-8 text-center text-sm text-slate-600">No attendance has been recorded yet.</div>
                ) : (
                  <div className="bg-white border-2 border-slate-200 divide-y divide-slate-100">
                    {data.attendance.map((row) => (
                      <div key={row.subjectId} className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900">{row.subjectName}</div>
                          <div className="text-xs text-slate-500">
                            {row.present} present · {row.late} late · {row.absent} absent{row.excused ? ` · ${row.excused} excused` : ''} · last marked {formatDate(row.lastMarked)}
                          </div>
                        </div>
                        <div className="sm:text-right shrink-0">
                          <div className={`text-sm font-bold ${row.meetsMinimum === false ? 'text-red-700' : 'text-slate-900'}`}>{pct(row.percentage)}</div>
                          <div className={`text-[11px] ${row.meetsMinimum === false ? 'text-red-700' : 'text-slate-500'}`}>
                            {row.meetsMinimum === false
                              ? row.mustAttend ? `Attend the next ${plural(row.mustAttend, 'class')} to reach ${policy.attendanceMinimum}%` : `Below ${policy.attendanceMinimum}%`
                              : row.canMiss !== null
                                ? row.canMiss === 0 ? `Exactly at the limit — don't miss the next class` : `You can miss ${plural(row.canMiss, 'class')} and stay at ${policy.attendanceMinimum}%`
                                : ''}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* ── Assessments ───────────────────────────────────── */}
              <div className="mb-8">
                <div className="flex items-center gap-2 mb-4">
                  <ClipboardList className="w-5 h-5 text-slate-700" />
                  <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wide">Assessments</h2>
                </div>
                {data.assessments.length === 0 ? (
                  <div className="bg-white border-2 border-slate-200 p-8 text-center text-sm text-slate-600">No assessments have been published for your {terms.batch.toLowerCase()} yet.</div>
                ) : (
                  <div className="bg-white border-2 border-slate-200 divide-y divide-slate-100">
                    {data.assessments.map((a) => (
                      <div key={a.id} className="px-4 py-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-slate-900">{a.name}</div>
                            <div className="text-xs text-slate-500">
                              {a.subjectName}{a.subjectCode ? ` (${a.subjectCode})` : ''} · {assessmentTypeLabel(template, a.type)} · {formatDate(a.date)}{a.weightage ? ` · ${a.weightage}% weightage` : ''}
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            {a.marksObtained === null ? (
                              <span className="px-2 py-1 text-xs font-bold bg-slate-100 text-slate-600">Not graded yet</span>
                            ) : (
                              <>
                                <div className={`text-sm font-bold ${a.percentage !== null && a.percentage < policy.passPercentage ? 'text-red-700' : 'text-slate-900'}`}>{a.marksObtained} / {a.totalMarks}</div>
                                <div className="text-xs text-slate-500">{a.percentage}%{a.grade ? ` · ${a.grade}` : ''}</div>
                              </>
                            )}
                          </div>
                        </div>
                        {a.feedback && (
                          <div className="mt-2 p-2 bg-slate-50 border-l-2 border-slate-300 text-xs text-slate-700">
                            <span className="font-bold">Feedback: </span>{a.feedback}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          );
        })()
      )}
    </div>
  );
}
