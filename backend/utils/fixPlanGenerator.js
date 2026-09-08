/**
 * generateFixPlan
 * Rule-based fix plan generator.
 * Takes weak concepts from a test result and returns ordered action steps.
 * In the future this can be replaced with an AI call.
 */
const generateFixPlan = (weakConcepts = [], subjectName = "") => {
  if (!weakConcepts.length) return [];

  const steps = [];
  let stepNum = 1;

  // Step 1: Review the weakest concept first
  if (weakConcepts[0]) {
    steps.push({
      step: stepNum++,
      action: `Re-watch the lecture video on "${weakConcepts[0]}" (${subjectName})`,
      impact: "High",
    });
  }

  // Step 2: Practice problems for each weak concept
  weakConcepts.slice(0, 3).forEach((concept) => {
    steps.push({
      step: stepNum++,
      action: `Solve 10 targeted practice questions on "${concept}"`,
      impact: stepNum <= 3 ? "High" : "Medium",
    });
  });

  // Step 3: Revision
  steps.push({
    step: stepNum++,
    action: `Add ${weakConcepts.slice(0, 2).join(", ")} to your revision schedule`,
    impact: "Medium",
  });

  // Step 4: Re-test
  steps.push({
    step: stepNum++,
    action: `Take a 15-question mini-test on the above topics to verify improvement`,
    impact: "High",
  });

  return steps;
};

module.exports = { generateFixPlan };
