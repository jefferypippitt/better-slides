/** A short welcome post: a title slide, then the stack behind Better Slides. */
export const WELCOME_MDX = `---
title: Welcome
description: The stack behind Better Slides.
date: 2026-12-06
---

# Welcome

The stack behind Better Slides.

*December 6, 2026*

Thanks for stopping by. Better Slides turns Markdown into slides you can arrange and present, and this deck is a good place to start: edit any line and watch the slides change.

## The stack

Better Slides is built with this tech stack.

Here's the list:

- [Next.js 16](https://nextjs.org/): App Router.
- [MDX](https://mdxjs.com/): slides are written in Markdown.
- [shadcn/ui](https://ui.shadcn.com/) with [Tailwind CSS v4](https://tailwindcss.com/): components and styling.
- [shadcn Typeset](https://ui.shadcn.com/docs/typeset): the typography for slides like this one.
- [CodeMirror](https://codemirror.net/): the Markdown editor.
- [Better Auth](https://www.better-auth.com/), [Drizzle](https://orm.drizzle.team/) and [Neon](https://neon.com/): accounts and decks, stored in Postgres.
- [Upstash Redis](https://upstash.com/): presenter sync and rate limits.
- [Resend](https://resend.com/): sends verification and password reset emails.
- [Vercel](https://vercel.com/docs): hosting.
`;
