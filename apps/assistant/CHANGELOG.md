# @aragon/assistant

## 0.3.5

### Patch Changes

- [#1694](https://github.com/aragon/app/pull/1694) [`17f7e63`](https://github.com/aragon/app/commit/17f7e6381adc4260253d6cc6a7d015e14ac6ecfd) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Update dependencies (@linear/sdk 104, ai 7.1, hono 4.13.23, @hono/node-server 2.1.11)

## 0.3.4

### Patch Changes

- [#1582](https://github.com/aragon/app/pull/1582) [`c56915d`](https://github.com/aragon/app/commit/c56915db420284269d4bff0b0f6c14ce4c014359) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Update dependencies (@linear/sdk 101, Sentry 10.78, ai 7.0.166, hono 4.13.17 and @hono/node-server 2.1.6 with their security fixes)

- [#1555](https://github.com/aragon/app/pull/1555) [`e439562`](https://github.com/aragon/app/commit/e439562bfcbae484ff86c45fb9a5ff4ef0bafc8c) Thanks [@tyhonchik](https://github.com/tyhonchik)! - The heading pattern of the corpus loader no longer backtracks quadratically on long runs of spaces (CodeQL `js/polynomial-redos`).

- Index the pages the knowledge base changed since the previous release: 49 added, 33 changed, 38 removed.

    - Added `/application/actions`
    - Added `/application/actions/action-builder`
    - Added `/application/actions/action-simulation`
    - Added `/application/actions/basic-action-views`
    - Added `/application/actions/execution-routing`
    - Added `/application/actions/submitting-a-transaction`
    - Added `/application/availability`
    - Added `/application/availability/app-cms`
    - Added `/application/availability/aragon-deployed-plugins`
    - Added `/application/availability/plugin-compatibility`
    - Added `/application/availability/supported-chains`
    - Added `/application/identity`
    - Added `/application/identity/address-display`
    - Added `/application/identity/address-input`
    - Added `/application/identity/aragon-names`
    - Added `/application/identity/aragon-profiles`
    - Added `/application/identity/connecting-a-safe`
    - Added `/application/identity/wallet-connection`
    - Added `/application/interactions`
    - Added `/application/interactions/alerts`
    - Added `/application/interactions/collection-pages`
    - Added `/application/interactions/metadata-input`
    - Added `/application/interactions/wizard`
    - Added `/application/support`
    - Added `/application/support/aragon-assistant`
    - Added `/application/support/getting-help`
    - Added `/governance/configuration`
    - Added `/governance/configuration/admin-governance`
    - Added `/governance/configuration/governance-designer`
    - Added `/governance/configuration/process-removal`
    - Added `/governance/execution-targets`
    - Added `/governance/participation`
    - Added `/governance/participation/aragon-notifications`
    - Added `/governance/participation/benqi-lending-market-gauges`
    - Added `/governance/participation/delegate-profile-record`
    - Added `/governance/participation/gauge-voting`
    - Added `/governance/participation/token-panel`
    - Added `/governance/participation/velocker`
    - Added `/governance/proposals`
    - Added `/governance/proposals/proposal-creation`
    - Added `/governance/proposals/proposal-identifiers`
    - Added `/governance/proposals/proposal-status`
    - Added `/governance/staged-governance`
    - Added `/governance/staged-governance/multisig-gates`
    - Added `/governance/staged-governance/optimistic-governance`
    - Added `/governance/staged-governance/safe-as-a-body`
    - Added `/governance/staged-governance/stage`
    - Added `/guides/make-your-dao-immutable`
    - Added `/guides/set-up-a-guardian-dao`
    - Changed `/`
    - Changed `/access-control/gradual-permission-handover`
    - Changed `/access-control/scoped-authority`
    - Changed `/accounts`
    - Changed `/accounts/account`
    - Changed `/accounts/account-creation`
    - Changed `/accounts/contract-upgrades`
    - Changed `/accounts/dashboard`
    - Changed `/accounts/executing-on-a-linked-account`
    - Changed `/accounts/linked-account`
    - Changed `/accounts/safe`
    - Changed `/accounts/settings`
    - Changed `/application`
    - Changed `/application/explore-page`
    - Changed `/governance`
    - Changed `/governance/action`
    - Changed `/governance/body`
    - Changed `/governance/cross-chain-execution`
    - Changed `/governance/member`
    - Changed `/governance/plugin`
    - Changed `/governance/process`
    - Changed `/governance/proposal`
    - Changed `/guides`
    - Changed `/guides/choose-token-voting-power-mechanism`
    - Changed `/guides/harden-token-governance-against-attacks`
    - Changed `/guides/multisigs-in-advanced-governance`
    - Changed `/guides/safe-vs-aragon-multisig`
    - Changed `/osx-and-the-platform`
    - Changed `/treasury/assets`
    - Changed `/treasury/capital-distributor`
    - Changed `/treasury/create-transaction`
    - Changed `/treasury/transactions`
    - Changed `/value-proposition`
    - Removed `/application/action-builder`
    - Removed `/application/action-simulation`
    - Removed `/application/address-display`
    - Removed `/application/address-input`
    - Removed `/application/alerts`
    - Removed `/application/app-cms`
    - Removed `/application/aragon-assistant`
    - Removed `/application/aragon-deployed-plugins`
    - Removed `/application/aragon-names`
    - Removed `/application/aragon-profiles`
    - Removed `/application/basic-action-views`
    - Removed `/application/collection-pages`
    - Removed `/application/connecting-a-safe`
    - Removed `/application/execution-routing`
    - Removed `/application/getting-help`
    - Removed `/application/metadata-input`
    - Removed `/application/plugin-compatibility`
    - Removed `/application/submitting-a-transaction`
    - Removed `/application/supported-chains`
    - Removed `/application/wallet-connection`
    - Removed `/application/wizard`
    - Removed `/governance/admin-flow`
    - Removed `/governance/aragon-notifications`
    - Removed `/governance/benqi-lending-market-gauges`
    - Removed `/governance/delegate-profile-record`
    - Removed `/governance/gauge-voting`
    - Removed `/governance/governance-designer`
    - Removed `/governance/multisig-gates`
    - Removed `/governance/optimistic-governance`
    - Removed `/governance/process-removal`
    - Removed `/governance/proposal-creation`
    - Removed `/governance/proposal-identifiers`
    - Removed `/governance/proposal-status`
    - Removed `/governance/safe-as-a-body`
    - Removed `/governance/stage`
    - Removed `/governance/target`
    - Removed `/governance/token-panel`
    - Removed `/governance/velocker`

- Updated dependencies [[`e439562`](https://github.com/aragon/app/commit/e439562bfcbae484ff86c45fb9a5ff4ef0bafc8c)]:
    - @aragon/docs-corpus@0.1.1

## 0.3.3

### Patch Changes

- [#1544](https://github.com/aragon/app/pull/1544) [`b39257b`](https://github.com/aragon/app/commit/b39257b345c0ba667970db78275843c6d52d2c49) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Drop the Vercel Cron Job for the abandoned-blob sweep: the assistant-cleanup.yml workflow now calls `/internal/cleanup` daily on dev and production.

## 0.3.2

### Patch Changes

- [#1474](https://github.com/aragon/app/pull/1474) [`903e5c2`](https://github.com/aragon/app/commit/903e5c2e35d854b4778f2848ef469532fb0f2b70) Thanks [@tyhonchik](https://github.com/tyhonchik)! - `docsLinks` joins the chat features: the host says whether answers may link to the pages of the help center. The assistant reads it with the citations of APP-1229; until then it names no page.

- [#1529](https://github.com/aragon/app/pull/1529) [`142ec69`](https://github.com/aragon/app/commit/142ec694d065dbc21c075e58cada6757fe82ec16) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Update dependencies (@linear/sdk 98, tsup 9, Sentry 10.76, ai 7.0.146, hono 4.13.13)
- Updated dependencies [[`903e5c2`](https://github.com/aragon/app/commit/903e5c2e35d854b4778f2848ef469532fb0f2b70)]:
    - @aragon/assistant-contracts@0.3.1

## 0.3.1

### Patch Changes

- [#1473](https://github.com/aragon/app/pull/1473) [`5637f3b`](https://github.com/aragon/app/commit/5637f3ba6f1ba176ff9268b3676dbfdbb98dd845) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Move the knowledge-base loader (the fetch of aragon/platform-doc, the published-page filter and the link rules) into `@aragon/docs-corpus`, a source-only workspace package the docs site will share with the assistant, so both publish the same pages. The assistant's documentation index is built from it unchanged; the per-environment corpus modes of both consumers now sit in one table there.

- [#1502](https://github.com/aragon/app/pull/1502) [`15a7aff`](https://github.com/aragon/app/commit/15a7aff7d6497653e16ff839b43bfe8d215f446c) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Escape the contact, attachment filenames and app context in Linear ticket bodies, and quote every line of the description whatever its line ending.

- [#1449](https://github.com/aragon/app/pull/1449) [`2c28ae6`](https://github.com/aragon/app/commit/2c28ae66db1ca496314ff47f4c898e8009189a78) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Update dependencies (@linear/sdk 97, Sentry 10.75, ai 7.0.123, hono 4.13.12, sharp 0.35.5)
- Updated dependencies [[`5637f3b`](https://github.com/aragon/app/commit/5637f3ba6f1ba176ff9268b3676dbfdbb98dd845)]:
    - @aragon/docs-corpus@0.1.0

## 0.3.0

### Minor Changes

- [#1394](https://github.com/aragon/app/pull/1394) [`c6e3d70`](https://github.com/aragon/app/commit/c6e3d7045295b954e619659e285ef43723c85eff) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Answer product questions in the support assistant from the platform knowledge base (`aragon/platform-doc`, fetched at build time and bundled as an in-process search index): the agent searches and reads the documentation silently, says so and offers to pass the question on when it does not cover it, and a question the user agrees to pass on becomes a ticket under the `docs-gap` label.

- [#1394](https://github.com/aragon/app/pull/1394) [`c6e3d70`](https://github.com/aragon/app/commit/c6e3d7045295b954e619659e285ef43723c85eff) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Refresh how the support assistant answers from its product knowledge. The corpus loader now leaves the base's `internal/` folder out (builder guidance, design principles, maintenance and product opportunities, excluded from user-facing content by the base's own workflow) and rewrites page links for a reader outside the wiki: a relative link into `protocol-doc/` becomes the public GitHub page of that file, any other relative link keeps its text only. The system prompt is rebuilt from the product owner's review of the first answers: one file per section (role, a routing table of what the user says and what the agent does, product answers, the ticket flow, tone, a closing reminder), about half the rules, each saying what to write with an example where the shape matters. Answers speak to the user in the second person, answer the question and stop, use plain words instead of product jargon or "features", turn a source table into sentences or a complete list, and give every link as markdown with a label. The Aragon team comes up in three situations only — something the app does not have, something the team sets up, a governance design choice — after the answer, in one sentence with the contact form, and none of the source's "paid", "no self-service" or "on request" wording reaches the user. A technical protocol question gets the high-level answer and the matching GitHub page as the OSx developer documentation; a question the documentation does not cover gets "I don't know", the facts at hand and one question about passing it on. The product is Aragon, never "Aragon App". Contracts: a message may be up to 8,000 characters (was 4,000), the same limit the widget now applies in the composer; every app-context value is one bounded line and the ticket fields have ceilings, so a hand-made request cannot push free text into the system prompt or an oversized body into Linear — the app context no longer enters the prompt at all, only the ticket.

    The agent model moves from `deepseek/deepseek-v4-flash` to `deepseek/deepseek-v4.1-flash`, served by the DeepSeek host first and Together AI second instead of Fireworks, which drops v4-flash on 2026-09-25: in a ten-scenario sweep the new model kept every prose rule the old one broke and answered in 4–6.5 s instead of 8–15 s. Search excerpts grow from 1,500 to 2,500 characters so a reference table reaches the model whole.

- [#1310](https://github.com/aragon/app/pull/1310) [`83b8cb8`](https://github.com/aragon/app/commit/83b8cb865f4813f47eaecd504ce2db8ca57e079a) Thanks [@jjavieralv](https://github.com/jjavieralv)! - Rebuild every confirmed attachment in-process before it is queued for the ticket: images are decoded and re-encoded without metadata, PDFs are parsed (object streams included) and rejected when they carry scripts, actions, attached files, rich media, XFA forms or encryption, and the rebuilt bytes replace the upload under a fresh blob. No file leaves our infrastructure.

### Patch Changes

- [#1350](https://github.com/aragon/app/pull/1350) [`242489f`](https://github.com/aragon/app/commit/242489f2143c8d530f18d57dde73345509e07e23) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Drop the Linear URL from the createLinearTicket tool output: users have no access to the Linear workspace, and anything in the output also reaches the model, which would narrate the link into the chat. The tool now returns only the ticket identifier — stored tickets and history entries from before the change still parse, the stale field is stripped.

- [#1303](https://github.com/aragon/app/pull/1303) [`acb5001`](https://github.com/aragon/app/commit/acb5001b3153ca47e34e4c718ffd070bf7b25e20) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Stream every reply against the incoming history, so an approval resume continues the assistant message the draft lives in instead of opening a second one — the sentence written before the tool call was shown again under the created ticket. Attachments now reach the model as a line inside the message that carried them (a `data-attachment` part on the wire, named in the contracts), replacing the positionless "N files are attached" note the model could not place in time: it kept asking for a screenshot the user had just sent.

- [#1358](https://github.com/aragon/app/pull/1358) [`c1cdcf9`](https://github.com/aragon/app/commit/c1cdcf91c64c156311576acf7c67f13eecc8a9d1) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Update dependencies (ai 7.0.79, Sentry 10.71, hono 4.13.4) and move the failed-turn refund into the model-stream error handler: the AI SDK now converts merged-stream errors into error parts before they reach the outer stream callback, which silently skipped the refund.

- [#1423](https://github.com/aragon/app/pull/1423) [`83a52ac`](https://github.com/aragon/app/commit/83a52ac77d1aff6fcd47d303d974f70bad04b1eb) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Rebuild the support assistant: it answers product questions from the documentation alone and only when the app enables it for the conversation, reasons a user's situation through in the open, keeps the chat with zero-data-retention providers (documentation lookups go to providers that do not train on them), and drafts a ticket only once the user has said where and what happened.

- [#1310](https://github.com/aragon/app/pull/1310) [`83b8cb8`](https://github.com/aragon/app/commit/83b8cb865f4813f47eaecd504ce2db8ca57e079a) Thanks [@jjavieralv](https://github.com/jjavieralv)! - Strip invisible format characters from attachment filenames. A right-to-left override made `invoice<RLO>gnp.exe` render as `invoiceexe.png` to whoever opened the support ticket; zero-width characters could likewise make two files carry the same visible name.

- [#1350](https://github.com/aragon/app/pull/1350) [`242489f`](https://github.com/aragon/app/commit/242489f2143c8d530f18d57dde73345509e07e23) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Stop a stalled model from silently swallowing a turn. The AI Gateway only fails a call over to the next model when the upstream _errors_, and the failure actually seen in production is the opposite: the provider accepts the call and goes quiet, so nothing errors and nothing fails over — the same prompt on the same provider answered in 1.0s, 1.7s and 2.3s, then once in 47.8s, then once not at all. A turn now runs on the first model that actually starts answering: a model that produces nothing within its deadline is abandoned for the next one, which is invisible to the user (no content had arrived) and cannot duplicate a ticket (no tool had run).

    If every model stays silent, the wall-clock cap ends the turn — and that no longer fails silently either. The AI SDK closes such a stream with an `abort` chunk, which the widget renders as nothing at all: an empty message, no error, nothing in Sentry. It is now rewritten into a `timeout` error the widget can show, reported, and the turn is refunded so a retry does not cost the user twice. A stop from the composer aborts the stream the same way and is still left alone.

- [#1324](https://github.com/aragon/app/pull/1324) [`c92a3c9`](https://github.com/aragon/app/commit/c92a3c912d24c50f57cf97b2f75acf156c2da7c0) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Update dependencies (@linear/sdk 89, Sentry 10.70, hono 4.13, ai 7.0.60)

- [#1415](https://github.com/aragon/app/pull/1415) [`c020ff9`](https://github.com/aragon/app/commit/c020ff97c172f59165d947842c74f6f99b962d8f) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Update dependencies (@linear/sdk 95, Sentry 10.74, ai 7.0.102, hono 4.13.8, zod 4.6)
- Updated dependencies [[`242489f`](https://github.com/aragon/app/commit/242489f2143c8d530f18d57dde73345509e07e23), [`acb5001`](https://github.com/aragon/app/commit/acb5001b3153ca47e34e4c718ffd070bf7b25e20), [`c6e3d70`](https://github.com/aragon/app/commit/c6e3d7045295b954e619659e285ef43723c85eff), [`c6e3d70`](https://github.com/aragon/app/commit/c6e3d7045295b954e619659e285ef43723c85eff), [`83a52ac`](https://github.com/aragon/app/commit/83a52ac77d1aff6fcd47d303d974f70bad04b1eb), [`242489f`](https://github.com/aragon/app/commit/242489f2143c8d530f18d57dde73345509e07e23)]:
    - @aragon/assistant-contracts@0.3.0

## 0.2.0

### Minor Changes

- [#1255](https://github.com/aragon/app/pull/1255) [`3e7c9fd`](https://github.com/aragon/app/commit/3e7c9fd62afdfd79616e98e319b1baf2b303a037) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Rework the assistant backend into a tool-calling agent: one streamed `/chat` turn with an approval-gated `createLinearTicket` tool, replacing the classify/extract/preview pipeline and the `/issues` endpoints.

- [#1222](https://github.com/aragon/app/pull/1222) [`36c1fc4`](https://github.com/aragon/app/commit/36c1fc44d7a3ca3759d8f7d1c4c4fc1046287c0b) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Scaffold the assistant service: Hono app with /health endpoint and CORS allowlist, per-environment config, Vercel project wiring (preview/dev/production deploys) and the Version-PR release flow

- [#1224](https://github.com/aragon/app/pull/1224) [`0c52e23`](https://github.com/aragon/app/commit/0c52e2351022a4a99ef2d3045dcec234179efb9d) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Add the support-chat intake feature: streaming /chat pipeline (intent classification, field extraction, live collected-fields summary, optional email), idempotent /issues creation in Linear with attachment transfer at creation time, client-direct file uploads to Vercel Blob (token/confirm/delete endpoints, server-side magic-byte validation at confirm, daily orphan-cleanup cron), per-IP rate limiting via Upstash, structured step logs with Sentry, runtime env delivery for Vercel deployments and preview CORS narrowed to the aragon-app scope

### Patch Changes

- [#1242](https://github.com/aragon/app/pull/1242) [`4977e3e`](https://github.com/aragon/app/commit/4977e3e565c58842853835796a0a040e28cb5b75) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Move the static Linear ticket texts into chat/prompts/issueTexts.ts so all service copy lives under chat/prompts/

- [#1242](https://github.com/aragon/app/pull/1242) [`4977e3e`](https://github.com/aragon/app/commit/4977e3e565c58842853835796a0a040e28cb5b75) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Turn/size-limit fixed replies point users to the actual "Prepare ticket" button instead of the removed "Create ticket"

- Updated dependencies [[`3e7c9fd`](https://github.com/aragon/app/commit/3e7c9fd62afdfd79616e98e319b1baf2b303a037), [`0c52e23`](https://github.com/aragon/app/commit/0c52e2351022a4a99ef2d3045dcec234179efb9d), [`36c1fc4`](https://github.com/aragon/app/commit/36c1fc44d7a3ca3759d8f7d1c4c4fc1046287c0b), [`0c52e23`](https://github.com/aragon/app/commit/0c52e2351022a4a99ef2d3045dcec234179efb9d)]:
    - @aragon/assistant-contracts@0.2.0
