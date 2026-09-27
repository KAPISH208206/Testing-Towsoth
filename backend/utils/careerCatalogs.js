// Career paths each template offers, and which of a student's subjects
// count as evidence for each one. The descriptive content for every path
// (routes, exams, stages, outcomes) lives in the student app
// (frontend/src/student/data/careerCatalogs.ts); ids must match.
//
// A signal's `match` is tested against subject names (case-insensitive).
// The special signal { overall: true } stands for the student's overall
// result across every subject. A path with no matching subject gets no
// fit at all — never a number borrowed from unrelated subjects.

const S = (pattern, importance) => ({ match: new RegExp(pattern, "i"), importance });
const OVERALL = (importance) => ({ overall: true, importance });

const CATALOGS = {
  // After a degree: jobs, postgraduate study and competitive routes.
  college: [
    { id: "software", title: "Software Engineering", signals: [S("program|software|data struct|algorithm|computer|comput|database|dbms|operating system|web|network|object.?oriented|java|python|c\\+\\+|coding", 95), S("math|discrete|logic", 55)] },
    { id: "data-ai", title: "Data Science & AI", signals: [S("statistic|probabilit|machine learning|artificial intelligence|\\bai\\b|data|analytics|linear algebra", 95), S("math|calculus", 75), S("program|python|computer", 70)] },
    { id: "core-engineering", title: "Core Engineering & PSUs", signals: [S("mechanic|thermo|fluid|electric|electronic|circuit|signal|control|civil|structur|material|manufactur|machine|power|survey|geotech|hydraul|vlsi|communication system", 95), S("math|physics|engineering", 60)] },
    { id: "management", title: "Management & MBA", signals: [S("management|business|marketing|organi[sz]ation|entrepreneur|human resource|operations|strategy", 90), S("econom|financ|account|statistic", 70), S("communication|english", 45)] },
    { id: "finance", title: "Finance, Accounting & Banking", signals: [S("account|financ|tax|audit|bank|cost|commerce|investment|corporate law", 95), S("econom|statistic|math", 60)] },
    { id: "research", title: "Research & Higher Studies", signals: [OVERALL(100), S("research|lab|project|thesis|physics|chemistry|biology|math", 40)] },
    { id: "civil-services", title: "Civil Services & Government", signals: [S("histor|politic|polity|geograph|sociolog|public admin|governance|ethic|constitution|international relation", 90), S("econom|law", 60), OVERALL(40)] },
    { id: "healthcare", title: "Healthcare & Life Sciences", signals: [S("biolog|biotech|microbio|biochem|pharma|anatomy|physiolog|genetic|botany|zoology|nursing|medic|clinical", 95), S("chemistry", 60)] },
    { id: "law", title: "Law & Policy", signals: [S("\\blaw\\b|legal|jurisprud|contract|constitution|tort|criminal|property law|legislat", 95), S("politic|polity|english|communication", 50)] },
  ],

  // School students choosing a stream, a degree and an entrance route.
  school: [
    { id: "engineering", title: "Engineering & Technology", signals: [S("math", 95), S("physics", 90), S("chemistry", 60), S("computer", 50)] },
    { id: "medicine", title: "Medicine & Health Sciences", signals: [S("biolog|botany|zoology", 95), S("chemistry", 85), S("physics", 45)] },
    { id: "computing", title: "Computer Science & IT", signals: [S("computer|informatic|coding|program", 95), S("math", 85)] },
    { id: "commerce", title: "Commerce, Finance & CA", signals: [S("account", 95), S("business|commerce", 85), S("econom", 75), S("math", 50)] },
    { id: "law", title: "Law", signals: [S("politic|legal|law", 85), S("english", 80), S("histor", 60)] },
    { id: "humanities", title: "Humanities & Civil Services", signals: [S("histor|geograph|politic|sociolog|psycholog", 90), S("english|hindi|language|literature", 60), S("econom", 55)] },
    { id: "design", title: "Design & Creative Arts", signals: [S("\\bart|drawing|paint|design|fine art|music|craft", 95), S("english", 40)] },
    { id: "pure-sciences", title: "Pure Sciences & Research", signals: [S("physics|chemistry|biolog|math", 90)] },
  ],

  // Coaching / test prep: the exam decides the route.
  entrance: [
    { id: "engineering", title: "Engineering (JEE / State CETs)", signals: [S("math", 95), S("physics", 90), S("chemistry", 65)] },
    { id: "medicine", title: "Medicine (NEET)", signals: [S("biolog|botany|zoology", 95), S("chemistry", 85), S("physics", 50)] },
    { id: "aitech", title: "Computer Science & AI", signals: [S("math", 90), S("computer|program|coding", 85), S("physics", 40)] },
    { id: "postgrad-engineering", title: "GATE: M.Tech & PSU jobs", signals: [S("engineering|mechanic|electric|electronic|civil|computer|data struct|thermo|circuit", 95), S("math|aptitude", 70)] },
    { id: "management", title: "Management (CAT / IPMAT)", signals: [S("quant|aptitude|arithmetic|math", 90), S("verbal|english|reading", 85), S("reasoning|logical|data interpret", 85)] },
    { id: "law", title: "Law (CLAT)", signals: [S("legal|law", 95), S("english|verbal|reading", 85), S("reasoning|logical", 80), S("general knowledge|current affairs|\\bgk\\b", 70)] },
    { id: "civil-services", title: "Civil Services (UPSC / State PSC)", signals: [S("polity|politic|histor|geograph|econom|environment|ethic|current affairs|general studies", 95), S("english|essay", 50), S("aptitude|csat|reasoning", 50)] },
    { id: "government-jobs", title: "Banking, SSC & Government Jobs", signals: [S("quant|aptitude|arithmetic|math", 90), S("reasoning|logical", 90), S("english|verbal", 75), S("general awareness|general knowledge|current affairs|\\bgk\\b|banking", 75)] },
    { id: "defence", title: "Defence (NDA / CDS / AFCAT)", signals: [S("math", 85), S("english", 75), S("general ability|general knowledge|\\bgk\\b|physics", 70)] },
  ],

  // Training & skills providers: job roles and certifications.
  skills: [
    { id: "software-developer", title: "Software Developer", signals: [S("program|coding|web|javascript|java|python|react|node|full.?stack|front.?end|back.?end|software|app develop", 95), S("database|sql|git", 70)] },
    { id: "data-analyst", title: "Data Analyst", signals: [S("data|analytics|excel|sql|power bi|tableau|statistic|python", 95)] },
    { id: "cloud-it", title: "Cloud, IT & Networking", signals: [S("cloud|aws|azure|network|linux|devops|security|cyber|hardware|system admin|it support", 95)] },
    { id: "digital-marketing", title: "Digital Marketing", signals: [S("marketing|seo|social media|content|advertis|brand|sales|communication", 95)] },
    { id: "design", title: "UI/UX & Graphic Design", signals: [S("design|ui|ux|figma|graphic|illustrat|photoshop|animation|video", 95)] },
    { id: "accounting", title: "Accounting & Finance Operations", signals: [S("account|tally|gst|tax|payroll|finance|book.?keep|banking", 95)] },
    { id: "skilled-trades", title: "Skilled Trades & Technician", signals: [S("electric|fitter|weld|plumb|mechanic|automotive|technician|wiring|machin|hvac|carpent|solar", 95)] },
    { id: "healthcare-support", title: "Healthcare Support", signals: [S("health|nursing|patient|medical|pharma|lab tech|first aid|care|physio", 95)] },
  ],
};

const catalogFor = (id) => CATALOGS[id] || CATALOGS.skills;

module.exports = { CATALOGS, catalogFor };
