// The one Claude model every AI feature uses. Override with ANTHROPIC_MODEL.
const AI_MODEL = process.env.ANTHROPIC_MODEL || "claude-sonnet-5";

module.exports = { AI_MODEL };
