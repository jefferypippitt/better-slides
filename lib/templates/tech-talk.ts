/** A conference talk on feature flags: an idea, code, and lessons learned. */
export const TECH_TALK_MDX = `---
title: Feature Flags in Practice
description: How we ship to production every day without breaking it.
date: 2026-11-14
---

# Feature Flags in Practice

How we ship to production every day without breaking it.

## Deploy is not release

A **deploy** puts code on servers. A **release** shows it to people. A feature flag is a switch between the two, so we can:

- Merge unfinished work while it stays switched off
- Turn a feature on for 1% of users, then 10%, then everyone
- Turn it off again in seconds when something breaks, without a redeploy

## A flag in code

\`\`\`tsx
const flags = await getFlags(user);

if (flags.newCheckout) {
  return <NewCheckout cart={cart} />;
}
return <Checkout cart={cart} />;
\`\`\`

This runs on the server, so each user gets only the checkout their flag picks. The browser never loads the other one.

## Rolling out

| Stage     | Audience       | What we watch                    |
| :-------- | :------------- | :------------------------------- |
| Internal  | Our own team   | Obvious bugs                     |
| Canary    | 1% of users    | Error rate and latency           |
| Ramp      | 10% → 50%      | Conversion and support tickets   |
| General   | Everyone       | Nothing new, so we remove the flag |

## Where flags go wrong

- Old flags pile up, and after a year nobody remembers what they switch
- Flags multiply: 10 flags make 1,024 possible versions of the app
- Reading flags in the browser can flash the old UI before the new one loads

Each flag is a branch that runs in production, so it needs the same cleanup as any other branch.

## Our rules

1. Every flag gets an owner and an expiry date when it's created
2. Read flags on the server whenever you can
3. Delete the flag in the same sprint the rollout finishes

A flag isn't done until all three are ticked:

- [x] Flag added
- [x] Rolled out to everyone
- [ ] Flag deleted

## Questions

Thanks for listening.
`;
