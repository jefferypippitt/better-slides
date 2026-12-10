/** A quarterly business review: numbers, wins, misses and the next plan. */
export const QUARTERLY_REVIEW_MDX = `---
title: Q3 Product Review
description: How the quarter went, and what comes next.
date: 2026-10-05
---

# Q3 Product Review

What we shipped from July to September, what slipped, and the plan for Q4.

## Headline numbers

| Metric                 |      Q2 |      Q3 |  Change |
| :--------------------- | ------: | ------: | ------: |
| Weekly active teams    |   8,400 |   9,750 |    +16% |
| Paid conversion        |    3.1% |    3.6% | +0.5 pt |
| Monthly churn          |    2.4% |    1.9% | −0.5 pt |
| Support tickets / team |    0.42 |    0.31 |    −26% |

Most new teams joined through <mark>an invite from an existing team</mark>. Paid ads brought in fewer than we planned.

## What went well

- Shared templates shipped in August and became the most used new feature
- Onboarding takes 6 minutes on average, down from 14, after we cut two setup screens
- Pages load about a third faster since the caching work in July

## What didn't

- The mobile editor slipped to Q4
- Enterprise sign-ups stayed flat, because our security review still takes weeks
- ~~Two releases a week~~: we dropped to one a week after the July outage

## What we learned

Small releases caught more bugs than our big test week did, because each one changed less and was easier to check.

1. Ship behind flags, then widen slowly
2. Give every customer escalation a named owner
3. Cut scope early instead of moving dates late

## Q4 priorities

- [ ] Launch the mobile editor
- [ ] Pass SOC 2 Type II, which enterprise buyers ask for first
- [ ] Reach 11,000 weekly active teams
- [x] Hire two more support engineers

<details>
<summary>How we set the Q4 target</summary>

Q3 grew 16%. The same pace from 9,750 teams gives about 11,300, and 11,000 leaves room for the holiday slowdown.

</details>
`;
