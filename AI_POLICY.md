# AI contribution policy

This policy is adapted from the [Nextcloud AI Contribution Policy](https://github.com/nextcloud/.github/blob/master/AI_POLICY.md). It adds rules for AI-assisted contributions to the [contribution guidelines](CONTRIBUTING.md) and the [developer documentation](doc/developers.md#contributing). Those apply to every contribution.

AI-assisted contributions are welcome.

## Before submitting

AI tools tend to drift into unrelated changes, restate the diff instead of explaining it, and add needless comments. Check their output against the developer documentation, and:

- Remove dead code, unused variables, unrelated changes and garbled characters.
- Reuse existing helpers. When you fix a flawed pattern, fix every occurrence.
- Comments never say how the code was produced.
- Review AI-generated code with AI until no important findings remain. Review again after every fix that is more than trivial. What [REVIEW.md](REVIEW.md) lists as decided need not be flagged.

## Disclosure

- **Pull requests:** The description gets a section "AI use" after the sections the [developer documentation](doc/developers.md#contributing) asks for. It names the tools and models and what they did, and the AI reviews that ran (tool, model, depth, rounds). The section "Open points" lists every finding of these reviews that is still open, minor ones included, and why. Long lists go into a collapsed `<details>` block.
- **Commits:** Each commit with AI-assisted content carries the trailer `Assisted-by: AGENT_NAME:MODEL_VERSION`, for example `Assisted-by: ClaudeCode:claude-opus-5-5`. Do not add `Co-authored-by` for the AI: the contributor is the only author.
- **Issues and comments:** AI-drafted text ends with `Assisted by AGENT_NAME:MODEL_VERSION`.

Translation and spelling help need no disclosure.

## The contributor is the author

The contributor understands everything they submit and can explain it. AI tools act only for a contributor who directed them and personally reviewed everything they produced. Nothing is posted or pushed without that contributor's decision. A `Signed-off-by` line is the contributor's own statement, even when a tool adds it.

## Security

This app is a second factor for logins. A flaw in authentication or access control weakens every account that uses it. Check AI-generated code that touches authentication, sessions, tokens or permissions by hand and against the [threat model](doc/threat-model.md).

Report vulnerabilities as described in [SECURITY.md](SECURITY.md). A human must reproduce every AI-assisted report before it is sent. Unverified reports may be closed without analysis.

## Licensing

AI-generated code must not contain material under a licence that is incompatible with AGPL-3.0-or-later. Replace code that looks copied from elsewhere with an original implementation.

## Maintainer discretion

Maintainers may close a contribution that costs more review time than it is worth to the project.
