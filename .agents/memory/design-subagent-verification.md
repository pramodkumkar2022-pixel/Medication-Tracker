---
name: Design subagent verification
description: Lesson from a case where a design subagent wired JSX to components it never defined.
---

A design subagent left `patient-detail.tsx`'s Clinical tab referencing `VitalsSection`, `CorrelationChart`, and `SoapNotesSection` components that were never actually implemented — only imported/referenced — causing a runtime crash that typecheck did not catch (implicit any / missing module resolution edge case).

**Why:** design subagents can produce plausible-looking JSX trees referencing components "to be filled in" without flagging it, and a partial build can still pass a shallow review.

**How to apply:** after any design subagent handoff, grep for every component/function it references to confirm a real implementation exists (not just a stub or type declaration), especially for "polish" or "new tab/section" requests. Don't rely on typecheck alone — verify with a runtime screenshot too.
