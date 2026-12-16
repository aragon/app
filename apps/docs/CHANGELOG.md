# @aragon/docs

## 0.1.5

### Patch Changes

- [#1694](https://github.com/aragon/app/pull/1694) [`17f7e63`](https://github.com/aragon/app/commit/17f7e6381adc4260253d6cc6a7d015e14ac6ecfd) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Update dependencies (fumadocs 16.19, Next.js 16.5)

## 0.1.4

### Patch Changes

- [#1610](https://github.com/aragon/app/pull/1610) [`892d99b`](https://github.com/aragon/app/commit/892d99b5d925c93057b012adfcd90775fafb58db) Thanks [@evanaronson](https://github.com/evanaronson)! - The help site's header, footer, page actions and base styles take their colours from the Governance UI Kit's role classes (`bg-surface-primary`, `text-surface-secondary`, …) instead of palette classes. Nothing looks different.

- [#1612](https://github.com/aragon/app/pull/1612) [`4d88d22`](https://github.com/aragon/app/commit/4d88d22272d8b12731749d847b21ce06432ff722) Thanks [@evanaronson](https://github.com/evanaronson)! - The help site's header, footer and page pager use the Governance UI Kit's spacing roles. Nothing looks different.

- [#1611](https://github.com/aragon/app/pull/1611) [`ffdc9d6`](https://github.com/aragon/app/commit/ffdc9d61c729acaec7a8d78a8c8d285c126168a6) Thanks [@evanaronson](https://github.com/evanaronson)! - The help site's header and footer use the Governance UI Kit's typography roles. Nothing looks different.

## 0.1.3

### Patch Changes

- [#1591](https://github.com/aragon/app/pull/1591) [`a3c7bc7`](https://github.com/aragon/app/commit/a3c7bc7959a37d48fe791e2c01c9e73fc93f7ab3) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Link the help center back to the app through root-relative links, so a reader stays on the app host that serves it.

- [#1563](https://github.com/aragon/app/pull/1563) [`89bfd83`](https://github.com/aragon/app/commit/89bfd83812d655bca941e06f551ef02986a2b1a3) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Bump Next.js to 16.4.6 (catalog floor raised from `^16.4.2`), fixing the vulnerability Next flags on dev start.

## 0.1.2

### Patch Changes

- [#1582](https://github.com/aragon/app/pull/1582) [`c56915d`](https://github.com/aragon/app/commit/c56915db420284269d4bff0b0f6c14ce4c014359) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Update dependencies (fumadocs 16.18, Next.js 16.4.5)

## 0.1.1

### Patch Changes

- [#1571](https://github.com/aragon/app/pull/1571) [`1bd347b`](https://github.com/aragon/app/commit/1bd347bd719091aa82da395b9d25a6b7b362ed88) Thanks [@tyhonchik](https://github.com/tyhonchik)! - `pnpm content:diff` takes the consumer whose pages it compares (`site`, the default, or `assistant`), so the assistant release lists the pages of the knowledge base it indexes the way the docs release does.

- [#1571](https://github.com/aragon/app/pull/1571) [`1bd347b`](https://github.com/aragon/app/commit/1bd347bd719091aa82da395b9d25a6b7b362ed88) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Nest the sidebar the way the knowledge base nests its folders: a folder inside an area sits under the area, in the order the area's index links to it, instead of at the top level.

- Publish the pages the knowledge base changed since the previous release: 75 added, 13 changed, 5 removed.

    - Added `/help/access-control/authorization-and-execution`
    - Added `/help/access-control/permission-viewer`
    - Added `/help/access-control/scoped-authority`
    - Added `/help/accounts/account-creation`
    - Added `/help/accounts/dashboard`
    - Added `/help/accounts/executing-on-a-linked-account`
    - Added `/help/accounts/linked-account`
    - Added `/help/accounts/settings`
    - Added `/help/application/actions`
    - Added `/help/application/actions/action-builder`
    - Added `/help/application/actions/action-simulation`
    - Added `/help/application/actions/basic-action-views`
    - Added `/help/application/actions/execution-routing`
    - Added `/help/application/actions/submitting-a-transaction`
    - Added `/help/application/availability`
    - Added `/help/application/availability/app-cms`
    - Added `/help/application/availability/aragon-deployed-plugins`
    - Added `/help/application/availability/plugin-compatibility`
    - Added `/help/application/availability/supported-chains`
    - Added `/help/application/explore-page`
    - Added `/help/application/identity`
    - Added `/help/application/identity/address-display`
    - Added `/help/application/identity/address-input`
    - Added `/help/application/identity/aragon-names`
    - Added `/help/application/identity/aragon-profiles`
    - Added `/help/application/identity/connecting-a-safe`
    - Added `/help/application/identity/wallet-connection`
    - Added `/help/application/interactions`
    - Added `/help/application/interactions/alerts`
    - Added `/help/application/interactions/collection-pages`
    - Added `/help/application/interactions/metadata-input`
    - Added `/help/application/interactions/wizard`
    - Added `/help/application/support`
    - Added `/help/application/support/aragon-assistant`
    - Added `/help/application/support/getting-help`
    - Added `/help/governance/body`
    - Added `/help/governance/configuration`
    - Added `/help/governance/configuration/admin-governance`
    - Added `/help/governance/configuration/governance-designer`
    - Added `/help/governance/configuration/process-removal`
    - Added `/help/governance/cross-chain-execution`
    - Added `/help/governance/execution-targets`
    - Added `/help/governance/member`
    - Added `/help/governance/participation`
    - Added `/help/governance/participation/aragon-notifications`
    - Added `/help/governance/participation/benqi-lending-market-gauges`
    - Added `/help/governance/participation/delegate-profile-record`
    - Added `/help/governance/participation/gauge-voting`
    - Added `/help/governance/participation/token-panel`
    - Added `/help/governance/participation/velocker`
    - Added `/help/governance/plugin`
    - Added `/help/governance/process`
    - Added `/help/governance/proposals`
    - Added `/help/governance/proposals/proposal-creation`
    - Added `/help/governance/proposals/proposal-identifiers`
    - Added `/help/governance/proposals/proposal-status`
    - Added `/help/governance/staged-governance`
    - Added `/help/governance/staged-governance/multisig-gates`
    - Added `/help/governance/staged-governance/optimistic-governance`
    - Added `/help/governance/staged-governance/safe-as-a-body`
    - Added `/help/governance/staged-governance/stage`
    - Added `/help/guides`
    - Added `/help/guides/choose-token-voting-power-mechanism`
    - Added `/help/guides/harden-token-governance-against-attacks`
    - Added `/help/guides/make-your-dao-immutable`
    - Added `/help/guides/multisigs-in-advanced-governance`
    - Added `/help/guides/safe-vs-aragon-multisig`
    - Added `/help/guides/set-up-a-guardian-dao`
    - Added `/help/osx-and-the-platform`
    - Added `/help/treasury`
    - Added `/help/treasury/assets`
    - Added `/help/treasury/capital-distributor`
    - Added `/help/treasury/create-transaction`
    - Added `/help/treasury/transactions`
    - Added `/help/treasury/vault`
    - Changed `/help`
    - Changed `/help/access-control`
    - Changed `/help/access-control/gradual-permission-handover`
    - Changed `/help/access-control/osx-authorization-paths`
    - Changed `/help/accounts`
    - Changed `/help/accounts/account`
    - Changed `/help/accounts/contract-upgrades`
    - Changed `/help/accounts/safe`
    - Changed `/help/application`
    - Changed `/help/governance`
    - Changed `/help/governance/action`
    - Changed `/help/governance/proposal`
    - Changed `/help/value-proposition`
    - Removed `/help/application/aragon-deployed-plugins`
    - Removed `/help/application/plugin-compatibility`
    - Removed `/help/governance/proposal-status`
    - Removed `/help/governance/stage`
    - Removed `/help/governance/target`

## 0.1.0

### Minor Changes

- [#1526](https://github.com/aragon/app/pull/1526) [`c644df5`](https://github.com/aragon/app/commit/c644df5a14c20e17892fcf194eb2ec891472246b) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Publish the platform knowledge base at app.aragon.org/help: the pages the product owner validated, with their markdown copies, search and sitemap. Every release is tested on stg.platform-doc.aragon.org, and production gets the same pages.

### Patch Changes

- Publish the pages the knowledge base changed since the previous release: 18 added, 0 changed, 0 removed.

    - Added `/help`
    - Added `/help/access-control`
    - Added `/help/access-control/gradual-permission-handover`
    - Added `/help/access-control/osx-authorization-paths`
    - Added `/help/accounts`
    - Added `/help/accounts/account`
    - Added `/help/accounts/contract-upgrades`
    - Added `/help/accounts/safe`
    - Added `/help/application`
    - Added `/help/application/aragon-deployed-plugins`
    - Added `/help/application/plugin-compatibility`
    - Added `/help/governance`
    - Added `/help/governance/action`
    - Added `/help/governance/proposal`
    - Added `/help/governance/proposal-status`
    - Added `/help/governance/stage`
    - Added `/help/governance/target`
    - Added `/help/value-proposition`
