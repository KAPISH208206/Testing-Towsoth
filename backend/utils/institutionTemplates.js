// Institution templates — how the platform presents itself to each kind of
// education provider: the words it uses, how the academic structure is
// organised, the default grading and attendance rules, and which student
// features make sense. The institution's type (set by the Super Admin)
// picks the template; the institution admin can then adjust the academic
// policy (grading scale, pass mark, minimum attendance, rankings) within it.
//
// Every client reads its template from the API (GET /api/institution/profile),
// so this file is the only place these rules live.

const { GRADING_SCALE_IDS, describeScale } = require("./grading");
const { INSTITUTION_TYPES, normalizeInstitutionType } = require("./institutionTypes");

// Stored assessment types stay the same everywhere (they're data); each
// template only changes what they're called.
const ASSESSMENT_TYPE_KEYS = ["Quiz", "Assignment", "Midterm", "Final", "Project"];

const TEMPLATES = {
  college: {
    id: "college",
    name: "College & University",
    description: "Programmes split into semesters, credit-based subjects, CGPA grading and a minimum-attendance rule.",
    terms: {
      program: "Programme", programs: "Programmes",
      programType: "Level",
      batch: "Batch", batches: "Batches",
      section: "Section",
      subject: "Subject", subjects: "Subjects",
      faculty: "Faculty", facultyPlural: "Faculty",
      student: "Student", students: "Students",
      rollNo: "Enrollment No.",
      term: "Semester", terms: "Semesters",
      session: "Academic year",
      credits: "Credits",
    },
    structure: {
      programTypes: ["UG", "PG", "Diploma", "PhD", "Certificate"],
      defaultProgramType: "UG",
      durationUnit: "years",
      defaultDuration: 4,
      maxDuration: 7,
      termsPerYear: 2,
      usesCredits: true,
      defaultCredits: 3,
      subjectTypes: ["Core", "Elective", "Lab"],
    },
    assessmentTypes: { Quiz: "Quiz", Assignment: "Assignment", Midterm: "Mid-semester exam", Final: "End-semester exam", Project: "Project / Lab" },
    // Rankings are live and anonymous (only you see your own name).
    academicPolicy: { gradingScale: "cgpa10", passPercentage: 40, attendanceMinimum: 75, showRankings: true },
    features: { previousPapers: true, careerPlanner: true, entranceExamPrep: false },
    labels: {
      previousPapers: "Previous Year Papers",
      careerPlanner: "Careers & Higher Studies",
      results: "Grades & Attendance",
    },
    careerCatalog: "college",
  },

  school: {
    id: "school",
    name: "School",
    description: "Classes and sections, percentage marks with grades, term-wise exams and attendance tracking.",
    terms: {
      program: "Class", programs: "Classes",
      programType: "Stage",
      batch: "Section", batches: "Sections",
      section: "Section",
      subject: "Subject", subjects: "Subjects",
      faculty: "Teacher", facultyPlural: "Teachers",
      student: "Student", students: "Students",
      rollNo: "Roll No.",
      term: "Term", terms: "Terms",
      session: "Academic session",
      credits: "Weight",
    },
    structure: {
      programTypes: ["Pre-Primary", "Primary", "Middle", "Secondary", "Senior Secondary"],
      defaultProgramType: "Secondary",
      durationUnit: "years",
      defaultDuration: 1,
      maxDuration: 3,
      termsPerYear: 0,
      usesCredits: false,
      defaultCredits: 1,
      subjectTypes: ["Core", "Elective", "Lab"],
    },
    assessmentTypes: { Quiz: "Class test", Assignment: "Homework", Midterm: "Half-yearly exam", Final: "Annual exam", Project: "Project" },
    // Off by default for schools (minors); the school admin can turn rankings on.
    academicPolicy: { gradingScale: "percentage", passPercentage: 33, attendanceMinimum: 75, showRankings: false },
    features: { previousPapers: true, careerPlanner: true, entranceExamPrep: true },
    labels: {
      previousPapers: "Past & Sample Papers",
      careerPlanner: "Career Explorer",
      results: "Marks & Attendance",
    },
    careerCatalog: "school",
  },

  coaching: {
    id: "coaching",
    name: "Coaching & Test Prep",
    description: "Courses and batches for entrance exams or tuition, chapter and full-length tests, rankings and previous-year papers.",
    terms: {
      program: "Course", programs: "Courses",
      programType: "Course type",
      batch: "Batch", batches: "Batches",
      section: "Section",
      subject: "Subject", subjects: "Subjects",
      faculty: "Faculty", facultyPlural: "Faculty",
      student: "Student", students: "Students",
      rollNo: "Roll No.",
      term: "Phase", terms: "Phases",
      session: "Session",
      credits: "Weight",
    },
    structure: {
      programTypes: ["Entrance Exam Prep", "Foundation", "Crash Course", "Test Series", "Tuition"],
      defaultProgramType: "Entrance Exam Prep",
      durationUnit: "months",
      defaultDuration: 12,
      maxDuration: 36,
      termsPerYear: 0,
      usesCredits: false,
      defaultCredits: 1,
      subjectTypes: ["Core", "Elective", "Lab"],
    },
    assessmentTypes: { Quiz: "Chapter test", Assignment: "Practice sheet", Midterm: "Part test", Final: "Full-length test", Project: "Project" },
    academicPolicy: { gradingScale: "percentage", passPercentage: 40, attendanceMinimum: 75, showRankings: true },
    features: { previousPapers: true, careerPlanner: true, entranceExamPrep: true },
    labels: {
      previousPapers: "PYQ Solver",
      careerPlanner: "Exam & Career Planner",
      results: "Test Marks & Attendance",
    },
    careerCatalog: "entrance",
  },

  training: {
    id: "training",
    name: "Training & Skills",
    description: "Programmes run in cohorts, modules instead of subjects, trainers and learners, and pass/fail competency assessment.",
    terms: {
      program: "Programme", programs: "Programmes",
      programType: "Programme type",
      batch: "Cohort", batches: "Cohorts",
      section: "Group",
      subject: "Module", subjects: "Modules",
      faculty: "Trainer", facultyPlural: "Trainers",
      student: "Learner", students: "Learners",
      rollNo: "Learner ID",
      term: "Phase", terms: "Phases",
      session: "Intake",
      credits: "Weight",
    },
    structure: {
      programTypes: ["Certificate", "Diploma", "Bootcamp", "Short Course", "Apprenticeship"],
      defaultProgramType: "Certificate",
      durationUnit: "months",
      defaultDuration: 6,
      maxDuration: 36,
      termsPerYear: 0,
      usesCredits: false,
      defaultCredits: 1,
      subjectTypes: ["Core", "Elective", "Lab"],
    },
    assessmentTypes: { Quiz: "Quiz", Assignment: "Assignment", Midterm: "Checkpoint assessment", Final: "Final assessment", Project: "Capstone project" },
    academicPolicy: { gradingScale: "percentage", passPercentage: 50, attendanceMinimum: 80, showRankings: true },
    features: { previousPapers: false, careerPlanner: true, entranceExamPrep: false },
    labels: {
      previousPapers: "Past Assessments",
      careerPlanner: "Career Pathways",
      results: "Results & Attendance",
    },
    careerCatalog: "skills",
  },

  general: {
    id: "general",
    name: "General",
    description: "A neutral setup for any other kind of provider: programmes, batches, subjects and percentage marks.",
    terms: {
      program: "Programme", programs: "Programmes",
      programType: "Programme type",
      batch: "Batch", batches: "Batches",
      section: "Section",
      subject: "Subject", subjects: "Subjects",
      faculty: "Faculty", facultyPlural: "Faculty",
      student: "Student", students: "Students",
      rollNo: "Roll No.",
      term: "Term", terms: "Terms",
      session: "Academic session",
      credits: "Weight",
    },
    structure: {
      programTypes: ["Certificate", "Diploma", "UG", "PG", "Other"],
      defaultProgramType: "Certificate",
      durationUnit: "years",
      defaultDuration: 1,
      maxDuration: 7,
      termsPerYear: 0,
      usesCredits: false,
      defaultCredits: 1,
      subjectTypes: ["Core", "Elective", "Lab"],
    },
    assessmentTypes: { Quiz: "Quiz", Assignment: "Assignment", Midterm: "Mid-term exam", Final: "Final exam", Project: "Project" },
    academicPolicy: { gradingScale: "percentage", passPercentage: 40, attendanceMinimum: 75, showRankings: true },
    features: { previousPapers: true, careerPlanner: true, entranceExamPrep: false },
    labels: {
      previousPapers: "Past Papers",
      careerPlanner: "Career Pathways",
      results: "Results & Attendance",
    },
    careerCatalog: "skills",
  },
};

