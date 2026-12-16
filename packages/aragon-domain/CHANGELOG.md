# @aragon/aragon-domain

## 0.4.3

### Patch Changes

- [#1694](https://github.com/aragon/app/pull/1694) [`17f7e63`](https://github.com/aragon/app/commit/17f7e6381adc4260253d6cc6a7d015e14ac6ecfd) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Update dependencies (viem 2.58.10, vitest 5.1.2)

## 0.4.2

### Patch Changes

- [#1582](https://github.com/aragon/app/pull/1582) [`c56915d`](https://github.com/aragon/app/commit/c56915db420284269d4bff0b0f6c14ce4c014359) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Update dependencies (viem 2.57.17, vitest 5.1)

## 0.4.1

### Patch Changes

- [#1425](https://github.com/aragon/app/pull/1425) [`b6f8776`](https://github.com/aragon/app/commit/b6f8776759d622881e31bc477946ed9d2c60383d) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Move the package into the aragon/app monorepo, with its history.

- [#1449](https://github.com/aragon/app/pull/1449) [`2c28ae6`](https://github.com/aragon/app/commit/2c28ae66db1ca496314ff47f4c898e8009189a78) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Update dependencies (viem 2.57.1, vitest 5)

- [#1529](https://github.com/aragon/app/pull/1529) [`142ec69`](https://github.com/aragon/app/commit/142ec694d065dbc21c075e58cada6757fe82ec16) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Update dependencies (viem 2.57.7, vitest 5.0.5, tsup 9)

## 0.4.0

### Minor Changes

- [#4](https://github.com/aragon/aragon-domain/pull/4) [`318c1e8`](https://github.com/aragon/aragon-domain/commit/318c1e807311405960f2af1d2bcc21ae21ad6696) Thanks [@asciiman](https://github.com/asciiman)! - Add the `getTokenVotingMembership` use case: a paginated, voting-power-ordered list of a TokenVoting plugin's ERC20Votes members, scoped by chain id and enriched with primary ENS names resolved through viem. `AragonDomain.load` now takes an `RpcUrls` map (RPC endpoints keyed by chain id) alongside the `EnvioClient`; the mainnet (chain id 1) entry is required and `load` throws without it instead of letting ENS lookups fall back to viem's public endpoint.

## 0.3.1

### Patch Changes

- [#16](https://github.com/aragon/aragon-domain/pull/16) [`6a37fd8`](https://github.com/aragon/aragon-domain/commit/6a37fd88a2b6d23924f1f9cc2aefe399507d665c) Thanks [@asciiman](https://github.com/asciiman)! - Export MemberProfileTextRecordDTO

- [#18](https://github.com/aragon/aragon-domain/pull/18) [`9a2f445`](https://github.com/aragon/aragon-domain/commit/9a2f445dc9c628294553a6a2aa1b3ce3d84c71d5) Thanks [@asciiman](https://github.com/asciiman)! - Export GetMemberProfileTextRecordsDTO

## 0.3.0

### Minor Changes

- [#15](https://github.com/aragon/aragon-domain/pull/15) [`0f63598`](https://github.com/aragon/aragon-domain/commit/0f63598d834be0e45a4008ad25af703f283cb4f0) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Rename package from `@aragon/aragon-subdomain` to `@aragon/aragon-domain`. Public controller export is now `AragonDomain`.

### Patch Changes

- [#6](https://github.com/aragon/aragon-domain/pull/6) [`dc4b0ba`](https://github.com/aragon/aragon-domain/commit/dc4b0badfd84638c1c1b158f7db7562e619138cc) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Update dependencies, align pnpm supply-chain configuration with the app repository and resolve all known audit vulnerabilities

## 0.2.0

### Minor Changes

- [#3](https://github.com/aragon/aragon-domain/pull/3) [`bd9fff8`](https://github.com/aragon/aragon-domain/commit/bd9fff8beb08911fe4b796ef237211f7fb041f7d) Thanks [@asciiman](https://github.com/asciiman)! - Look up member profile ENS records

### Patch Changes

- [#1](https://github.com/aragon/aragon-domain/pull/1) [`11e3275`](https://github.com/aragon/aragon-domain/commit/11e3275bcdd0815509523f9410cbc5f004fa86e0) Thanks [@jjavieralv](https://github.com/jjavieralv)! - Adding CI flow for initial version
