// Where the StudyFlow AI key server lives (the Cloudflare Worker in ai-worker/).
// After deploying it (see ai-worker/README.md), paste its address here, e.g.
//   "https://studyflow-ai.your-name.workers.dev"
// Used by the AI Assistant and by "Make cards with AI" in Flashcards.
// No API key ever goes in this file.
window.STUDYFLOW_AI_ENDPOINT = window.STUDYFLOW_AI_ENDPOINT || "";
