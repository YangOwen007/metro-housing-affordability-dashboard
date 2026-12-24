# Third-party notices

The project's MIT license applies only to original project contributions. Dependencies, bundled third-party code, Census data, and trademarks keep their separate licenses and legal status.

Run `pnpm notices:generate` after a frozen dependency install. `pnpm build` does this automatically. The generated files are served at `/legal/third-party-notices.txt`, `/legal/project-license.txt`, and `/legal/data-sources.txt`, with links from `/legal` and the dashboard footer. Full upstream copyright/license text is included; this document alone is not the notice bundle.

The generator reads the pinned pnpm lockfile and installed package manifests, then copies license/notice files including nested vendored notices. It runs offline and includes development tooling conservatively. Some archives omit a license file; the generator explicitly includes their supplied credits/README plus the applicable supplemental text described in `licenses/README.md`. Missing declarations or missing fallback texts fail generation. Optional packages for other platforms are included only when installed there. This does not prove license compatibility or complete binary compliance; review the artifact when dependencies or platforms change.

## Direct dependencies

MIT: Next.js, React, React DOM, Recharts, ESLint, eslint-config-next, @eslint/eslintrc, @types/node, @types/react and @types/react-dom.

Apache-2.0: @prisma/client, Prisma and TypeScript. Preserve any applicable upstream copyright, license and NOTICE text when distributing copies. The generated bundle retains supplied notice files rather than inventing an Apache NOTICE requirement where none was supplied.

## Notable transitive licenses

- Sharp is Apache-2.0, while prebuilt native packages include LGPL-3.0-or-later libraries and additional component licenses documented in their supplied README files. Upstream libvips is LGPL-2.1-or-later; packaged builds elect LGPLv3 through later-version provisions.
- axe-core is MPL-2.0. It is lint/accessibility tooling here, not a runtime analytics service.
- caniuse-lite's compatibility data is CC-BY-4.0. Retain attribution and license information when distributing covered data.
- argparse is Python-2.0; victory-vendor includes MIT and ISC licensed D3 code. The generator includes their supplied license texts, including vendored subdirectories.

## Native binary and container distribution

Serving this dashboard does not itself send native image libraries to visitors. If distributing native binaries, containers or modified libraries, first review LGPL corresponding-source, notice, relinking and any installation-information requirements for the exact artifact. A notice file or a generic upstream URL alone may not fulfill them. No claim is made that this repository supplies all corresponding source or a compliant binary release.

## Provenance and ongoing review

The repository screenshot was captured from the local dashboard and public aggregate data. System fonts are requested through CSS; no font files, third-party logos, stock photos, audio or video are distributed. Contributors must identify copied or adapted material and preserve its license/attribution; AI assistance does not establish originality or ownership. Do not include restricted coursework, employer or client material.
