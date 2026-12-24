# Supplemental license texts

These files accompany installed archives that declare licenses but omit a standalone license document. They do not replace upstream copyright or credit notices. The notice generator includes the package's supplied authorship metadata and README alongside a canonical text when necessary; it does not invent a copyright owner or declare that all underlying binary components have been cleared.

| File | Provenance |
| --- | --- |
| MIT.txt | MIT permission/disclaimer text, https://opensource.org/license/mit; package attribution is included separately |
| Apache-2.0.txt | Canonical Apache-2.0 text supplied in installed typescript@5.9.3 LICENSE.txt; https://www.apache.org/licenses/LICENSE-2.0 |
| CC0-1.0.txt | https://creativecommons.org/publicdomain/zero/1.0/legalcode.txt, retrieved October 15, 2026 |
| unrs-resolver-LICENSE.txt | https://raw.githubusercontent.com/unrs/unrs-resolver/ccb26d205e2938b16069c64a28996b48ee97ff94/LICENSE; commit from unrs-resolver@1.12.2 registry metadata, retrieved October 15, 2026 |

Next.js family packages missing their own license copy use the installed `next` package's license at the same version. BSD-2-Clause esrecurse and MIT imurmurhash include their full license and copyright text in their supplied READMEs; those are retained. Each fallback is called out in the generated output. Review canonical-text fallbacks against upstream releases when updating dependencies, especially if copyright/attribution metadata changes.
