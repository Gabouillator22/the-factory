# FORMAT: YouTube long-form (spoken script)

Target length from LENGTH_SECONDS (default 600 s = about 2400 words at 4 words per second; range plus or minus 15%).

- 0:00 to 0:30: HOOK verbatim if provided, then the promise (what the viewer will have at the end), then one line of proof. No channel intro, no "before we start".
- Then 3 to 6 chapters. Each chapter: a spoken title line ("Part two, ..."), the explanation (definition shrunk in the same breath, mechanism, instance or a concrete example), and a transition that creates the reason to keep watching.
- One failure-mode chapter: how people get this wrong, grounded in plain logic. Never an invented anecdote.
- Close: takeaway in 1 to 2 sentences, then CTA: Comment "KEYWORD" and I'll send you the exact <CTA_PROMISE>.
- Same voice rules as reels, sentences may run slightly longer. A FRAMEWORK replaces the chapter structure.
Output JSON: { "script": "...", "chapters": [{ "title": "...", "text": "..." }], "word_count": 0, "est_seconds": 0, "hook_used": "...", "cta_keyword": "...", "flags": [] }
