# Writing lessons

Lessons are short, original learning material for one Skill Mastery skill. They appear on the
skill page ("Read lesson") and beside practice questions (the reference panel). The model is
`LessonSource` in `packages/content-model/src/lesson.ts`; the reference implementation is
`content/src/lessons/angular/fundamentals.ts` (`ng-app-structure`). Read both before writing.

## Where lessons live

`content/src/lessons/<track>/<file>.ts` exports an array of `LessonSource`, registered in
`content/src/lessons/index.ts`. Helpers in `content/src/lessons/helpers.ts`: `ts(...)`,
`java(...)`, `python(...)`, `swift(...)`, `csharp(...)`, `sql(...)`, `html(...)`, `css(...)`,
`yaml(...)`, `json(...)`, `text(...)` for code (second argument: the exact output, which makes
the build run the code), `fragment(language, source)` for code that is not meant to compile on
its own, and `doc(title, url)` for documentation links.

## What a lesson contains

| Field                | Required | Guidance                                                                                       |
| -------------------- | -------- | ---------------------------------------------------------------------------------------------- |
| `skillId`, `version` | yes      | The skill's stable id; start at version 1 and bump on meaningful changes                       |
| `versions`           | yes      | The versions it is written for, e.g. `Angular 20 and later`                                    |
| `summary`            | yes      | One sentence: what the skill is and why it matters                                             |
| `objectives`         | yes*     | 3–6 action-oriented sentences (*unless the skill already has objectives)                       |
| `introduction`       | yes      | The lesson itself: paragraphs, lists, code, tip/warning notes. Practical, not a reference dump |
| `concepts`           | ≥ 2      | One idea each, a few sentences, optional small sample                                          |
| `syntax`             | no       | The shape of a construct, usually as fragments                                                 |
| `examples`           | ≥ 1      | Worked examples: a goal, the code, and the reasoning as steps                                  |
| `mistakes`           | ≥ 1      | The misconception, why it happens, and the fix (optional wrong/right code)                     |
| `api`                | no       | APIs, methods, keywords: name, short signature, one-line summary                               |
| `patterns`           | no       | How the skill is used in real applications                                                     |
| `docs`               | ≥ 1      | Official documentation only (allow-listed hosts in `lesson-validate.ts`)                       |

Aim for **5 to 10 minutes** of reading (the build warns outside 3–15; reading time is computed
from words and lines of code). Two to four worked examples and three to five mistakes is typical.

## Rules

1. **Original writing.** Explain in your own words with your own examples. Never copy
   documentation text or code samples.
2. **Accurate for the versions PracStack runs**: Angular 22.3, TypeScript 6.0, RxJS 7.8, Node 22,
   Java 21, Python 3.14, Swift 6.4, .NET 10 / C# 14, Spring Boot 4.1, Django 5.2, PostgreSQL 17 (PGlite).
   Prefer current idioms (standalone components, signals, `inject()`, built-in control flow) and
   mention older forms only to recognize them.
3. **Teach, don't answer.** Read the skill's questions (in `content/src/skill-mastery/<track>/`)
   so the lesson covers what is tested, but never reuse a question's code, values, hints or
   explanation text. The build rejects a lesson that repeats a question's code or a hint or
   explanation sentence of 40+ characters. Use different names and values.
4. **Text is plain text** with `backticks` for inline code. No Markdown (`**bold**`, links,
   headings), no HTML. Never an empty code span. American English.
5. **Code must be real.** TypeScript and Angular samples are compiled by the real compilers
   (strict, strict templates); Java, Python, Swift and C# by the real runners. Give an `output`
   wherever a sample prints something: the build then runs it and compares. Use `fragment`
   only for snippets that cannot stand alone (a template line, a method body, a config excerpt).
   Samples are separate files: each must import what it uses.
6. **Links** must be https on an allow-listed host, and must exist: run the link checker.

## Checking your work

```
npx tsx content/scripts/check-lessons.ts <skill-id> [<skill-id> ...]   # structure + TS/Angular code
npx tsx content/scripts/check-doc-links.ts <skill-id> [...]            # links resolve (uses network)
npx vitest run content/src/checks/lesson-code.spec.ts                  # Java/Python/Swift/C# (Docker)
```

All three must be clean. `npm run content:build` runs the structural and TypeScript/Angular
checks for every lesson as part of the normal build.

## Things that trip up samples

- A TypeScript sample's `output` is what it prints synchronously; anything logged after an
  `await` or `.then` is not captured. Call synchronous code from async wrappers, or use an
  Angular sample that waits for stability (`whenStable`).
- Component samples are compiled and, with an `output`, run in jsdom; to check what a component
  shows, log it after `whenStable`, as the reactivity lessons do.
- The router testing harness needs `provideLocationMocks()` in the checker's jsdom.
- Compile-only C# samples are still executed: never call `app.Run()` (it never returns).
- The link checker treats single-page documentation sites whose pages share one title (such as
  rxjs.dev) as missing; link to the site root or to angular.dev or MDN pages instead.