const TEMPLATE_BY_TYPE = {
  School: "school",
  College: "college",
  University: "college",
  "Coaching Institute": "coaching",
  "Tutoring Centre": "coaching",
  "Training Institute": "training",
  "Skill Development Centre": "training",
  "Vocational Institute": "training",
  "Online Academy": "training",
  "Corporate Training": "training",
  Other: "general",
};

// Every programme level any template offers — the Stream model accepts
// these, and each write is checked against the institution's own list.
const ALL_PROGRAM_TYPES = [...new Set([...Object.values(TEMPLATES).flatMap((t) => t.structure.programTypes), "Other"])];

const templateIdForType = (type) => TEMPLATE_BY_TYPE[normalizeInstitutionType(type) || "Other"] || "general";
const templateForType = (type) => TEMPLATES[templateIdForType(type)];

/** The template's policy with the institution's own overrides applied. */
const resolveAcademicPolicy = (institution) => {
  const template = templateForType(institution?.type);
  const saved = institution?.academicPolicy || {};
  const policy = { ...template.academicPolicy };
  if (GRADING_SCALE_IDS.includes(saved.gradingScale)) policy.gradingScale = saved.gradingScale;
  if (typeof saved.passPercentage === "number") policy.passPercentage = saved.passPercentage;
  if (typeof saved.attendanceMinimum === "number") policy.attendanceMinimum = saved.attendanceMinimum;
  if (typeof saved.showRankings === "boolean") policy.showRankings = saved.showRankings;
  return policy;
};

