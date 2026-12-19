export interface NoteTemplate {
  id: string;
  name: string;
  folder: string;
  tags: string[];
  title: string;
  body: string;
}

export function getNoteTemplates(): NoteTemplate[] {
  const today = new Date().toISOString().slice(0, 10);
  return [
    {
      id: 'daily-journal',
      name: 'Daily Journal',
      folder: 'Journal',
      tags: ['journal', 'daily', 'reflection'],
      title: `Daily Journal — ${today}`,
      body: `# Daily Reflection (${today})

> [!NOTE] Morning Intention
> What is the single most meaningful outcome for today?

## Top Priorities
- [ ] Complete deep focus block
- [ ] Movement & hydration check-in
- [ ] Evening review & wind-down

## Notes & Links
Connected to [[Morning Routine]] and [[Weekly Focus Plan]].

## Gratitude & Wins
- `,
    },
    {
      id: 'idea-note',
      name: 'Idea Capture',
      folder: 'Ideas',
      tags: ['ideas', 'brainstorm'],
      title: 'New Idea',
      body: `# Idea Summary

> [!TIP] Core Spark
> Describe the core insight in one or two crisp sentences.

## Why It Matters
- 

## Next Experiments
- [ ] Validate core assumption
- [ ] Sketch rough prototype or outline

## Related Notes
- [[]]`,
    },
    {
      id: 'meeting-study',
      name: 'Meeting / Study Note',
      folder: 'Projects',
      tags: ['study', 'notes'],
      title: 'Study & Meeting Notes',
      body: `# Topic / Session Title

**Date:** ${today}

## Key Takeaways
- 
- 

## Action Items
- [ ] Follow up on open questions
- [ ] Summarize key decisions

## Code / Snippets
\`\`\`ts
// Key reference snippet
\`\`\`

## References
- [[]]`,
    },
    {
      id: 'health-protocol',
      name: 'Habit & Health Protocol',
      folder: 'Health',
      tags: ['health', 'habits'],
      title: 'Wellness Protocol',
      body: `# Protocol Overview

> [!IMPORTANT] Consistency Principle
> Keep the daily minimum effortless so momentum never breaks.

## Daily Checklist
- [ ] Sunlight within 30 minutes of waking
- [ ] 30m Zone 2 cardio or strength session
- [ ] Screens off 45m before bed

## Linked Habits
- [[Sleep Optimization]]`,
    },
  ];
}

export const DEFAULT_FOLDERS = ['General', 'Journal', 'Health', 'Projects', 'Finance', 'Ideas'];
