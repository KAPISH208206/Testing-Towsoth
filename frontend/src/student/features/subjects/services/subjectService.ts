// getMySubjectsCourses, getSubjectsPageSubjects, getOptimizedStudyOrder,
// and getMySubjectsStudentData all come from the real, backend-connected
// service now. getMySubjectsLearningTabs remains re-exported from the old
// static source — those are fixed UI tab labels ("Learn", "Practice",
// "Revise"...), not user data, so there's nothing to make dynamic there.
export {
  getMySubjectsCourses,
  getSubjectsPageSubjects,
  getOptimizedStudyOrderReal as getOptimizedStudyOrder,
  getMyStudentSummary as getMySubjectsStudentData,
} from "@/services/subjectService";
export {
  getMySubjectsLearningTabs,
} from "@/features/student/subjects/subjectsService";