/** Everything a client needs to render the institution's way of working. */
const institutionProfile = (institution) => {
  const template = templateForType(institution?.type);
  const policy = resolveAcademicPolicy(institution);
  return {
    institutionType: normalizeInstitutionType(institution?.type) || "Other",
    template: {
      id: template.id,
      name: template.name,
      description: template.description,
      terms: { ...template.terms },
      structure: { ...template.structure, programTypes: [...template.structure.programTypes], subjectTypes: [...template.structure.subjectTypes] },
      assessmentTypes: { ...template.assessmentTypes },
      features: { ...template.features, leaderboard: policy.showRankings },
      labels: { ...template.labels },
      careerCatalog: template.careerCatalog,
    },
    academicPolicy: { ...policy, scale: describeScale(policy.gradingScale) },
    // The scales this institution may switch to (used by its Academic Policy
    // settings page). Bands are included so the UI never invents them.
    gradingScales: GRADING_SCALE_IDS.map(describeScale),
  };
};

/**
 * Validates an academic-policy update. Returns { policy } with only the
 * supplied fields, or { error } describing the first bad value.
 */
const validateAcademicPolicy = (body) => {
  if (!body || typeof body !== "object") return { error: "Send the policy fields to update." };
  const out = {};
  if (body.gradingScale !== undefined) {
    if (!GRADING_SCALE_IDS.includes(body.gradingScale)) return { error: `Grading scale must be one of: ${GRADING_SCALE_IDS.join(", ")}.` };
    out.gradingScale = body.gradingScale;
  }
  for (const key of ["passPercentage", "attendanceMinimum"]) {
    if (body[key] === undefined) continue;
    const n = body[key];
    if (typeof n !== "number" || !Number.isInteger(n) || n < 0 || n > 100) {
      return { error: `${key === "passPercentage" ? "Pass mark" : "Minimum attendance"} must be a whole number from 0 to 100.` };
    }
    out[key] = n;
  }
  if (body.showRankings !== undefined) {
    if (typeof body.showRankings !== "boolean") return { error: "showRankings must be true or false." };
    out.showRankings = body.showRankings;
  }
  if (!Object.keys(out).length) return { error: "Nothing to update." };
  return { policy: out };
};

/** Summary of every template, for the Super Admin's institution setup. */
const templateCatalog = () =>
  INSTITUTION_TYPES.map((type) => {
    const t = templateForType(type);
    return {
      type,
      templateId: t.id,
      templateName: t.name,
      description: t.description,
      terms: { program: t.terms.programs, batch: t.terms.batches, subject: t.terms.subjects, faculty: t.terms.facultyPlural, student: t.terms.students, term: t.structure.termsPerYear ? t.terms.terms : null },
      gradingScale: describeScale(t.academicPolicy.gradingScale).name,
      attendanceMinimum: t.academicPolicy.attendanceMinimum,
    };
  });

module.exports = {
  TEMPLATES,
  ASSESSMENT_TYPE_KEYS,
  ALL_PROGRAM_TYPES,
  templateIdForType,
  templateForType,
  resolveAcademicPolicy,
  institutionProfile,
  validateAcademicPolicy,
  templateCatalog,
};
