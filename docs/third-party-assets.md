# Third-party assets

## Technology logos (track tiles)

Track tiles on the dashboard, the home page and Skill Mastery show the technology's logo where
its owner allows third parties to use it to refer to the technology, and a short text monogram
everywhere else. The glyphs come from [Simple Icons](https://simpleicons.org) 16.38.1 (CC0 1.0) and [Devicon](https://devicon.dev) 2.18.0 (MIT);
the logos remain trademarks of their owners, and PracStack is not affiliated with or endorsed by
them. Code: `apps/web/src/app/features/home/tech-logos.ts`.

| Track                     | Shown as                              | Owner and terms                                                                                                                                                                                                                              |
| ------------------------- | ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| TypeScript                | Logo                                  | Microsoft; [TypeScript branding](https://www.typescriptlang.org/branding)                                                                                                                                                                    |
| Angular                   | Logo                                  | Google; [Angular press kit](https://angular.dev/press-kit). The Angular logo is licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); attribution: "Angular logo by Google, CC BY 4.0" (shown on the Skill Mastery page) |
| PostgreSQL                | Logo                                  | PostgreSQL Community Association; [trademark policy](https://www.postgresql.org/about/policies/trademarks/)                                                                                                                                  |
| ASP.NET Core              | .NET logo                             | .NET Foundation; [dotnet/brand](https://github.com/dotnet/brand) (CC0 1.0)                                                                                                                                                                   |
| Python                    | Logo                                  | Python Software Foundation; [trademark policy](https://www.python.org/psf/trademarks/) (nominative use of the unmodified logo)                                                                                                               |
| Django                    | Logo                                  | Django Software Foundation; [trademark license](https://www.djangoproject.com/trademarks/) (referring to Django is not limited by it)                                                                                                        |
| Java                      | Logo (Devicon)                        | Oracle: the Java logo needs a trademark license. **Shown by the owner's decision (2026-11-28); review before public sign-ups or paid plans**                                                                                                 |
| Spring Boot               | Logo                                  | Broadcom reserves the Spring logo ([Spring trademark guidelines](https://spring.io/trademarks)). **Shown by the owner's decision (2026-11-28); review before public sign-ups or paid plans**                                                 |
| Swift                     | Logo                                  | Apple's terms do not allow the Swift logo to identify a course or program. **Shown by the owner's decision (2026-11-28); review before public sign-ups or paid plans**                                                                       |
| C#                        | Logo (Devicon)                        | Microsoft does not offer the C# logo for third-party use. **Shown by the owner's decision (2026-11-28); review before public sign-ups or paid plans**                                                                                        |
| Azure (both tracks)       | Logo (Devicon)                        | Microsoft does not permit third-party use of its product logos without permission. **Shown by the owner's decision (2026-11-28); review before public sign-ups or paid plans**                                                               |
| AWS (all four tracks)     | Logo (Devicon)                        | Amazon's trademark guidelines restrict use of the AWS logo. **Shown by the owner's decision (2026-11-28); review before public sign-ups or paid plans**                                                                                      |
| Oracle SQL, Oracle PL/SQL | Oracle logo (Devicon)                 | Oracle does not permit third-party use of its logo. **Shown by the owner's decision (2026-11-28); review before public sign-ups or paid plans**                                                                                              |
| Power Platform            | Power BI logo (three bars, one color) | Microsoft; from the Iconify logos set (CC0). **Shown by the owner's decision (2026-11-28); review before public sign-ups or paid plans**                                                                                                     |
| SQL Server                | Generic database symbol               | Not a brand logo (three stacked disks)                                                                                                                                                                                                       |
| HTML                      | Generic symbol (angle brackets)       | Not a brand logo; drawn for PracStack                                                                                                                                                                                                        |
| CSS                       | Generic symbol (braces)               | Not a brand logo; drawn for PracStack                                                                                                                                                                                                        |
| Engineering practices     | Generic gear                          | Not a product                                                                                                                                                                                                                                |
| Linux and RHEL            | Tux                                   | Tux by Larry Ewing (lewing@isc.tamu.edu) and The GIMP. **Added at the owner's request (2026-12-31); brand terms not checked yet, review before public sign-ups or paid plans**. The Red Hat logo is not used                                 |
| Docker and containers     | Logo                                  | Docker, Inc. **Added at the owner's request (2026-12-31); brand terms not checked yet, review before public sign-ups or paid plans**                                                                                                         |
| Kubernetes                | Logo                                  | The Linux Foundation. **Added at the owner's request (2026-12-31); brand terms not checked yet, review before public sign-ups or paid plans**                                                                                                |
| Terraform                 | Logo                                  | HashiCorp (IBM). **Added at the owner's request (2026-12-31); brand terms not checked yet, review before public sign-ups or paid plans**                                                                                                     |
| System design             | Generic symbol (connected boxes)      | Not a brand logo; drawn for PracStack                                                                                                                                                                                                        |
| Coding Challenges         | Text                                  | Not a product                                                                                                                                                                                                                                |

To add a logo: check the owner's brand guidelines first, then add the glyph to `tech-logos.ts`
and a row here.

## Sign-in buttons

The "Continue with GitHub" button on the Cognito sign-in pages shows the GitHub mark
(`infra/assets/brand/github-mark*.svg`, glyph from Simple Icons 16.38.1, CC0 1.0). The mark is
GitHub's trademark, used to link to GitHub sign-in as its [logo guidelines](https://github.com/logos)
allow. Google's button icon is Cognito's own.

## Fonts

The PracStack wordmark is drawn from Fira Code Bold glyph outlines (SIL Open Font License 1.1).

## Live syntax check (C# and Java)

The challenge editor checks C# and Java syntax as you type, in the browser, with
[Tree-sitter](https://tree-sitter.github.io/) (MIT): the `web-tree-sitter` 0.27.2 runtime (an npm
dependency; its `web-tree-sitter.wasm` is copied to `/grammars/` by the Angular build) and two
grammars compiled to WebAssembly, vendored gzip-compressed in `apps/web/public/grammars/` (`.wasm.gz`, unpacked
in the browser with `DecompressionStream`: CloudFront does not compress WebAssembly, and the C#
grammar is 7 MB raw, 400 KB compressed) with their licenses. The SHA-256 is of the uncompressed file:

| File                          | Package                            | SHA-256                                                            |
| ----------------------------- | ---------------------------------- | ------------------------------------------------------------------ |
| `tree-sitter-c_sharp.wasm.gz` | `tree-sitter-c-sharp` 0.24.0 (MIT) | `e137386fcdfc2562a058f8048c76ab77b0663a318cb62d8026cd4d2e94944231` |
| `tree-sitter-java.wasm.gz`    | `tree-sitter-java` 0.23.5 (MIT)    | `4fdeac4ca6ca089f06c6f7e562abcac1733cd465728cc7031ebb73c2019122c4` |

The grammar packages are not installed as dependencies: they build native Node.js bindings on
install, which the browser does not need. To update one, take the `.wasm` file from the package's
npm tarball (`npm pack tree-sitter-c-sharp@<version>`), compress it with `gzip -9 -n`, and update the
row above.

Besides syntax errors, it flags lowercase names declared nowhere in the file (`return ew;`; see
`undefined-names.ts`, checked against all C# and Java content by `content/src/checks/editor-name-check.spec.ts`).
Types and members are checked by the real compiler when the code runs on the server, and those
errors are underlined too. Suggestions while typing (keywords, common types and members) come from
a fixed list in `apps/web/src/app/shared/editor/completions.ts`. The parser runs in a Web Worker
(`apps/web/src/app/shared/editor/workers/syntax.worker.ts`) under the worker policy, which allows
compiling WebAssembly and denies network access; the page fetches the files and passes them in.
