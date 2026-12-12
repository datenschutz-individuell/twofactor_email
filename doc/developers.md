# For developers

The app plugs into Nextcloud's [two-factor provider framework](https://docs.nextcloud.com/server/stable/developer_manual/digging_deeper/two-factor-provider.html) and is built against Nextcloud's public interfaces ([`OCP`](https://github.com/nextcloud-deps/ocp)). See [architecture.md](architecture.md) for how the components fit together and where data lives.

## Building & testing

- Set up a local environment: see [development-setup.md](development-setup.md) — most of the work needs no Nextcloud at all.
- Build the release package with `krankerl package`, or follow the manual steps in the README's [Building yourself](../README.md#building-yourself).
- **PHP:** PHPUnit for the services, php-cs-fixer for style, and Psalm (including taint analysis) for static analysis, which *analyses* against the app's minimum PHP version — see below.
- **Frontend:** Vitest for the logic and components, plus ESLint and Stylelint; `npm run build` produces the bundle.

## Contributing

Contributions are welcome — see [CONTRIBUTING](../CONTRIBUTING.md). Contributions made with AI tools also follow the [AI policy](../AI_POLICY.md).

### Code

- **Code fits the existing [architecture](architecture.md).** It follows [SOLID](https://en.wikipedia.org/wiki/SOLID) where that helps and stays as simple as possible ([KISS](https://en.wikipedia.org/wiki/KISS_principle)).
- **Tests cover the real risks and likely edge cases**, not every conceivable one.
- **Comments say why, and only where the code cannot.**
- **Documentation is updated in the same pull request.** Short sentences and plain words keep it easy to understand and to translate.
- **Every new dependency needs a reason** in the pull request. One from outside the Nextcloud ecosystem needs a detailed reason: why the app needs it, why Nextcloud's packages or the existing code cannot do the job, how well it is maintained, what its security advisories show, and that its licence is compatible with AGPL-3.0-or-later. The ecosystem is what Nextcloud publishes (`@nextcloud/*`, `nextcloud/*`) and what its maintained repositories depend on, such as Vue, Pinia and Vite.
- **New files get SPDX headers.** Files that cannot carry one are annotated in `REUSE.toml`. CI checks [REUSE](https://reuse.software/) compliance.

### Commits and pull requests

1. **One pull request, one topic**, branched off `main`. A mixed change usually cannot be reviewed properly.
2. **One task per commit.** Each commit builds and passes the tests. Fold corrections into the commit they belong to.
3. **The commit message summarises the change briefly**, with the context needed to see why.
4. **Run the checks locally before opening the pull request.** CI runs the same ones.
   ```
   composer test:unit:dev && composer psalm && composer cs:check
   npm run lint && npm run stylelint && npm test && npm run build
   ```
   `composer cs:fix` fixes the style. Psalm analyses against the minimum PHP version set as `phpVersion` in `psalm.xml`, whatever interpreter runs it. If a tool refuses your PHP, use an older interpreter (on Arch Linux: `php-legacy vendor/bin/psalm.phar`).
5. **The description explains the change**, in this order:
   1. Context: the part of the app involved and how it works today.
   2. Problem: what goes wrong, for whom, and the issue it fixes.
   3. Solution: one part per commit, with the documentation it updates. Breaking changes are stated clearly.
   4. Alternatives considered: advantages and drawbacks of each, and why it was not chosen.
   5. Verification: the tests that ran. Changed behaviour is also checked in a [running Nextcloud](development-setup.md), wherever the change is reachable; unit tests do not reach routes, emails or the login flow.
   6. Open points: limitations, what is left out, findings still open.
   7. AI use, if AI tools helped: what the [AI policy](../AI_POLICY.md#disclosure) asks for.

   Dependency updates, and a change ported to another branch, use a shorter form: the reason in one sentence, with the pull requests it follows; the changes, one point per commit; what was held back, and why; what was checked beyond CI; open points, if there are any; AI use, as above. Each pull request can be understood on its own and links to its counterpart on the other branch.

   Do not restate the diff file by file.
6. **Done means CI green.** A pull request is reviewed only when all checks pass, and merged only after a review. See also [what "ready" means](../REVIEW.md#what-ready-means-here).

## Security mechanisms

What these mechanisms promise, and against whom, is bounded by the [threat model](threat-model.md): input through an interface is checked; write access to the instance's files or database is not something they can defend against.

- **Code generation.** `NumericalCodeGenerator` uses `OCP\Security\ISecureRandom` (a CSPRNG) with `CHAR_DIGITS` and the configured length. No `rand()`/`mt_rand()`.
- **Storage at rest.** `CodeStorage` stores `IHasher::hash($code)` — never the plaintext — in the user's config, plus a creation timestamp and a SHA-256 fingerprint of the address the code was mailed to. Hash and fingerprint are flagged `IUserConfig::FLAG_SENSITIVE`, so they are masked in `occ config:list` and in system/support reports.
- **Verification.** `IHasher::verify()` is constant-time. The code is deleted only on **successful** verification (so a mistyped code can be retried); wrong tries are absorbed by Nextcloud's brute-force protection.
- **Issuance policy.** A new code is issued only when no valid code is stored, which stops login-page reloads from flooding the mailbox. A stored code counts as valid only while the fingerprint still matches the address delivery would use now, so a changed address means a fresh code rather than silence. The new hash is persisted **only after** the email was sent successfully, so a failed delivery leaves the previous code valid.
- **Resend throttling.** `ChallengeController::resend()` carries `#[NoAdminRequired]`, `#[NoTwoFactorRequired]`, `#[UserRateLimit(limit: 1, period: 60)]` and `#[BruteForceProtection]`, on top of the app-level resend cooldown (`ResendTooSoon`). See Nextcloud's [rate limiting](https://docs.nextcloud.com/server/stable/developer_manual/digging_deeper/security.html#rate-limiting) docs.
- **Sensitive-action confirmation & CSRF.** `StateController::save()` (enable/disable) carries `#[PasswordConfirmationRequired]`. All controllers are session-authenticated Nextcloud controllers subject to its CSRF protection.
- **Email content safety.** Everything is HTML-escaped (`htmlspecialchars`); raw HTML is impossible. Placeholders (`{code}`, `{user}`, `{cloud}`, `{validity}`, `{logo}`) and detected URLs are escaped individually, values are inserted in a single pass so an inserted value cannot smuggle in a placeholder, and inside a URL the values are inserted bare so no markup reaches an attribute. The **subject** has CR/LF stripped as defense-in-depth against header injection.
- **Whether the one-time code may leave is decided once, on the finished mail.** `EMailSender` asks `LinkScanner::couldLeakCode()` whether the code ended up in something a link scanner would fetch — including an address that a display name built around it, which no check on the template could see. If so the mail is sent with the localized default text instead, which keeps `{code}` in a paragraph of its own where no inserted value can reach it; `DefaultEMailTextsTest` renders that text in every translated language to keep it true.
- **That check asks about the one-time code, nothing else.** Any other value in a web address is refused when the text is written, and an already stored one is reported in the log by the repair step that runs after an update, but it is not stopped again at send time. `SettingsValidator` refusing such a template lets the admin hear about it early; the guarantee does not depend on it.
- **Input validation.** `SettingsValidator` enforces numeric ranges and string limits for every admin setting and is the single validation path shared by the web controller and the `occ` command.

## Assurance

- **Static analysis:** Psalm (errorLevel 3) plus **Psalm taint analysis** (source-to-sink SAST, added in 3.4.0) — currently **no findings**. Taint rides on the annotations shipped in [`nextcloud/ocp`](https://github.com/nextcloud-deps/ocp), so it needs no extra stubs.
- **Tests:** PHPUnit for the PHP services, Vitest for the frontend logic and components.
- **SAST beyond PHP:** CodeQL via the repository's default setup, covering the frontend JavaScript and the GitHub Actions workflows.
- **Supply chain:** Composer refuses to install packages with known advisories; Dependabot tracks npm/composer updates; the release package ships only runtime files.

## When an OCP method the app needs is deprecated

Nextcloud marks a public interface deprecated long before it removes it, and `psalm.xml` files every `Deprecated*` issue as an error so that window is not missed. Sometimes the replacement is out of reach — typically because it needs a newer PHP than the app's floor, which follows the oldest supported server. The path taken in that case, once, in August 2026:

1. **Show the annotation and name its source.** The `@deprecated` tag in [`nextcloud-deps/ocp`](https://github.com/nextcloud-deps/ocp) or in the server's `lib/public/`, plus the pull request that added it, and **which branch carries it**. The pull request number goes into the commit message: an upstream decision can be reversed, and the next reader must be able to check it without repeating the search.
2. **Suppress the one method by name** in `psalm.xml`, never the whole issue type, so every other deprecated call stays an error:

   ```xml
   <DeprecatedMethod errorLevel="error">
       <errorLevel type="suppress">
           <referencedMethod name="OCP\Some\IInterface::method"/>
       </errorLevel>
   </DeprecatedMethod>
   ```

3. **Register it in `CompatibilityShimsTest`** with the condition that ends it, and assert both sides: that the call still exists and that the suppression is gone once the condition is met. A suppression that outlives its call is not reported by psalm either, because `findUnusedIssueHandlerSuppression` is off while any suppression exists.
4. **Watch the branch the suppression is actually needed for.** Tie the guard to the upstream condition, never to a number this repository controls: a guard on the app's PHP floor cannot notice that Nextcloud reversed its decision. Reading the installed `vendor/nextcloud/ocp` is not the fix either — its verdict changes with the OCP version of each matrix job, and an annotation living only on the server's `master` reaches no stable OCP the app installs. Check the source the suppression exists for: `master` when that is where the annotation is.
5. **Record it in [`REVIEW.md`](../REVIEW.md)** so a reviewer does not raise it again, and remove that entry with the carve-out.

A missing annotation does not mean there never was one. Before deleting a carve-out, look for the reversal:

```bash
gh api "search/issues?q=repo:nextcloud/server+<Symbol>+is:pull-request&sort=created&order=desc" \
  --jq '.items[] | "#\(.number) \(.created_at[0:10]) \(.title)"'
```

## Licensing

The app is licensed [AGPL-3.0-or-later](../LICENSES/AGPL-3.0-or-later.txt); bundled assets keep their own licenses (e.g. the app icon). [LICENSE.md](../LICENSE.md) lists every license used here and how the REUSE/SPDX metadata is applied. Add an SPDX header to each new file, or an entry in `REUSE.toml` where a header is impossible; CI verifies it.
