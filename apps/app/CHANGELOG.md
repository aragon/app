# @aragon/app

## 1.50.0

### Minor Changes

- [#1692](https://github.com/aragon/app/pull/1692) [`668293b`](https://github.com/aragon/app/commit/668293b90453f66207b69cf0d8aa4e9dbd4fa9fa) Thanks [@brickpop](https://github.com/brickpop)! - Adding actions starts from one "Add action" zone: it opens the action search, which also offers WalletConnect, file upload and, for a pasted address, "Transfer to this address", and it takes a dropped JSON file of actions. The actions steps end with More ("Download actions as JSON", "Remove all actions"), Simulate and a plain submit. Invalid fields stop Next, Publish and Simulate: the page scrolls to the first one and focuses it, or to its error message when the field has no element. A field shows its error once the user touched or changed it, or a submit ran since it appeared, so a just-added action shows none; a check that another field triggers shows on such a field from then on. Every form follows this rule: a saved name opens with no error until it is edited or saved, and the process form shows "no body can create proposals" as a notice while the settings have that problem. The nested actions dialog's Save is no longer disabled by invalid actions: it shows their errors and scrolls to the first.

- [#1704](https://github.com/aragon/app/pull/1704) [`1c73ad6`](https://github.com/aragon/app/commit/1c73ad6c41538090653f3d309e7a4ce9ae6ee2c2) Thanks [@brickpop](https://github.com/brickpop)! - Address fields offer the addresses you used last on this device (five per network, each removable) and, with workspaces on, the names of your address books: the current workspace first, then each other workspace. Type to filter by name or address, or pick "Add address" to name what you typed. Fields that only take a contract, a plugin or a condition, and the field that names a new address, stay plain. The action search shares the address list's keys and key hints, Tab closes its menu, Arrow up no longer opens a closed one, and a closed menu forgets its active item.

- [#1706](https://github.com/aragon/app/pull/1706) [`6171835`](https://github.com/aragon/app/commit/61718356094a1f6156aa7ea2fdcb09b3c4badd9c) Thanks [@tyhonchik](https://github.com/tyhonchik)! - "New transaction" and "Send" in a workspace no longer list a DAO as not eligible when your wallet cannot execute on it: choosing it creates a proposal instead, starting on the actions (with the transfer already added for "Send") and then asking for the description.

- [#1696](https://github.com/aragon/app/pull/1696) [`b6fce36`](https://github.com/aragon/app/commit/b6fce369eb10bd80ea43c4a5dc577df847421b8c) Thanks [@milosh86](https://github.com/milosh86)! - Show the value held on its network next to each suggested Safe when selecting accounts for a workspace

- [#1720](https://github.com/aragon/app/pull/1720) [`1cd5f67`](https://github.com/aragon/app/commit/1cd5f67ec03d2176dbe0de0b541852dd29519653) Thanks [@evanaronson](https://github.com/evanaronson)! - Add Sio's color, typography and spacing designs behind three feature flags, on for previews, dev and new.app and off in production. With the flags off, the footer fits on one line, help text and tags are smaller, page sections are further apart and Markdown text is darker.

- [#1710](https://github.com/aragon/app/pull/1710) [`91acb6e`](https://github.com/aragon/app/commit/91acb6e8062bf8b5a714add6b5bfd3d801add594) Thanks [@milosh86](https://github.com/milosh86)! - Add a Delete workspace section to the workspace settings page. It offers to export the workspace first, asks to confirm, then deletes the workspace from this browser and opens the first workspace left, or Getting started when none is.

### Patch Changes

- [#1705](https://github.com/aragon/app/pull/1705) [`a2d489c`](https://github.com/aragon/app/commit/a2d489cfaf32b7472efd6a65055be2d0901d4d55) Thanks [@milosh86](https://github.com/milosh86)! - Show ENS names for picked Safe owners and report an unresolved new owner as invalid instead of mandatory

- [#1646](https://github.com/aragon/app/pull/1646) [`f090d80`](https://github.com/aragon/app/commit/f090d80c26865acefa10f369efaf12404f961cd2) Thanks [@evanaronson](https://github.com/evanaronson)! - Add a role inspector to the debug panel that shows an element's color, text and spacing roles on hover and lets designers flag the role it should have.

- [#1702](https://github.com/aragon/app/pull/1702) [`a3e0273`](https://github.com/aragon/app/commit/a3e02730f13f92bb38298a0c6c2e4d8565534e7f) Thanks [@milosh86](https://github.com/milosh86)! - Fix the min and max form error messages to state that the limit itself is allowed

- [#1703](https://github.com/aragon/app/pull/1703) [`8458235`](https://github.com/aragon/app/commit/8458235533742f62924a2dc2f37c4417dfd76ac7) Thanks [@brickpop](https://github.com/brickpop)! - Fix native-token transfers that could be encoded as a token transfer to the recipient: a transfer holds the token, recipient and amount picked, and its call is built from them when the actions are published, executed, simulated or downloaded. An amount that is empty, too large or more precise than the token is refused, never sent rounded, and downloading and simulating check the actions first.

- [#1722](https://github.com/aragon/app/pull/1722) [`4eb9021`](https://github.com/aragon/app/commit/4eb9021823602ad52840cf482b0c6e65aa0a043a) Thanks [@tyhonchik](https://github.com/tyhonchik)! - A vote's proposal is typed as the fields the votes endpoint returns, so a link built from a missing field no longer compiles.

## 1.49.0

### Minor Changes

- [#1691](https://github.com/aragon/app/pull/1691) [`b9bf374`](https://github.com/aragon/app/commit/b9bf3743b20645b71a920c112c84c42a36eb719b) Thanks [@brickpop](https://github.com/brickpop)! - The token button of an asset field names the token by its symbol, its hidden characters made visible, with no address popover; an ERC-20 token with no symbol shows its short address. In workspace admin, each account row's menu has "Edit name", which opens the name dialog for the account's address and network, and the address book rows' menu reads "Edit name" and "Remove name". On the explore page, the address popover of each DAO links to the block explorer of the DAO's network.

- [#1695](https://github.com/aragon/app/pull/1695) [`5886f56`](https://github.com/aragon/app/commit/5886f562e18ff613a09e64d8b6840643057d3863) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Add Send and Receive buttons to the workspace Assets page: Send opens a new transaction with a transfer already added, Receive shows the account's address to send assets to, and both ask which account first when several are in view. Title the Deposit dialog "Receive", and skip the account selection of "New transaction" when a single account is in view.

### Patch Changes

- [#1714](https://github.com/aragon/app/pull/1714) [`7cb6627`](https://github.com/aragon/app/commit/7cb6627abe2cfd5f46d40afe48d8c071a770472d) Thanks [@milosh86](https://github.com/milosh86)! - Fix the crash on pages of a DAO whose metadata has no name, and show its short address where its name would be and the default description where it has none

- [#1697](https://github.com/aragon/app/pull/1697) [`1e3ee39`](https://github.com/aragon/app/commit/1e3ee39e75965599d23804b8d8054ce140cb2f05) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Send fewer spans to Sentry: requests without a user agent and HEAD requests are traced at 1%, still enough to count them, and the short lifecycle spans Next.js opens for every request are dropped.

## 1.48.0

### Minor Changes

- [#1656](https://github.com/aragon/app/pull/1656) [`03b084d`](https://github.com/aragon/app/commit/03b084d98fda32b6e38dbe67e7454c3f4932ea68) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Replace the Create workspace wizard with an Add workspace dialog that creates an empty workspace or imports one from a file, opened from the workspace menu, the workspace-not-found states and Explore. Retitle Getting started "Set up your workspace", label every create-account button "Create account", and say "create" instead of "deploy" in the account creation copy.

- [#1634](https://github.com/aragon/app/pull/1634) [`d12210e`](https://github.com/aragon/app/commit/d12210ef3de2b08b809884fc3fe3a702429d8efa) Thanks [@brickpop](https://github.com/brickpop)! - Add the address book: names for addresses, saved per workspace and network. Every address in the app shows its name, and its popover lists all its names with where each comes from (your workspace, other workspaces, DAOs and their plugins, ENS), the full address and a link to the block explorer. Name an address from the pencil in its popover, or manage names in the new "Address book" section of the workspace settings. Workspace accounts take their names from the address book, so adding a Safe asks for no name. Workspace names are now unique. Workspace exports move to version 3: earlier files no longer import, and names saved on accounts before are dropped.

- [#1686](https://github.com/aragon/app/pull/1686) [`aefe10f`](https://github.com/aragon/app/commit/aefe10f24e4ae26f30059b14669a6f2414e22f51) Thanks [@brickpop](https://github.com/brickpop)! - Every name says where it comes from, such as ENS, OSx metadata or a verified contract. Native-token rows read "Native token" instead of an address. The user menu has a button to copy your wallet address.

- [#1687](https://github.com/aragon/app/pull/1687) [`1c31c1b`](https://github.com/aragon/app/commit/1c31c1b0b6a4ead874aa84431dc849ad58bfd2fa) Thanks [@brickpop](https://github.com/brickpop)! - Names from another workspace are never shown as an address's name: they are listed in its popover, with their workspace. The address popover of a workspace account shows the account's avatar: its own, else the initials of a DAO or the Safe logo.

- [#1675](https://github.com/aragon/app/pull/1675) [`3268f31`](https://github.com/aragon/app/commit/3268f31bcb486a676c1c8641a1774cc104ed19d0) Thanks [@tyhonchik](https://github.com/tyhonchik)! - OCC also writes every analytics event, plus page views, wallet connects and returns to an open tab, to our own Postgres through `/api/activity`, with a persistent visitor ID, the country Vercel derives from the IP (the IP itself is not stored), the connected wallet, the workspace and selected account, and the Safe and transaction an event is about. Test and bot traffic is flagged, not dropped, and the footers show a one-line notice about the analytics cookie. Plausible receives the same events as before but never those identifiers; prop values that look like an address or a hash are dropped before they reach it. Its endpoint `/api/analytics` now cuts the page URL and the referrer of every event to origin and path, with addresses and hashes masked and only Plausible's attribution parameters kept from the query. It forwards the event with the client IP and the browser headers Plausible's bot filter reads, no longer the browser's cookies, and Sentry no longer receives request cookies.

- [#1656](https://github.com/aragon/app/pull/1656) [`03b084d`](https://github.com/aragon/app/commit/03b084d98fda32b6e38dbe67e7454c3f4932ea68) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Rework the DAO and workspace dashboards: no header avatar, a total balance stat on the workspace overview, new To do and empty-state copy, Proposal and Deposit buttons on the DAO dashboard and a new Deposit dialog

- [#1656](https://github.com/aragon/app/pull/1656) [`03b084d`](https://github.com/aragon/app/commit/03b084d98fda32b6e38dbe67e7454c3f4932ea68) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Simplify the sidebar: one list of section links, a user menu on the account card with To do and its count, 320px workspace and account menus with Workspace settings, and the Aragon footer as one line at the end of the page. Remove the links to Explore from the footer and the DAO navigation dialog.

- [#1688](https://github.com/aragon/app/pull/1688) [`6ee5578`](https://github.com/aragon/app/commit/6ee557898d69997e69466962b6b5948ea8db06a0) Thanks [@evanaronson](https://github.com/evanaronson)! - Give OCC its own link previews, titled "Aragon | {page}" or "{DAO name} | {page}". Every page now sends its own URL as `og:url`, and a DAO without an avatar shows the default share image.

- [#1656](https://github.com/aragon/app/pull/1656) [`03b084d`](https://github.com/aragon/app/commit/03b084d98fda32b6e38dbe67e7454c3f4932ea68) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Make the workspace Safe overview the Safe's page (balance, queued transactions to sign, New transaction, Deposit), remove the standalone Safe page, link Safes to the block explorer and pin a new Safe's details on IPFS as its first step

### Patch Changes

- [#1672](https://github.com/aragon/app/pull/1672) [`bd679c5`](https://github.com/aragon/app/commit/bd679c51537704dfd2aa1efbf8b9ed0d0612e632) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Demo workspace links opened in a new tab show account names instead of addresses, and nested Aragon registry names such as `vitalik.eth.aragon.eth` show in full.

- [#1674](https://github.com/aragon/app/pull/1674) [`1f2d68c`](https://github.com/aragon/app/commit/1f2d68c27757686819f954ca096c9a6958ec56e0) Thanks [@milosh86](https://github.com/milosh86)! - Show a newly created or confirmed Safe transaction in the workspace transactions list right away.

- [#1637](https://github.com/aragon/app/pull/1637) [`400f355`](https://github.com/aragon/app/commit/400f3552a419850b68570c76cedc99b7c99fa4e8) Thanks [@milosh86](https://github.com/milosh86)! - Always open workspace pages with a workspace: create an empty "My workspace" on the first visit, give workspaces globally unique IDs, and have Getting started add the picked accounts to that default workspace

- [#1654](https://github.com/aragon/app/pull/1654) [`54c00d0`](https://github.com/aragon/app/commit/54c00d037a02bedc5fa1b7c8a65c4144fe62ce8a) Thanks [@milosh86](https://github.com/milosh86)! - Keep the breadcrumbs of the workspace proposal and member details inside the workspace, led by the account on "All accounts"

- [#1677](https://github.com/aragon/app/pull/1677) [`36c836d`](https://github.com/aragon/app/commit/36c836d694dc2f21b8d549e87259d9135f489e0e) Thanks [@tyhonchik](https://github.com/tyhonchik)! - The wallet modal closes once the wallet is connected, also when the connection did not come from the modal itself, such as the wallet reconnecting after a page load.

- [#1653](https://github.com/aragon/app/pull/1653) [`fa4e3de`](https://github.com/aragon/app/commit/fa4e3ded3e60aaf50c22a44d61d58a8a16d04231) Thanks [@milosh86](https://github.com/milosh86)! - Keep the workspace proposal and execute wizards inside the workspace when the permission guard redirects, and on the not-found, indexing fallback, execute success and "View proposal" links

- [#1659](https://github.com/aragon/app/pull/1659) [`e5c7dd8`](https://github.com/aragon/app/commit/e5c7dd8fb088c25c558794dd8db02c4f336fe182) Thanks [@milosh86](https://github.com/milosh86)! - Register the Safes of a workspace for tracking when the workspace is opened, so their assets and transactions show up in the workspace lists, and say on the asset and transaction lists when a Safe's data is still being synced

- [#1681](https://github.com/aragon/app/pull/1681) [`0e7b34b`](https://github.com/aragon/app/commit/0e7b34b4296d850fd2acde9acc4ef6b60ed8de53) Thanks [@tyhonchik](https://github.com/tyhonchik)! - The OCC events store now records the workspace on the first page view of a demo workspace, and flags requests from headless Chrome as automated.

- [#1685](https://github.com/aragon/app/pull/1685) [`3579529`](https://github.com/aragon/app/commit/3579529c4ea709bf25643651a305b4f8be4264f6) Thanks [@milosh86](https://github.com/milosh86)! - Show an approved or executed Safe transaction in the workspace transactions list sooner after the change.

- [#1656](https://github.com/aragon/app/pull/1656) [`03b084d`](https://github.com/aragon/app/commit/03b084d98fda32b6e38dbe67e7454c3f4932ea68) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Every Connect button opens the wallet modal directly, without the Aragon connect-wallet dialog before it.

- [#1683](https://github.com/aragon/app/pull/1683) [`b5c03e8`](https://github.com/aragon/app/commit/b5c03e816593365c6659f8e358a3dd7bd3ef0bf7) Thanks [@tyhonchik](https://github.com/tyhonchik)! - The footer at the end of the content column keeps its links apart from its plain text: the analytics notice sits with the copyright and the version at the end of the line. The app no longer uses middle dots as separators: the copyright and the version, the workspace tabs ("DAO: process"), the to-do rows, the onchain rejection rows and the Alchemix delegate vote lines read without them.

- [#1694](https://github.com/aragon/app/pull/1694) [`17f7e63`](https://github.com/aragon/app/commit/17f7e6381adc4260253d6cc6a7d015e14ac6ecfd) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Update dependencies (Next.js 16.5, viem 2.58.10, wagmi 3.7.12, Reown AppKit 2, @xyflow/react 13, framer-motion 15, React Query 5.108, assistant-ui 0.15.38, ai 7.1, botid 1.5.14) and rebuild the advisory floors

- [#1671](https://github.com/aragon/app/pull/1671) [`91bbb0e`](https://github.com/aragon/app/commit/91bbb0ec1dd83dc941a76caff3832de3e53d6875) Thanks [@milosh86](https://github.com/milosh86)! - Keep proposal, member, voter, publisher and Safe-blocker links, the process and policy pages and their wizards, and the permission-guard and error-page fallbacks inside the selected workspace. A member's other DAOs, and a newly created DAO, open as accounts of the workspace. A voter's member page opens on the body the vote was cast with, and switching the tab of a member's voting activity no longer changes the body the workspace member page reports.
- Updated dependencies [[`17f7e63`](https://github.com/aragon/app/commit/17f7e6381adc4260253d6cc6a7d015e14ac6ecfd)]:
    - @aragon/assistant-chat@0.5.8

## 1.47.0

### Minor Changes

- [#1628](https://github.com/aragon/app/pull/1628) [`203ded7`](https://github.com/aragon/app/commit/203ded76d0ca4fa25e5aa0879a65e58f6ad6ac06) Thanks [@milosh86](https://github.com/milosh86)! - Offer to simulate a Safe transaction before creating it in the Safe transaction wizard

- [#1621](https://github.com/aragon/app/pull/1621) [`5edc5b9`](https://github.com/aragon/app/commit/5edc5b9aa04bb2a66e32df0b7850358fe714a5a8) Thanks [@milosh86](https://github.com/milosh86)! - Support the transfer action when creating Safe transactions

- [#1620](https://github.com/aragon/app/pull/1620) [`1463848`](https://github.com/aragon/app/commit/1463848e0297e4a2990ff94f7349410980d416f0) Thanks [@milosh86](https://github.com/milosh86)! - Offer WalletConnect actions when creating Safe transactions and only show the authorized-actions switch when an allowlist is set

- [#1612](https://github.com/aragon/app/pull/1612) [`4d88d22`](https://github.com/aragon/app/commit/4d88d22272d8b12731749d847b21ce06432ff722) Thanks [@evanaronson](https://github.com/evanaronson)! - The app and the assistant chat set padding, margins, gaps and control heights through the Governance UI Kit's spacing roles instead of number classes; pages look the same. A lint rule rejects number spacing classes in the app outside a few marked places. The spacing roles and exceptions only the app and the chat use come from the kit's app-only token CSS, not from the published package. The debug panel gets a Spacing switch next to the colour theme and the typography that previews the New, looser and compact densities; like them, it only reaches developers with the panel enabled.

- [#1611](https://github.com/aragon/app/pull/1611) [`ffdc9d6`](https://github.com/aragon/app/commit/ffdc9d61c729acaec7a8d78a8c8d285c126168a6) Thanks [@evanaronson](https://github.com/evanaronson)! - The app and the assistant chat set their text through the Governance UI Kit's typography roles (`type-*` classes) instead of size, line height and weight classes; pages look the same. A lint rule rejects those classes in the app outside a few marked places. The typography exceptions only the app and the chat use come from the kit's app-only token CSS, not from the published package. The debug panel gets a Typography switch next to the colour theme that previews the Next typography; like the theme, it only reaches developers with the panel enabled.

### Patch Changes

- [#1609](https://github.com/aragon/app/pull/1609) [`82cb7df`](https://github.com/aragon/app/commit/82cb7df699faa972ad90e1cfdcd069969f1aaef6) Thanks [@evanaronson](https://github.com/evanaronson)! - Import the kit's token CSS directly instead of a generated copy of it. No visible change.

- [#1610](https://github.com/aragon/app/pull/1610) [`892d99b`](https://github.com/aragon/app/commit/892d99b5d925c93057b012adfcd90775fafb58db) Thanks [@evanaronson](https://github.com/evanaronson)! - The app and the assistant chat take their colours from the Governance UI Kit's role classes (`bg-surface-primary`, `text-surface-secondary`, …) instead of palette classes; pages look the same. Where the app overrides the colour of a kit card, data-list item or navigation bar, the override now carries the important modifier. The debug panel gets a colour theme switch (Today, Next, Dark) for developers: the choice is kept in a cookie, the server renders it only while the debug panel is enabled, and the preview stylesheet loads with the panel, so other users never receive it.
- Updated dependencies [[`892d99b`](https://github.com/aragon/app/commit/892d99b5d925c93057b012adfcd90775fafb58db), [`4d88d22`](https://github.com/aragon/app/commit/4d88d22272d8b12731749d847b21ce06432ff722), [`ffdc9d6`](https://github.com/aragon/app/commit/ffdc9d61c729acaec7a8d78a8c8d285c126168a6)]:
    - @aragon/assistant-chat@0.5.7

## 1.46.0

### Minor Changes

- [#1568](https://github.com/aragon/app/pull/1568) [`60e56de`](https://github.com/aragon/app/commit/60e56de4853be368d81cdd19df467b9d4b17d995) Thanks [@milosh86](https://github.com/milosh86)! - Reject pending Safe transactions from the workspace transactions list: an owner signs the onchain rejection of the transaction's nonce from a Reject action next to approve or execute. A rejection is listed as one and has no actions, the transaction it competes with shows its approvals, and the signing review warns when a Safe transaction pays a gas refund out of the Safe.

- [#1568](https://github.com/aragon/app/pull/1568) [`60e56de`](https://github.com/aragon/app/commit/60e56de4853be368d81cdd19df467b9d4b17d995) Thanks [@milosh86](https://github.com/milosh86)! - Create transactions directly on a Safe from the workspace transactions page: the Transaction action opens a full-page wizard for Safe owners, and the composed actions become one Safe transaction, batched when there is more than one, that the owner reviews, signs and queues for the other owners' approvals

- [#1563](https://github.com/aragon/app/pull/1563) [`89bfd83`](https://github.com/aragon/app/commit/89bfd83812d655bca941e06f551ef02986a2b1a3) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Add the workspace admin page: edit a workspace's details, remove its accounts and export it as JSON, plus an Import workspace item in the workspace selector. The sidebar's Workspace group is now Settings and links to the admin page instead of the edit wizard.

- [#1591](https://github.com/aragon/app/pull/1591) [`a3c7bc7`](https://github.com/aragon/app/commit/a3c7bc7959a37d48fe791e2c01c9e73fc93f7ab3) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Add the OCC soft-launch environment, served at new.app.aragon.org, with its own feature flags and analytics.

- [#1606](https://github.com/aragon/app/pull/1606) [`4c59651`](https://github.com/aragon/app/commit/4c596514a81d19e04680cfbfad4fccd8b029b4d9) Thanks [@Fabricevladimir](https://github.com/Fabricevladimir)! - Show each workspace account's network as a logo badge on its avatar, in the workspace account rows, the Add accounts and Select an account dialogs, Getting started and the account selector.

- [#1595](https://github.com/aragon/app/pull/1595) [`c69a277`](https://github.com/aragon/app/commit/c69a277914ecb72b3ebd4f839e75fb9896fb70ed) Thanks [@Fabricevladimir](https://github.com/Fabricevladimir)! - Add a Getting started screen that creates the first workspace from the accounts a connected wallet picks.

- [#1595](https://github.com/aragon/app/pull/1595) [`c69a277`](https://github.com/aragon/app/commit/c69a277914ecb72b3ebd4f839e75fb9896fb70ed) Thanks [@Fabricevladimir](https://github.com/Fabricevladimir)! - Add a Create account dialog that deploys a multisig DAO from Getting started and the Add accounts dialog.

- [#1595](https://github.com/aragon/app/pull/1595) [`c69a277`](https://github.com/aragon/app/commit/c69a277914ecb72b3ebd4f839e75fb9896fb70ed) Thanks [@Fabricevladimir](https://github.com/Fabricevladimir)! - Add accounts to a workspace from a dialog: suggested DAOs and Safes of the connected wallet, search, and lookup by address or ENS name across every network. The withdraw asset selector and the account selector now share one select component.

- [#1575](https://github.com/aragon/app/pull/1575) [`172862c`](https://github.com/aragon/app/commit/172862c4f231012ebe455ca4dfc18d0be5dda829) Thanks [@Fabricevladimir](https://github.com/Fabricevladimir)! - Open the create-proposal wizard of a DAO account inside the workspace: the proposals page's create action leads to a workspace route that exits back to the account's proposals

### Patch Changes

- [#1563](https://github.com/aragon/app/pull/1563) [`89bfd83`](https://github.com/aragon/app/commit/89bfd83812d655bca941e06f551ef02986a2b1a3) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Add a feature-flagged demo fixture with example DAO and Safe accounts that runs in an isolated, tab-scoped workspace registry.

- [#1563](https://github.com/aragon/app/pull/1563) [`89bfd83`](https://github.com/aragon/app/commit/89bfd83812d655bca941e06f551ef02986a2b1a3) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Add the feature-flagged first-time landing page and workspace account setup actions. Developer tools can export timestamped local workspace registries and replace them from JSON, resuming at the first available workspace after import.

- [#1580](https://github.com/aragon/app/pull/1580) [`e58a6eb`](https://github.com/aragon/app/commit/e58a6eb9981bffacc1160c62428a4c40750cb003) Thanks [@harryburger](https://github.com/harryburger)! - Allow creating a Safe account from the workspace wizard.

- [#1589](https://github.com/aragon/app/pull/1589) [`0cce3df`](https://github.com/aragon/app/commit/0cce3dfe1503e30a5ea3b5960b8b30ff39427e57) Thanks [@milosh86](https://github.com/milosh86)! - Replace the plugin filter tabs with a dropdown on the workspace member, proposal and account members lists

- [#1615](https://github.com/aragon/app/pull/1615) [`0514838`](https://github.com/aragon/app/commit/0514838cc40c5ee5c27a29ed3b5092b60b0fbe7b) Thanks [@milosh86](https://github.com/milosh86)! - Fix search results past the first page in the account select, stop a recent demo visit from sending the workspace entry into the demo, and keep account suggestions when a DAO page fails to load

- [#1595](https://github.com/aragon/app/pull/1595) [`c69a277`](https://github.com/aragon/app/commit/c69a277914ecb72b3ebd4f839e75fb9896fb70ed) Thanks [@Fabricevladimir](https://github.com/Fabricevladimir)! - Smooth the hand-off between the landing page and the workspace, show DAO avatars on the workspace overview, and remove the unreachable workspace edit wizard.

- [#1598](https://github.com/aragon/app/pull/1598) [`2621c8a`](https://github.com/aragon/app/commit/2621c8ab55aef79bb2d63ae24401a56931e6beca) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Accept WebP images in avatar and logo uploads. The upload check reads the file content, so a WebP image saved with a `.png` name failed to pin to IPFS.

- [#1581](https://github.com/aragon/app/pull/1581) [`0bc09d3`](https://github.com/aragon/app/commit/0bc09d3c17d68a0048ac52156c35640980af39a9) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Fix the cross-chain forward-message action crashing when a nested action carries a bigint parameter, such as a token amount.

- [#1590](https://github.com/aragon/app/pull/1590) [`08999bc`](https://github.com/aragon/app/commit/08999bcd34caed93bb28c0e8d2662c1fdd3d311d) Thanks [@milosh86](https://github.com/milosh86)! - Redirect DAO accounts away from the Safe create-transaction wizard and return a 404 for unknown accounts

- [#1563](https://github.com/aragon/app/pull/1563) [`89bfd83`](https://github.com/aragon/app/commit/89bfd83812d655bca941e06f551ef02986a2b1a3) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Bump Next.js to 16.4.6 (catalog floor raised from `^16.4.2`), fixing the vulnerability Next flags on dev start.

- [#1601](https://github.com/aragon/app/pull/1601) [`412581b`](https://github.com/aragon/app/commit/412581b819db469c9b348f9ddd5083ad3fb8ba9c) Thanks [@evanaronson](https://github.com/evanaronson)! - - Show the condition contract that authorizes a process's actions on the process details page when the process has limited execution.
    - Update the description on the delegation panel

- [#1581](https://github.com/aragon/app/pull/1581) [`0bc09d3`](https://github.com/aragon/app/commit/0bc09d3c17d68a0048ac52156c35640980af39a9) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Stop refusing chain reads from browsers that fail the BotID check, deliver server-side Sentry events before the function is suspended, count BotID detections as a metric, record a session replay for every error that is not classified as noise, trace browser requests more often and stop tracing uptime probes.

- [#1608](https://github.com/aragon/app/pull/1608) [`e38b0c7`](https://github.com/aragon/app/commit/e38b0c7afafccb5ea685ef5eaa9ce6a2e5ceaf03) Thanks [@evanaronson](https://github.com/evanaronson)! - Polish workspace navigation: remove the workspace and sidebar account carets, restore the divider between joined selectors, and hide Explore all DAOs from the workspace mobile menu. Use rounded rectangular wallet buttons from tablet width up across navigation. Align account menu labels and show only workspace accounts in the All accounts avatar stack, falling back to the workspace avatar when empty. Correct import/export icons.
- Updated dependencies [[`a3c7bc7`](https://github.com/aragon/app/commit/a3c7bc7959a37d48fe791e2c01c9e73fc93f7ab3)]:
    - @aragon/assistant-chat@0.5.6

## 1.45.0

### Minor Changes

- [#1556](https://github.com/aragon/app/pull/1556) [`d849db1`](https://github.com/aragon/app/commit/d849db19bac97b1fb7a3ea326795e8b3fdeb5785) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Add a to-do list to the workspace overview and a to-dos page, listing the active proposals the connected wallet can still vote on and the queued Safe transactions it can still sign, across every account of the workspace.

- [#1557](https://github.com/aragon/app/pull/1557) [`c5ceebb`](https://github.com/aragon/app/commit/c5ceebb57841dc60dcca22091ba3f986191e7fe2) Thanks [@milosh86](https://github.com/milosh86)! - Approve and execute pending Safe transactions from the workspace transactions list: an expanded pending Safe transaction shows its approval breakdown, confirming owners and Safe settings, with the approve or execute action for the connected owner, and its Tenderly simulation

- [#1574](https://github.com/aragon/app/pull/1574) [`041dc08`](https://github.com/aragon/app/commit/041dc089dc666832f310ffb6a39922e4404871d5) Thanks [@Fabricevladimir](https://github.com/Fabricevladimir)! - Open the direct-execute wizard of a DAO account inside the workspace: the transactions page's create action leads to a workspace route that exits back to the account's transactions

### Patch Changes

- Resolve `ipfs://` ENS avatars through ipfs.filebase.io: viem's default ipfs.io gateway no longer serves content, so member avatars fell back to the ENS metadata service and could show a stale image after a change, and the Aragon profile dialog showed no avatar. Avatar URLs keyed by name (ENS metadata service, euc.li) skip the image optimizer, whose 7-day cache kept the previous image.

- [#1569](https://github.com/aragon/app/pull/1569) [`a0e0cad`](https://github.com/aragon/app/commit/a0e0cadd7a1d677ecf3d9fbf27955fb82e9ac932) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Resolve member ENS names in the app for the SPP advance stage dialog, the multisig add and remove members action and the token mint action.

- [#1567](https://github.com/aragon/app/pull/1567) [`aca3a35`](https://github.com/aragon/app/commit/aca3a35f6deb442cddbcbeb93646862e2ab88b14) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Fix profile updates, profile renames and delegate statements for ENS names after the ENSv2 launch: records are written to the resolver that stores them (ENSv1 or ENSv2), and names without a writable resolver show an error instead of sending a reverting transaction.

- [#1573](https://github.com/aragon/app/pull/1573) [`77a0257`](https://github.com/aragon/app/commit/77a0257d41a96928aa7d9443c58d91e82ee1b871) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Key the groups of the workspace navigation by a stable ID instead of their label, and point preview deployments back at the dev backend.

- [#1566](https://github.com/aragon/app/pull/1566) [`086ed7b`](https://github.com/aragon/app/commit/086ed7b2b2cffab3319bae48f17bad9696f71c82) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Scan only the GovKit bundle for class names, which removes about 560 unused utilities and cuts the main stylesheet by 45%.

- [`c56915d`](https://github.com/aragon/app/commit/c56915db420284269d4bff0b0f6c14ce4c014359) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Update dependencies (Next.js 16.4.5, Sentry 10.78, viem 2.57.17, wagmi 3.7.11, assistant-ui 0.15.33, ai 7.0.166, botid 1.5.12), rebuild the advisory floors, and drop the stray `$` before the token symbol in the token and lock-to-vote process summaries
- Updated dependencies [[`c56915d`](https://github.com/aragon/app/commit/c56915db420284269d4bff0b0f6c14ce4c014359)]:
    - @aragon/assistant-chat@0.5.5

## 1.44.0

### Minor Changes

- [#1560](https://github.com/aragon/app/pull/1560) [`2ec98cc`](https://github.com/aragon/app/commit/2ec98cc8002f5d0336dd65cde0887486519f6f69) Thanks [@evanaronson](https://github.com/evanaronson)! - Target Token Voting plugin v1.5 (release 1, build 5) for DAO contract upgrades.

- [#1546](https://github.com/aragon/app/pull/1546) [`39511b6`](https://github.com/aragon/app/commit/39511b63ef363f1c06ffb17207c32f1e3bc95d3b) Thanks [@harryburger](https://github.com/harryburger)! - Add simulation budget error checks and types for saved simulation results.

    Show simulation limits in the simulate dialog and proposal page, and let proposals with changed actions be simulated again.

- [#1554](https://github.com/aragon/app/pull/1554) [`ae2764f`](https://github.com/aragon/app/commit/ae2764fcf842dac9063f6b9e85d69b9661c8419b) Thanks [@milosh86](https://github.com/milosh86)! - Expand workspace transactions inline to their details, including decoded Safe transaction actions, and list pending Safe transactions with their confirmation status

### Patch Changes

- [#1561](https://github.com/aragon/app/pull/1561) [`bff390b`](https://github.com/aragon/app/commit/bff390b39648d6bed5b3eb5050959a4e95bc8b21) Thanks [@Fabricevladimir](https://github.com/Fabricevladimir)! - Workspace account pages now show the not-found page for an address that is neither an indexed DAO nor a Safe, an error when the account cannot be verified, and send a Safe opened on proposals or permissions to its overview; member lists stay loading while an account outside the workspace is being resolved

- [#1549](https://github.com/aragon/app/pull/1549) [`df88d1f`](https://github.com/aragon/app/commit/df88d1fa5711addaf2065007303680d6818d56e7) Thanks [@milosh86](https://github.com/milosh86)! - Fix cross-chain forwarded actions crashing the proposal page when they match a view that needs the DAO (e.g. `activateGauge`): only the views flagged as `isDaoIndependent` (transfers, metadata updates and permission changes) are now resolved for them, and every other forwarded action renders with the generic decoded view.

- [#1548](https://github.com/aragon/app/pull/1548) [`553b998`](https://github.com/aragon/app/commit/553b9985bdf0866efe396935cbfb09a82dfc8ac5) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Keep workspaces disabled in preview environments.

- [#1541](https://github.com/aragon/app/pull/1541) [`9cad313`](https://github.com/aragon/app/commit/9cad3134293d16b8d8b4b2d8d56e4d70bb3f9b8f) Thanks [@milosh86](https://github.com/milosh86)! - Register plain functions instead of hooks for the plugin actions slot so the action composer no longer risks a hook-count crash while the DAO loads

- [#1553](https://github.com/aragon/app/pull/1553) [`422a589`](https://github.com/aragon/app/commit/422a589f77c76f8630a6971546850d9b9d622cee) Thanks [@Fabricevladimir](https://github.com/Fabricevladimir)! - Serve Safe accounts on the workspace account dashboard. A Safe's overview shows its threshold, owners and nonce, its pending transactions, and previews of its owners and assets linking to their pages, with its Safe card aside.

- [#1538](https://github.com/aragon/app/pull/1538) [`c54f57c`](https://github.com/aragon/app/commit/c54f57c2d927c70363cbdcc4c775a50fa704da84) Thanks [@Fabricevladimir](https://github.com/Fabricevladimir)! - Serve Safe accounts on the workspace members pages: each Safe account gets its own tab on the members page, the account's members page lists the Safe's owners with its settings in the aside, and its member details URL leads back to that list.

- [#1552](https://github.com/aragon/app/pull/1552) [`febf2a6`](https://github.com/aragon/app/commit/febf2a6367eb84518bc5350ca1964d95899a411e) Thanks [@Fabricevladimir](https://github.com/Fabricevladimir)! - Serve Safe accounts on the workspace settings page. A Safe gets a read-only page: an Account section (name, avatar, chain and description), a Governance section (threshold linked to its members, nonce, guard and modules) and a Contracts aside (address, version and Safe app link, then the guard and each enabled module, named with its version when it is an official Safe module). The workspace navigation and the account selector now offer Settings for a Safe, and keep Proposals for DAO accounts only.
- Updated dependencies [[`a521ea5`](https://github.com/aragon/app/commit/a521ea5689b14be0b9a612d918503f0ed8cc9f47)]:
    - @aragon/assistant-chat@0.5.4

## 1.43.0

### Minor Changes

- [#1474](https://github.com/aragon/app/pull/1474) [`903e5c2`](https://github.com/aragon/app/commit/903e5c2e35d854b4778f2848ef469532fb0f2b70) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Serve the knowledge-base site at `/help` behind the `helpCenter` feature flag (on in local, development and preview): the proxy rewrites `/help/*` to the site deployment named by `NEXT_PUBLIC_DOCS_URL`, `robots.txt` lists the site's sitemap, the documentation links of the admin onboarding, the process dialog and the token import go to the site's pages, and the support chat tells the assistant whether it may link to them (it will with the citations of APP-1229). Flag off, nothing changes: the links keep going to docs.aragon.org.

- [#1397](https://github.com/aragon/app/pull/1397) [`fedae71`](https://github.com/aragon/app/commit/fedae711c8bc5b41e890f2f80e8b8084ec7ec0c3) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Add Safe multisig bodies to SPP proposal stages with live approval and veto status, confirmation lists, result reporting, execution, and settled-result attribution. Add a read-only Safe account view for balances and nonce-ordered queued transactions, with proposal links, independent payload review, and hardware-wallet hash comparison. Keep signing, confirmation, and execution in proposal context.

    List a DAO's Safes as ordinary governance bodies: one Safe appears once on Members with its own tab, owner list and aside, whether it is referenced by a process, carried as a body, or both. Name each Safe by its address so a DAO holding several of them stays readable, and offer no plugin update for a Safe, which is not installed from a repository. Members tabs keep their place in the URL across reload and shared links. Keep a Safe used by several linked DAOs scoped to the DAO being viewed, and keep stage permissions decided by the process's own stage conditions.

    Preserve the selected Safe body when opening an owner, reloading their details, and returning to Members. Show the Safe's version without an OSx plugin release/build label.

- [#1397](https://github.com/aragon/app/pull/1397) [`9e91fdc`](https://github.com/aragon/app/commit/9e91fdcfc4c8e6d1cfab9635473e2223ae3f3861) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Report SPP stage status from effective proposal progression, warn that advancing forfeits a queued Safe report, and narrow what the signing surface trusts: hash under the Safe's onchain version and threshold, decode governance calldata locally, refuse payloads whose operation, value or numeric envelope fields the label cannot cover, and link queued transactions to associated Aragon proposals without treating those links as execution authority. Disclose nonce order, same-nonce rivals, queue staleness, and unavailable hash comparisons.

    Open Safe proposal transactions with the complete pre-action review in the shared transaction dialog. The same primary action accepts that review and starts Sign and submit or Execute; keep transaction details expandable while signing and retain submitted execution identity for read-only recovery without another send. The review starts with a compact action, Safe, network and cost summary; optional verification details are collapsed by default behind “Verify transaction details,” while security warnings remain visible and full hashes/calldata stay expandable before and during signing.

    Wait for wallet reconnection before preparing or continuing a Safe transaction, and keep review retryable when a persisted connector has not yet restored its provider or a network switch is rejected.

    Keep live Safe confirmation progress neutral until execution, show recovered decisions with their signers and execution link, and use the external-body fallback for unsupported Safe versions or missing confirmation history. Consolidate read warnings, prioritize stage advancement, and keep execution recovery and indexing inside the transaction dialog.

    Restore Safe approval and execution in one wallet transaction, with review text that distinguishes its gas cost from gasless signing. Keep gasless approve-only and veto-only available to unsigned owners after quorum and while queued, with a direct execution action and a separate options dropdown.

    Open “View in Safe” in the Safe web app and show queued-nonce warnings before quorum. Refresh Safe state again when a completed transaction dialog is closed, so Done can pick up confirmations that were not yet visible on the first read.

    Use the Safe voting dropdown to select the primary button's mode. Selecting approve-only or veto-only changes the button without starting a transaction; the primary button starts the selected action.

    Name the proposal occupying the Safe's current nonce in the queued-behind warning, linking to it wherever it lives. A Safe can be shared by anything, so a transaction with no Aragon correlation keeps the plain nonce warning.

    Advance verified Safe executions into indexing and refresh the proposal result when indexing completes, instead of leaving the dialog on Execute.

### Patch Changes

- [#1383](https://github.com/aragon/app/pull/1383) [`bbe197d`](https://github.com/aragon/app/commit/bbe197d654545f6eb7f8b143b2ba94717ec13550) Thanks [@milosh86](https://github.com/milosh86)! - Let `notFound()` and `redirect()` pass through the app error boundary, so they render the not-found page or redirect instead of the generic error state.

- [#1539](https://github.com/aragon/app/pull/1539) [`519c213`](https://github.com/aragon/app/commit/519c2132499c2b637fb6decbdc0099b787e052da) Thanks [@milosh86](https://github.com/milosh86)! - Fix proposal details page crashing on reload inside a workspace

- [#1536](https://github.com/aragon/app/pull/1536) [`3826f39`](https://github.com/aragon/app/commit/3826f39db8e07090a8bb776d35285a6d3bb89f2c) Thanks [@milosh86](https://github.com/milosh86)! - Let SPP bodies approve or veto while their stage is advanceable and the voting period is still open, and stop offering a vote to a body whose sub-proposal already reported its result

- [#1529](https://github.com/aragon/app/pull/1529) [`142ec69`](https://github.com/aragon/app/commit/142ec694d065dbc21c075e58cada6757fe82ec16) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Update dependencies (Next.js 16.4.2, React 19.3.1, framer-motion 14, Sentry 10.76, viem 2.57.7, Radix 1.3 line, assistant-ui 0.15.30, ai 7.0.146), rebuild the advisory floors (undici 6.29.1, zod 4.6.6 under the Vercel CLI) and drop the dead seroval and source-map-js ones

- [#1537](https://github.com/aragon/app/pull/1537) [`09fba67`](https://github.com/aragon/app/commit/09fba672ea201f7789d7d7661605370e66a29b77) Thanks [@Fabricevladimir](https://github.com/Fabricevladimir)! - Resolve the body of the member details page from one identifier, whether it comes from the workspace or the `members` search parameter, matched regardless of casing, so that a Safe body's member opens on that Safe, votes included.

- [#1531](https://github.com/aragon/app/pull/1531) [`20e6625`](https://github.com/aragon/app/commit/20e66252b337dfd604bc6f0fba8e6db360d3d444) Thanks [@Fabricevladimir](https://github.com/Fabricevladimir)! - Give a Safe account its own aside card on the workspace transactions and assets pages: its description, the stats of the page, its chain, its address linked to the Safe app and its Octav link, as the DAO card shows for a DAO.
- Updated dependencies [[`142ec69`](https://github.com/aragon/app/commit/142ec694d065dbc21c075e58cada6757fe82ec16)]:
    - @aragon/assistant-chat@0.5.4

## 1.42.0

### Minor Changes

- [#1502](https://github.com/aragon/app/pull/1502) [`15a7aff`](https://github.com/aragon/app/commit/15a7aff7d6497653e16ff839b43bfe8d215f446c) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Keep RPC provider keys out of Sentry and out of the proposal page error state, render raw calldata whenever a decoded proposal action disagrees with it, fail the capital distributor OFAC check closed while the sanctions list is missing, screening recipients against the lists of every network, and pin to IPFS only JSON objects and PNG, GIF or JPEG images within the avatar size limit, tagging every pin with the app source and environment.

### Patch Changes

- [#1525](https://github.com/aragon/app/pull/1525) [`73fa5ea`](https://github.com/aragon/app/commit/73fa5eae03a3b02e54271b08314317be2ff2e09e) Thanks [@harryburger](https://github.com/harryburger)! - Fix zkSync explorer links having a double slash.

- [#1521](https://github.com/aragon/app/pull/1521) [`8cc2fb2`](https://github.com/aragon/app/commit/8cc2fb2a459a81b3a3c77d04f108b81d973f9e6d) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Log the BotID rejection as an informational Sentry event (info level, `noise_class: expected`) so it feeds the "BotID rejections" metric monitor without raising issue alerts.

## 1.41.0

### Minor Changes

- [#1507](https://github.com/aragon/app/pull/1507) [`df34a4e`](https://github.com/aragon/app/commit/df34a4ed6ca8396aa22d1adfeddb4b9c20ed855e) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Reject requests that fail the Vercel BotID check on the IPFS pin actions and on POST requests to the backend and RPC relays.

- [#1508](https://github.com/aragon/app/pull/1508) [`5d45ef1`](https://github.com/aragon/app/commit/5d45ef15c6b4a09b8d783eb85aca51b8f4b98316) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Add support for BNB Smart Chain and the BNB Smart Chain Testnet, Ethereum Hoodi, Base Sepolia and Polygon Amoy testnets.

### Patch Changes

- [#1506](https://github.com/aragon/app/pull/1506) [`08bc3d6`](https://github.com/aragon/app/commit/08bc3d6b7867fe0456f0358970a95111fea3f6ce) Thanks [@evanaronson](https://github.com/evanaronson)! - Clarify that Lock to Vote uses temporarily locked ERC-20 tokens and allows locking after a proposal opens.

- [#1480](https://github.com/aragon/app/pull/1480) [`af8f6d5`](https://github.com/aragon/app/commit/af8f6d52d213dd6a23bb52972c7f3fab3a667325) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Associate the address list label with its first member input and name the list as a group, with each member input named by its position.

- [#1490](https://github.com/aragon/app/pull/1490) [`4d776b9`](https://github.com/aragon/app/commit/4d776b9d74f844647955c5db460132fe9784c5d8) Thanks [@milosh86](https://github.com/milosh86)! - Fix nested actions of create-proposal and execute actions rendering as unknown raw calldata instead of their decoded view

- [#1492](https://github.com/aragon/app/pull/1492) [`07b1292`](https://github.com/aragon/app/commit/07b1292ca190bc41d787e6f14e858bc6ff5ec14c) Thanks [@milosh86](https://github.com/milosh86)! - Render multisig add-members and remove-members actions through an app-owned detail view registered in the action view registry, replacing the gov-ui-kit `ProposalActionChangeMembers` basic view. The view reads the multisig action directly, so the multisig plugin no longer converts it to the kit action type. Members are now shown with the ENS name and avatar sent by the backend.

- [#1492](https://github.com/aragon/app/pull/1492) [`07b1292`](https://github.com/aragon/app/commit/07b1292ca190bc41d787e6f14e858bc6ff5ec14c) Thanks [@milosh86](https://github.com/milosh86)! - Render multisig, token and lock-to-vote settings changes through an app-owned detail view registered in the action view registry, replacing the gov-ui-kit `ProposalActionChangeSettings` basic view. The plugins still convert the settings into term/definition lists, now typed as the app's `IProposalActionChangeSettings`.

- [#1510](https://github.com/aragon/app/pull/1510) [`2d3daf3`](https://github.com/aragon/app/commit/2d3daf34dd889a579be50d6d78af051962c67c8f) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Show DAO avatars whose metadata stores a full IPFS gateway URL instead of a CID.

- [#1511](https://github.com/aragon/app/pull/1511) [`89e9b5c`](https://github.com/aragon/app/commit/89e9b5cfe6db0e5de833cc32f50da94c6e6b2619) Thanks [@evanaronson](https://github.com/evanaronson)! - Serve network logos from local SVGs, split the create-DAO chain picker into Mainnets and Testnets with a "Show all testnets" disclosure, and list BNB Smart Chain after Base.

- [#1492](https://github.com/aragon/app/pull/1492) [`07b1292`](https://github.com/aragon/app/commit/07b1292ca190bc41d787e6f14e858bc6ff5ec14c) Thanks [@milosh86](https://github.com/milosh86)! - Render token mint actions through an app-owned detail view registered in the action view registry, replacing the gov-ui-kit `ProposalActionTokenMint` basic view. The minted amount is now computed from the raw balances before they are formatted, and the receiver is shown by their ENS name when they have one.

- [#1489](https://github.com/aragon/app/pull/1489) [`05451c7`](https://github.com/aragon/app/commit/05451c70ae2b460819ad49c4ba1ba328c5bdd28e) Thanks [@milosh86](https://github.com/milosh86)! - Render DAO and plugin metadata update actions through an app-owned detail view registered in the action view registry, replacing the gov-ui-kit `ProposalActionUpdateMetadata` basic view.

## 1.40.2

### Patch Changes

- [#1463](https://github.com/aragon/app/pull/1463) [`43ae31e`](https://github.com/aragon/app/commit/43ae31ea8515e53d972aa14094d715229b828031) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Answer malformed DAO URLs with a 404 instead of redirecting them to a dashboard, keep proposal, settings and gauge pages from failing on incomplete plugin data, and classify more wallet and browser noise in Sentry.

- [#1443](https://github.com/aragon/app/pull/1443) [`122836b`](https://github.com/aragon/app/commit/122836bc9877436953d6eb2355f1d51400b9fa2a) Thanks [@Fabricevladimir](https://github.com/Fabricevladimir)! - Add the Cross-chain Controller plugin and Chain ID Registry permissions to the keccak dictionary, so they read as names instead of truncated hashes wherever the app resolves a permission id: the permissions list and graph, the permission-management action cards, and the permission picker in the composer. Covers `CANCEL_MESSAGE`, `FORWARD_MESSAGE`, `RETRY_MESSAGE`, `MANAGE_CHAIN_ID_REGISTRY`, `MANAGE_CONTROLLER_CONFIG`, `UNPAUSE`, and `SWEEP`.

- [#1449](https://github.com/aragon/app/pull/1449) [`2c28ae6`](https://github.com/aragon/app/commit/2c28ae66db1ca496314ff47f4c898e8009189a78) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Update dependencies (Next.js 16.3.7 with the GHSA-vcvr-r3jv-pc5j fix, framer-motion 13, Sentry 10.75, viem 2.57.1, assistant-ui 0.15.22, ai 7.0.123), add advisory floors for seroval, source-map-js and postcss-selector-parser, and bump pnpm to 11.28

- [#1454](https://github.com/aragon/app/pull/1454) [`4549243`](https://github.com/aragon/app/commit/4549243e63b6056a24cbc0925041e4668e4d3997) Thanks [@evanaronson](https://github.com/evanaronson)! - Use plugin contract names in name-and-version labels across contract lists, plugin and policy details, transaction and permission details, and the upgrade flow.

    Show plugin repository names and versions in permission graph subtitles and expanded permission details, with OSx badges on plugin graph nodes.

- [#1433](https://github.com/aragon/app/pull/1433) [`bedbbf8`](https://github.com/aragon/app/commit/bedbbf876ce30609ff550c55bea887a4002a2a8b) Thanks [@milosh86](https://github.com/milosh86)! - Render token and native transfer actions through an app-owned detail view registered in the action view registry, replacing the gov-ui-kit `ProposalActionWithdrawToken` basic view.
- Updated dependencies [[`2c28ae6`](https://github.com/aragon/app/commit/2c28ae66db1ca496314ff47f4c898e8009189a78)]:
    - @aragon/assistant-chat@0.5.3

## 1.40.1

### Patch Changes

- [#1416](https://github.com/aragon/app/pull/1416) [`a379bb8`](https://github.com/aragon/app/commit/a379bb8a6825048965d40eaff2a36747a9a3a296) Thanks [@evanaronson](https://github.com/evanaronson)! - Stop a removed or reordered proposal action from passing its validation state on to the action that takes its place in the action builder: re-adding an action after removing one that had shown an error no longer shows that error straight away, and moving actions no longer makes an untouched action validate before it has been edited.

- [#1425](https://github.com/aragon/app/pull/1425) [`b6f8776`](https://github.com/aragon/app/commit/b6f8776759d622881e31bc477946ed9d2c60383d) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Consume `@aragon/aragon-domain` from the workspace instead of npm, and follow the monorepo-wide Biome rules.

- [#1422](https://github.com/aragon/app/pull/1422) [`cdc1b83`](https://github.com/aragon/app/commit/cdc1b832bab02a6968c47d74383356aa21bdc8ec) Thanks [@harryburger](https://github.com/harryburger)! - Show the value field when a payable function is picked from the only-allowed actions list, by forwarding the function's state mutability from the allowed actions to the action composer.

- [#1413](https://github.com/aragon/app/pull/1413) [`d3a23a4`](https://github.com/aragon/app/commit/d3a23a43835b413eace95e6d1165918b2a801fab) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Consume generated GovKit primitive tokens in App and design-sync consumers.

- Thanks [@evanaronson](https://github.com/evanaronson)! - Point the application to the new version 1.3.0 of the SPP plugin which contains several bugfixes.

- Thanks [@tyhonchik](https://github.com/tyhonchik)! - Register the prepare-update data builder for the Staged Proposal Processor plugin, so the contract-upgrade dialog prepares the SPP update instead of failing before the transaction is built. The SPP setup derives the update from the current rule condition it receives as helper and ignores the data payload.
- Updated dependencies [[`b6f8776`](https://github.com/aragon/app/commit/b6f8776759d622881e31bc477946ed9d2c60383d)]:
    - @aragon/assistant-chat@0.5.2

## 1.40.0

### Minor Changes

- [#1128](https://github.com/aragon/app/pull/1128) [`3c9bb79`](https://github.com/aragon/app/commit/3c9bb798f3679fb2eb8052a192847ab2274ed1d5) Thanks [@asciiman](https://github.com/asciiman)! - Add the aragon-domain (Envio) source for mainnet ERC-20 token-voting member lists behind the `domainMemberList` feature flag (off by default): a chain-scoped BFF route, per-plugin source routing that falls back to the legacy backend, the library DTO as the member list contract, and SSR hydration of the members page

- [#1382](https://github.com/aragon/app/pull/1382) [`0c3c946`](https://github.com/aragon/app/commit/0c3c946c0f3206ac1c224fed43e8a100540f7bf4) Thanks [@harryburger](https://github.com/harryburger)! - Add a Basic view for the DAO permission actions: `grant`, `revoke`, `grantWithCondition`, `applySingleTargetPermissions` and `applyMultiTargetPermissions`. The proposal view shows who gets which permission on which contract. The permission name comes from the same keccak dictionary as the permissions page and the hash stays as the copyable value, an unknown hash is marked instead of hidden. The bulk actions render one card per change in calldata order, a revoke followed by a re-grant stays two changes. In the composer the same actions get a permission picker that also takes a pasted ID or a typed name (hashed for you), address inputs with ENS, and a high risk warning. The decoded view is left exactly as the kit renders it, so a reviewer can always check the raw parameters.

### Patch Changes

- [#1394](https://github.com/aragon/app/pull/1394) [`c6e3d70`](https://github.com/aragon/app/commit/c6e3d7045295b954e619659e285ef43723c85eff) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Show a spinner in the support chat while the assistant looks through the documentation. The documentation tools run silently — no text streams around them — so without it the reply was a blank bubble until the answer arrived.

- [#1399](https://github.com/aragon/app/pull/1399) [`8140cd2`](https://github.com/aragon/app/commit/8140cd2a9b128ea5ff1e22e833feb05828bba1af) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Lay out the application against the width of its own column instead of the browser window, so the interface stays usable while the AI assistant is docked beside it. The breakpoint variants (`sm:` … `2xl:` and `max-*`) are now container queries on the application column, which covers every page and the gov-ui-kit components alike: with the assistant open at a 1280px window the app renders its stacked layout instead of a desktop layout that no longer fits, where the main column used to be squeezed to 268px (and to 4px at 1024px). Collapsing the assistant leaves the layout unchanged — the column is then exactly window-wide. The assistant panel itself keeps measuring the window, and the DAO navigation dialog now lists every destination, since it cannot see which links the bar dropped for width.

- [#1394](https://github.com/aragon/app/pull/1394) [`c6e3d70`](https://github.com/aragon/app/commit/c6e3d7045295b954e619659e285ef43723c85eff) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Fix three support chat glitches from the feedback round. Links in a reply were plain text: the markdown renderer now enables GitHub-flavored markdown, so a bare URL is a clickable link like a labelled one (both open in a new tab), the rare table renders as one instead of a run of pipes, and images are not rendered at all (a reply never needs one, and an image would make the browser fetch a URL of the model's choosing). A documentation lookup showed two spinners at once (assistant-ui keeps the empty-message spinner up next to a trailing tool part, and each running tool part drew its own) and none while the model read the results: the reply now shows a single spinner from the send until the answer starts streaming, through every lookup in between. And a message longer than the service accepts used to leave as usual and come back as a generic failure: the composer now stops at the limit (8,000 characters, a longer paste is clipped) and shows the count once a message gets close to it.

- [#1423](https://github.com/aragon/app/pull/1423) [`83a52ac`](https://github.com/aragon/app/commit/83a52ac77d1aff6fcd47d303d974f70bad04b1eb) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Tell the user the support chat is AI before the first message, with the privacy policy and terms linked, and add the `supportChatDocs` feature flag that lets the chat answer product questions from the documentation.

- [#1436](https://github.com/aragon/app/pull/1436) [`033d917`](https://github.com/aragon/app/commit/033d917cada1d8b12a01e634792a0ceac32a6c70) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Hide plugins whose interface type this build ships no plugin for. The backend now registers a Safe holding EXECUTE as a `safe` process (APP-1165); the app accepted it as a governance target, so opening the process picker with a connected wallet called a create-proposal builder that was never registered and crashed the whole app into the global error page, and the Safe body of an SPP stage resolved to that row instead of staying an external body. A dialog that throws now shows the error inside the dialog with a close button instead of unmounting the app, and the global error page shows text instead of translation keys.

- [#1424](https://github.com/aragon/app/pull/1424) [`0131b15`](https://github.com/aragon/app/commit/0131b1549a9db1ebc01e051bbb0b488b4ae60c38) Thanks [@evanaronson](https://github.com/evanaronson)! - Show DAO destination links in the navigation dialog only while the inline navigation is collapsed, including when the AI assistant reduces the application column width.

- [#1415](https://github.com/aragon/app/pull/1415) [`c020ff9`](https://github.com/aragon/app/commit/c020ff97c172f59165d947842c74f6f99b962d8f) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Update dependencies (Next.js 16.3.5, React 19.3, Sentry 10.74, viem 2.56, wagmi 3.7.7, WalletConnect 2.25, assistant-ui 0.15, isomorphic-dompurify 4), bump pnpm to 11.27, and lift gov-ui-kit's sanitize-html to 2.17.7, closing two XSS advisories in proposal body rendering
- Updated dependencies [[`c6e3d70`](https://github.com/aragon/app/commit/c6e3d7045295b954e619659e285ef43723c85eff), [`c6e3d70`](https://github.com/aragon/app/commit/c6e3d7045295b954e619659e285ef43723c85eff), [`83a52ac`](https://github.com/aragon/app/commit/83a52ac77d1aff6fcd47d303d974f70bad04b1eb), [`83b8cb8`](https://github.com/aragon/app/commit/83b8cb865f4813f47eaecd504ce2db8ca57e079a), [`83b8cb8`](https://github.com/aragon/app/commit/83b8cb865f4813f47eaecd504ce2db8ca57e079a), [`c020ff9`](https://github.com/aragon/app/commit/c020ff97c172f59165d947842c74f6f99b962d8f)]:
    - @aragon/assistant-chat@0.5.1

## 1.39.1

### Patch Changes

- [#1390](https://github.com/aragon/app/pull/1390) [`9716499`](https://github.com/aragon/app/commit/9716499328b3ea202368cae1024b5bd1dcbbc58d) Thanks [@milosh86](https://github.com/milosh86)! - Show multisig member removals as remove actions instead of add actions in the proposal UI

- [#1391](https://github.com/aragon/app/pull/1391) [`b685284`](https://github.com/aragon/app/commit/b6852844c9856abd7ae5a6b7c53b70df21b961b2) Thanks [@milosh86](https://github.com/milosh86)! - Keep proposal action validation errors attached to their own action when actions are reordered

- [#1377](https://github.com/aragon/app/pull/1377) [`c0d9963`](https://github.com/aragon/app/commit/c0d9963d8a9d4e2a09aea0f10874b7137084ec24) Thanks [@evanaronson](https://github.com/evanaronson)! - Remove incidental clipboard controls from token amount fields, voting summaries, gauge action rows and contract-upgrade reviews. Keep copying on dedicated address rows and remove duplicate copy controls from external-body name details.

- [#1366](https://github.com/aragon/app/pull/1366) [`4b325ce`](https://github.com/aragon/app/commit/4b325ce495bf8bfd58f194300e09b68d4fe28791) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Follow up on the Sentry audit: serve the 404 page for every DAO route whose network or address segment is malformed (validated once in `resolveDaoId`, so bot-probed URLs no longer fail the member details, process details and other pages as server errors), stop the members page from crashing on governance tokens whose backend metadata is null, keep amount fields from throwing on empty or scientific-notation input, render a not-found state instead of crashing when the gauge voter or proposals page has no plugin to show, and classify malformed RSC router-state headers and `insertBefore` DOM mutations by browser extensions as environment noise.

- [#1379](https://github.com/aragon/app/pull/1379) [`73cfe6f`](https://github.com/aragon/app/commit/73cfe6f1af97994ff0b910c4e6cc4092e138874e) Thanks [@evanaronson](https://github.com/evanaronson)! - Show metadata warnings on staged proposal cards and avoid repeating proposal identifiers when titles are empty.

## 1.39.0

### Minor Changes

- [#1365](https://github.com/aragon/app/pull/1365) [`ad72589`](https://github.com/aragon/app/commit/ad72589616c94e45a91cc3f97c7c9a3cc736c38c) Thanks [@evanaronson](https://github.com/evanaronson)! - Add support for Robinhood Chain.

### Patch Changes

- [#1350](https://github.com/aragon/app/pull/1350) [`242489f`](https://github.com/aragon/app/commit/242489f2143c8d530f18d57dde73345509e07e23) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Iterate the support assistant on the second round of design feedback: the header and composer controls (new chat, collapse, back, add attachment) become gov-ui-kit buttons and drop their tooltips, the "Email support" escape hatch follows the app's plain link style — no underline, an external-link icon, opening in a new tab — and typing in a fresh chat no longer bounces the layout: the suggestion chips retire through visibility instead of unmounting. The ticket card gains a bottom margin so text following it in the same message no longer sits against its edge, and nothing links to Linear anymore — the success card and the past-requests view quote the ticket reference instead of linking out to a workspace the user has no access to.

- [#1358](https://github.com/aragon/app/pull/1358) [`c1cdcf9`](https://github.com/aragon/app/commit/c1cdcf91c64c156311576acf7c67f13eecc8a9d1) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Update dependencies (gov-ui-kit 2.11.2, next 16.3.2, Sentry 10.71, react-query 5.102, deepmerge-ts 8 closing its stack-exhaustion advisory), bump pnpm to 11.24, and hold the @assistant-ui/tap transitive at 0.9.12 — 0.9.13+ loops forever under the exact-pinned @assistant-ui/react 0.14.27.

- [#1349](https://github.com/aragon/app/pull/1349) [`11b6722`](https://github.com/aragon/app/commit/11b6722a912185427e3fef9ed8d87b70b038012d) Thanks [@milosh86](https://github.com/milosh86)! - Filter out plugins flagged by the backend as unsupported.

- [#1357](https://github.com/aragon/app/pull/1357) [`7c717cf`](https://github.com/aragon/app/commit/7c717cf3e0d6aa16dac20027afbaf52cdeafb498) Thanks [@harryburger](https://github.com/harryburger)! - Show the missing proposal metadata warning only when both title and description are missing. Before, the warning was shown whenever the title was not set, even when the description resolved fine and was rendered right below it.

- [#1364](https://github.com/aragon/app/pull/1364) [`e89d38d`](https://github.com/aragon/app/commit/e89d38d8a1de15892a52bd8669495d2a1ab466bd) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Fix the explore smoke tests' DAO card locator: gov-ui-kit 2.11.1 renders a DataListItem link as an empty overlay named via aria-labelledby, so the card content is no longer inside the link and the tests matched nothing.

- [#1361](https://github.com/aragon/app/pull/1361) [`c70fb6a`](https://github.com/aragon/app/commit/c70fb6a3eadddfbe0793d87cae4b26da7200d24f) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Make Lock to vote available to everyone and clarify its token-locking requirement.

- [#1345](https://github.com/aragon/app/pull/1345) [`aefdffc`](https://github.com/aragon/app/commit/aefdffca9eb61d6d63e21e134eab344645673fe2) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Adopt `AddressOutput` for visible address values.

- [#1351](https://github.com/aragon/app/pull/1351) [`660bb6a`](https://github.com/aragon/app/commit/660bb6a63cbab569f9a6268be8f20be83d5382ba) Thanks [@evanaronson](https://github.com/evanaronson)! - Move Permissions below Transactions and above Settings in the DAO navigation

- [#1360](https://github.com/aragon/app/pull/1360) [`16a47ca`](https://github.com/aragon/app/commit/16a47ca63673d4d17b283f234993a19ba1b0bfa7) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Fix the Sentry-audit crash and noise findings: enrich SPP sub-proposals routed to lock-to-vote by their stage body so the proposals page no longer crashes on inconsistent backend data, render a not-found state on the create proposal/process routes for unknown plugin addresses, serve the 404 page (instead of a reported server error) for bot-probed DAO and proposal URLs, format dates after mount to stop SSR hydration mismatches on the members/proposals/proposal-details/dashboard pages, compare plugin daoAddress case-insensitively in useDaoPlugins, and classify environment noise (in-app browsers, wallet-extension conflicts, private-mode storage, deploy skew) as expected in the monitoring taxonomy.

- Updated dependencies [[`242489f`](https://github.com/aragon/app/commit/242489f2143c8d530f18d57dde73345509e07e23), [`c1cdcf9`](https://github.com/aragon/app/commit/c1cdcf91c64c156311576acf7c67f13eecc8a9d1), [`242489f`](https://github.com/aragon/app/commit/242489f2143c8d530f18d57dde73345509e07e23)]:
    - @aragon/assistant-chat@0.5.0

## 1.38.0

### Minor Changes

- [#1343](https://github.com/aragon/app/pull/1343) [`87d7109`](https://github.com/aragon/app/commit/87d7109cacfa4fc57ead7a321acc50490669693e) Thanks [@milosh86](https://github.com/milosh86)! - Add a Telegram notifications card to the DAO dashboard and proposals asides

- [#1292](https://github.com/aragon/app/pull/1292) [`3936d70`](https://github.com/aragon/app/commit/3936d709043fea73f3181b1467d5d40456dad58f) Thanks [@milosh86](https://github.com/milosh86)! - Implement details view for decoded cross-chain execute actions

- [#1340](https://github.com/aragon/app/pull/1340) [`183306d`](https://github.com/aragon/app/commit/183306d4a66f7d315fc8d46f31ec735d43dfac12) Thanks [@harryburger](https://github.com/harryburger)! - Show non-standard metadata strings for proposals: warning on the proposal list item and alert card with the raw onchain string on the proposal details page

- [#1292](https://github.com/aragon/app/pull/1292) [`3936d70`](https://github.com/aragon/app/commit/3936d709043fea73f3181b1467d5d40456dad58f) Thanks [@milosh86](https://github.com/milosh86)! - Implement CrossChainControllerForwardMessageAction basic action

### Patch Changes

- [#1335](https://github.com/aragon/app/pull/1335) [`4369f1b`](https://github.com/aragon/app/commit/4369f1b46433d4f54af6c07054f02285b4c1a355) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Upgrade `@aragon/gov-ui-kit` to 2.10.0. Number inputs now clamp an out-of-range value to `max` instead of dropping the digit that breached it, `prefix` and `suffix` render literally rather than mangling token characters, and the stray borders on `AlertCard` and `Accordion` are gone. Also fixes the create-DAO, create-process and create-policy detail dialogs, which crashed with "`DialogTitle` must be used within `Dialog`" whenever the app and the kit resolved separate radix instances.

- [#1292](https://github.com/aragon/app/pull/1292) [`3936d70`](https://github.com/aragon/app/commit/3936d709043fea73f3181b1467d5d40456dad58f) Thanks [@milosh86](https://github.com/milosh86)! - Handle allowed actions without decoded data by falling back to unverified contract and unknown function labels

- [#1325](https://github.com/aragon/app/pull/1325) [`97a7874`](https://github.com/aragon/app/commit/97a78741d723549324a9c1a1670048ec70f417a4) Thanks [@evanaronson](https://github.com/evanaronson)! - Keep XMAQUINA DAO header content below the navigation bar

- [#1338](https://github.com/aragon/app/pull/1338) [`9cfec44`](https://github.com/aragon/app/commit/9cfec44a2cada763b9b260d7e1a1e63dcd95ebaf) Thanks [@evanaronson](https://github.com/evanaronson)! - Restore the standard card padding around duration controls in Token Voting and Lock-to-Vote governance setup

- [#1327](https://github.com/aragon/app/pull/1327) [`28ddbc6`](https://github.com/aragon/app/commit/28ddbc6e427d84c47f7c73168a5b8634d8f63783) Thanks [@milosh86](https://github.com/milosh86)! - Polish forwarded-action composition and gas-estimation UX for cross-chain proposals

- [#1324](https://github.com/aragon/app/pull/1324) [`c92a3c9`](https://github.com/aragon/app/commit/c92a3c912d24c50f57cf97b2f75acf156c2da7c0) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Update dependencies (React 19.2.8, Sentry 10.70, viem 2.55.13, wagmi 3.7.6, Reown AppKit 1.8.23, Next.js 16.3) and fix the transfer-asset proposal action crashing when the amount field is cleared — viem now rejects empty strings in parseUnits

- [#1342](https://github.com/aragon/app/pull/1342) [`ea94f1a`](https://github.com/aragon/app/commit/ea94f1a0f5d681e0dc83076c0a8925f48868c288) Thanks [@milosh86](https://github.com/milosh86)! - Keep unverified allowed-action fallback labels in the composer dropdown so action items show their own unverified warning

- [#1341](https://github.com/aragon/app/pull/1341) [`069777f`](https://github.com/aragon/app/commit/069777fb78ac617cf3930f2ceaf510215f23a146) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Move DAO Permissions to its own top-level route and expose it from the DAO navigation menu, the dashboard contract card and the settings account card. Removes the `permissionsPage` feature flag, so the page and its entry points are now enabled in every environment. Upgrades `@aragon/gov-ui-kit` to 2.11.0 for the Permissions navigation icon.

- [#1327](https://github.com/aragon/app/pull/1327) [`28ddbc6`](https://github.com/aragon/app/commit/28ddbc6e427d84c47f7c73168a5b8634d8f63783) Thanks [@milosh86](https://github.com/milosh86)! - Keep contracts imported in the action composer available after the nested actions dialog is closed

- [#1321](https://github.com/aragon/app/pull/1321) [`0ed50ed`](https://github.com/aragon/app/commit/0ed50ed4dc81b4addf9ef3f23624ee1eb6febec4) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Render normalized SPP rule conditions in permission details and preserve backend-enriched DAO actors as DAO nodes in the permissions graph.

- Updated dependencies [[`c92a3c9`](https://github.com/aragon/app/commit/c92a3c912d24c50f57cf97b2f75acf156c2da7c0)]:
    - @aragon/assistant-chat@0.4.1

## 1.37.1

### Patch Changes

- [#1303](https://github.com/aragon/app/pull/1303) [`acb5001`](https://github.com/aragon/app/commit/acb5001b3153ca47e34e4c718ffd070bf7b25e20) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Iterate the support assistant on design feedback: the panel header carries the Aragon mark and names the request being drafted or created, the ticket card leads with the ticket title instead of a "Review your request" label, spent drafts collapse into a quiet line, past requests move from the greeting into their own view reached from under the composer, and the mail escape hatch becomes a footnote there. The transcript opens with a time divider, and the navigation trigger withdraws while the panel is open — the panel collapses through its own chevron.

- [#1312](https://github.com/aragon/app/pull/1312) [`a718058`](https://github.com/aragon/app/commit/a71805829ce8c79367c51d2b08673b18824aa922) Thanks [@harryburger](https://github.com/harryburger)! - Handle plugins with an unresolved interface type consistently: they are now dropped from the plugin list everywhere instead of only from process lookups, so they no longer surface as unselectable entries. The permissions view and contract versions keep showing them, since those describe what is installed on-chain. Contract updates also no longer offer plugins whose interface type cannot be matched to a known repository, which previously crashed the update dialog

- [#1322](https://github.com/aragon/app/pull/1322) [`4399ebc`](https://github.com/aragon/app/commit/4399ebcea692d9ce3c3fbded3539deb88eb204c3) Thanks [@evanaronson](https://github.com/evanaronson)! - Polish Alchemix objection voting and refresh its recorded state after vote indexing.

- Updated dependencies [[`acb5001`](https://github.com/aragon/app/commit/acb5001b3153ca47e34e4c718ffd070bf7b25e20), [`acb5001`](https://github.com/aragon/app/commit/acb5001b3153ca47e34e4c718ffd070bf7b25e20)]:
    - @aragon/assistant-chat@0.4.0

## 1.37.0

### Minor Changes

- [#1296](https://github.com/aragon/app/pull/1296) [`e8cfb4b`](https://github.com/aragon/app/commit/e8cfb4bfd98007b370cb295af7737438ddf88965) Thanks [@harryburger](https://github.com/harryburger)! - Show objection voting controls for Alchemix Token Voting: during the objection stage the voting terminal offers the "Object" option only, and the objection status is read on-chain to keep the terminal in sync

- [#1287](https://github.com/aragon/app/pull/1287) [`25b05b5`](https://github.com/aragon/app/commit/25b05b55f5c837902e742ad53828741c7e322acf) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Add the DAO settings permissions page with list and graph views of the DAO's on-chain permissions, filterable by the hide-DAO-grants and hide-governing-body toggles.

- [#1269](https://github.com/aragon/app/pull/1269) [`e0f442f`](https://github.com/aragon/app/commit/e0f442f83751bc823aa6b073810a037866ae82f2) Thanks [@milosh86](https://github.com/milosh86)! - Add a nested actions dialog for composing the action list of actions taking an `Action[]` parameter

- [#1273](https://github.com/aragon/app/pull/1273) [`5d90cc3`](https://github.com/aragon/app/commit/5d90cc3c649e18d51d0db50bc36c262ad405cea1) Thanks [@milosh86](https://github.com/milosh86)! - Enable ActionComposer to work outside of a DAO context by accepting a network prop

- [#1289](https://github.com/aragon/app/pull/1289) [`d67d000`](https://github.com/aragon/app/commit/d67d000d81f467fdfecba87f0b2e6e13e8781b36) Thanks [@evanaronson](https://github.com/evanaronson)! - Remove support for the Peaq network.

### Patch Changes

- [#1301](https://github.com/aragon/app/pull/1301) [`8d75f1c`](https://github.com/aragon/app/commit/8d75f1cade97ec45ad00565a2f20e4c800f3d19b) Thanks [@harryburger](https://github.com/harryburger)! - Fix uploaded transfer actions losing their amount and calldata when the token details are already cached

- [#1304](https://github.com/aragon/app/pull/1304) [`b9e2715`](https://github.com/aragon/app/commit/b9e271572ff65b61c0e9ca237e02e3df2502152a) Thanks [@harryburger](https://github.com/harryburger)! - Show the token logo for uploaded transfer actions and assets added by address

## 1.36.0

### Minor Changes

- [#1266](https://github.com/aragon/app/pull/1266) [`8091efb`](https://github.com/aragon/app/commit/8091efb8bf88dfeb9001589f23ed7c7789963edd) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Support delegate vote overrides for Alchemix Token Voting: eligible delegators can override their delegate's vote (or vote and override atomically) from the voting terminal, and overridden votes are reflected in the votes list

- [#1256](https://github.com/aragon/app/pull/1256) [`4119b3c`](https://github.com/aragon/app/commit/4119b3cb25d5260ad6899d5f9d2e993a99262c55) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Support mixed approving and vetoing bodies within a single SPP stage

- [#1258](https://github.com/aragon/app/pull/1258) [`93154db`](https://github.com/aragon/app/commit/93154db76fd714caef1a2cb01a6c350fa0935bcf) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Instrument privacy-safe Plausible custom events across the wizard, transaction and proposal-action flows, sent through the shared analytics pipeline

- [#1259](https://github.com/aragon/app/pull/1259) [`c4f3a60`](https://github.com/aragon/app/commit/c4f3a609eeb53b7b1b6107b15d5182f4ffd2c1c7) Thanks [@harryburger](https://github.com/harryburger)! - Restrict voting to an "Object" option on objection-stage proposals

### Patch Changes

- [#1253](https://github.com/aragon/app/pull/1253) [`ae5dd8f`](https://github.com/aragon/app/commit/ae5dd8ffa3a0bc8df73f561e6fef3770d9f6da10) Thanks [@milosh86](https://github.com/milosh86)! - Filter OSx-related actions from the action builder when the DAO lacks the required permission

- [#1262](https://github.com/aragon/app/pull/1262) [`3e2b8c5`](https://github.com/aragon/app/commit/3e2b8c54213fafbf50ce493e871a6d5d0b821a19) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Surface a warning with an explicitly confirmed retry when a transaction stays unconfirmed past 90 seconds, expire stale persisted pending-transaction records, pin receipt polling to the transaction chain, and show an actionable error for underpriced replacement transactions

- [#1267](https://github.com/aragon/app/pull/1267) [`fef1057`](https://github.com/aragon/app/commit/fef10573f2d153eb76bd5f0fee3a6927a5f5eeb5) Thanks [@milosh86](https://github.com/milosh86)! - Add link to block explorer for external Safe address in proposal creation eligibility

- [#1268](https://github.com/aragon/app/pull/1268) [`302cdda`](https://github.com/aragon/app/commit/302cdda59317a1e5647b4ee26a3b8e1de16f75a1) Thanks [@evanaronson](https://github.com/evanaronson)! - Revise mixed-body UI: remove approve/veto decision tags, move the governance-type field to its own setup-body wizard step, display stage thresholds in the stage settings list and update governance copy

- [#1243](https://github.com/aragon/app/pull/1243) [`cc1a6a2`](https://github.com/aragon/app/commit/cc1a6a2ccf1df0c4d4ffc7304a6648d2fd150d02) Thanks [@evanaronson](https://github.com/evanaronson)! - Add design-sync setup for the "Aragon App Design System" Claude Design project to enable future re-syncs.

- Updated dependencies [[`3e7c9fd`](https://github.com/aragon/app/commit/3e7c9fd62afdfd79616e98e319b1baf2b303a037)]:
    - @aragon/assistant-chat@0.3.0

## 1.35.0

### Minor Changes

- [#1244](https://github.com/aragon/app/pull/1244) [`3aeab8d`](https://github.com/aragon/app/commit/3aeab8d18bb7c121284ba901ebc15460f382ddd6) Thanks [@milosh86](https://github.com/milosh86)! - Show proposal creation eligibility for external Safe bodies in advanced processes

- [#1242](https://github.com/aragon/app/pull/1242) [`4977e3e`](https://github.com/aragon/app/commit/4977e3e565c58842853835796a0a040e28cb5b75) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Support chat opens as a side panel the layout resizes around (toggled from the navigation bar) instead of a blur overlay

- [#1260](https://github.com/aragon/app/pull/1260) [`ff824a0`](https://github.com/aragon/app/commit/ff824a0f24360da7fd0e4090c537779b5adf8ba6) Thanks [@jjavieralv](https://github.com/jjavieralv)! - Track "Create a DAO" and "Publish DAO" button clicks via Plausible Analytics, proxied through `/api/analytics` so ad blockers don't drop the events; enabled per environment via `NEXT_PUBLIC_PLAUSIBLE_DOMAIN`.

- [#1254](https://github.com/aragon/app/pull/1254) [`207f3e3`](https://github.com/aragon/app/commit/207f3e373df062ef8f85101f275af2f0dd6eb671) Thanks [@milosh86](https://github.com/milosh86)! - Show proposal creation eligibility for SPP external proposer Safes

### Patch Changes

- [#1246](https://github.com/aragon/app/pull/1246) [`eeebd43`](https://github.com/aragon/app/commit/eeebd43d7435308c9f522afef383ed40c4933285) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Show Safe branding for external Safe bodies on governance process details pages and preserve external body addresses instead of showing Unknown.

- Updated dependencies [[`4977e3e`](https://github.com/aragon/app/commit/4977e3e565c58842853835796a0a040e28cb5b75), [`903fbfe`](https://github.com/aragon/app/commit/903fbfe7cf3b5c3112621c028830b8aace8c4cde)]:
    - @aragon/assistant-chat@0.2.0

## 1.34.0

### Minor Changes

- [#1225](https://github.com/aragon/app/pull/1225) [`5f055af`](https://github.com/aragon/app/commit/5f055afe89ee28e1851c98d3feb76195b3594403) Thanks [@milosh86](https://github.com/milosh86)! - Allow selecting an existing condition without requiring a body to be selected for proposal creation

- [#1214](https://github.com/aragon/app/pull/1214) [`2e9a395`](https://github.com/aragon/app/commit/2e9a3959fbecb6825c137fb6d2dd42d886c20ef4) Thanks [@milosh86](https://github.com/milosh86)! - Disable process list items and show eligibility help text when the connected user cannot create proposals

- [#1217](https://github.com/aragon/app/pull/1217) [`811f000`](https://github.com/aragon/app/commit/811f000c1f891212cbc5960bcaec7d3fc85650ef) Thanks [@milosh86](https://github.com/milosh86)! - Sort processes the user cannot create proposals in to the bottom of the selection dialog

- [#1235](https://github.com/aragon/app/pull/1235) [`51ac4c9`](https://github.com/aragon/app/commit/51ac4c91e73ffa5d4f3af268e25ad2e915e763a8) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Wire the support chat into the app behind the `supportChat` feature flag: the footer help entry opens the lazy-loaded assistant chat drawer instead of linking to the external portal, with app context and Sentry monitoring injected into the widget.

### Patch Changes

- [#1245](https://github.com/aragon/app/pull/1245) [`97dc270`](https://github.com/aragon/app/commit/97dc270b54a8c10e2c9f51235cd3678e447d207d) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Remove temporary Citrea core proposal-creation UI hotfix (APP-946) now that the on-chain permissions are fixed

- [#1213](https://github.com/aragon/app/pull/1213) [`ceaa105`](https://github.com/aragon/app/commit/ceaa1054486cc1c18977d46cac5df4505f0ee630) Thanks [@milosh86](https://github.com/milosh86)! - Distinguish simulation failure from request failure in useSimulateProposalCreation

- [#1219](https://github.com/aragon/app/pull/1219) [`6477c04`](https://github.com/aragon/app/commit/6477c04531965c91b04107c847cc92a7f5626d48) Thanks [@milosh86](https://github.com/milosh86)! - Implement scrolling into the proposal creation eligibility section and remove the "No description" fallback text

- [#1215](https://github.com/aragon/app/pull/1215) [`1e823be`](https://github.com/aragon/app/commit/1e823be1b0ef4286d9e0c74a6e21370476f106c0) Thanks [@harryburger](https://github.com/harryburger)! - Fix the application crashing when the wallet disconnects while a transaction dialog is open. Wallet-requiring dialogs read a connected address during render, so a disconnect made them throw with no error boundary above the dialog layer, unmounting the whole application. Dialog definitions now carry a `requiresWallet` flag and `DialogRoot` unmounts and closes flagged dialogs on disconnect before they can re-render without an address. Connector switches do not close dialogs: while the wallet is connecting or reconnecting the dialog is only hidden, and it reappears once the address returns. It does remount, so state held inside the dialog (form inputs, transaction step) is reset.

- [#1218](https://github.com/aragon/app/pull/1218) [`f21414e`](https://github.com/aragon/app/commit/f21414e5d4b74b87d7a177d3ae17297f1486a018) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Fix proposal creation eligibility showing "Unrestricted" for eligible wallets on restricted SPP processes.

## 1.33.3

### Patch Changes

- [#1221](https://github.com/aragon/app/pull/1221) [`5c5fc34`](https://github.com/aragon/app/commit/5c5fc34ba75b757abd5d50de138145116e24bb35) Thanks [@milosh86](https://github.com/milosh86)! - Fix token and lock-to-vote proposal voting summaries incorrectly implementing support reached calculation.

- [#1226](https://github.com/aragon/app/pull/1226) [`dabd6e9`](https://github.com/aragon/app/commit/dabd6e914cc5ff771d4067d75c7badf7068aa261) Thanks [@evanaronson](https://github.com/evanaronson)! - Reorder the chains shown during DAO creation.

## 1.33.2

### Patch Changes

- [#1212](https://github.com/aragon/app/pull/1212) [`d3ba5f7`](https://github.com/aragon/app/commit/d3ba5f7736c2c9a7a0515488c7d5a6c52c7e77f2) Thanks [@harryburger](https://github.com/harryburger)! - Fix an executed SPP proposal showing its final stage as "expired" / "Proposal not executed in time". The per-stage status was derived from the clock alone (`now > maxAdvanceDate`) without checking whether the proposal had already been executed, so a proposal executed on time would flip to expired once viewed after its max-advance date. Executed proposals are now treated as accepted regardless of the max-advance date.

- [#1206](https://github.com/aragon/app/pull/1206) [`ca7b26e`](https://github.com/aragon/app/commit/ca7b26eb1c20288e972dd997342806326c46ac9a) Thanks [@evanaronson](https://github.com/evanaronson)! - Refresh proposal cards in transaction dialogs after transaction indexing so proposal transaction flows show live proposal data.

- [#1211](https://github.com/aragon/app/pull/1211) [`e827f05`](https://github.com/aragon/app/commit/e827f05f30e5889eedce1d468849a91031947cbe) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Restructure the repository into a pnpm monorepo: the app now lives in `apps/app`, shared tooling (turbo, biome, husky, changesets) stays at the workspace root. No runtime changes.

## 1.33.1

### Patch Changes

- [#1207](https://github.com/aragon/app/pull/1207) [`4479568`](https://github.com/aragon/app/commit/44795688229568a3b8ea27ca5f0e4132ea336159) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Integrate Vercel Speed Insights and Web Analytics to collect Web Vitals and page-view metrics on deployments.

- [#1208](https://github.com/aragon/app/pull/1208) [`4706e6a`](https://github.com/aragon/app/commit/4706e6a39df2858fc01483bb4c10bc961457a75b) Thanks [@evanaronson](https://github.com/evanaronson)! - Allow resource links to be saved and rendered without custom link text.

## 1.33.0

### Minor Changes

- [#1199](https://github.com/aragon/app/pull/1199) [`4731a48`](https://github.com/aragon/app/commit/4731a481ef1b13841c87fb230ee9429fcd70d92c) Thanks [@evanaronson](https://github.com/evanaronson)! - Enable Tenderly for Monad network.

- [#1189](https://github.com/aragon/app/pull/1189) [`7dd0e6c`](https://github.com/aragon/app/commit/7dd0e6cbeebb9cae103c2b56afd00a37970373e6) Thanks [@harryburger](https://github.com/harryburger)! - Reduce the chance of duplicate pending wallet transactions: the in-flight send is now owned outside the transaction dialog, so closing and reopening (or reloading) resumes the existing request instead of re-sending it.

- [#1175](https://github.com/aragon/app/pull/1175) [`802a4ce`](https://github.com/aragon/app/commit/802a4cebb3642353fd00d1b4db9584c54b57c18b) Thanks [@milosh86](https://github.com/milosh86)! - Implement Aragon profile renaming

- [#1200](https://github.com/aragon/app/pull/1200) [`8ebf2de`](https://github.com/aragon/app/commit/8ebf2de86bbebfa438dda775c09726b637d177d0) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Validate Aragon profile contact and social fields (email, website, GitHub, X, Telegram, Discord) before they are saved to ENS, surfacing inline errors and blocking malformed values. The member profile now also displays Email, Telegram and Discord alongside Website, X and GitHub, and the Links card is hidden when a member has no links instead of rendering empty.

- [#1201](https://github.com/aragon/app/pull/1201) [`cf77b16`](https://github.com/aragon/app/commit/cf77b16ea9cf28a17c9102ea3d0387db49ac455f) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Rename the transaction dialog's "Cancel" button to "Close" to reflect that the transaction keeps being tracked in the background. Warn before publishing a proposal when another proposal creation for the same DAO and plugin is still in flight, so editing the form after closing the dialog no longer risks creating two proposals.

### Patch Changes

- [#1198](https://github.com/aragon/app/pull/1198) [`65ca4d5`](https://github.com/aragon/app/commit/65ca4d56ac99963e008f74a15a105fe5fba812cb) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Add a permissions overview subpage to DAO settings (list view): linked-account tabs, permission rows (who/where/permission/condition) with expandable details and a per-condition slot system, plus a "Permissions" entry link on the settings page

- [#1203](https://github.com/aragon/app/pull/1203) [`b17a84e`](https://github.com/aragon/app/commit/b17a84e8e2fd3e31b6dd0fe7860932defa3e2090) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Fix stale "duplicate proposal" warnings on the create-proposal page: pending wallet requests that were interrupted (page reloaded mid-sign) or already mined are no longer counted as in-flight, and settled transactions are reconciled and cleared on reload. When a creation for the same DAO + plugin is genuinely in flight, the warning now lets you resume the existing transaction or start a new one.

## 1.32.0

### Minor Changes

- [#1174](https://github.com/aragon/app/pull/1174) [`77fa6c9`](https://github.com/aragon/app/commit/77fa6c9dbad5d68e0f54ebc5256086d36209e7ad) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Add support for the Monad network (chain id 143)

- [#1184](https://github.com/aragon/app/pull/1184) [`8e17dd1`](https://github.com/aragon/app/commit/8e17dd13724f5033ab7f25798b3bd9b81587ee2c) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Render indexed DAO execution transactions with decoded action details.

### Patch Changes

- [#1191](https://github.com/aragon/app/pull/1191) [`027cc02`](https://github.com/aragon/app/commit/027cc02f7f78a1fb5ac1ed1b7d1bb7490a5145ce) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Make Sentry error reporting conscious. Route bot/scanner, expected-user, and backend/RPC noise out of the alert stream (tagged via `noise_class`, expected events demoted to `info`) while keeping everything searchable for investigation, and attach the connected wallet as the Sentry user. Render a clean not-found page for stale links to DAOs whose plugins were removed instead of reporting them. Also fixes two crashes: a null pagination page on the landing page and an undefined plugin list during DAO navigation.

- [#1194](https://github.com/aragon/app/pull/1194) [`bde7987`](https://github.com/aragon/app/commit/bde7987b9f1a89f8fc8cf69218d6a53817f481dc) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Update gov-ui-kit

- [#1190](https://github.com/aragon/app/pull/1190) [`605e27c`](https://github.com/aragon/app/commit/605e27c6ca5886d00afdc63f3b33c407e25d2a6b) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Dependency update

- [#1193](https://github.com/aragon/app/pull/1193) [`34ae15e`](https://github.com/aragon/app/commit/34ae15e3845e2d51d0a3b221ed48c680269a79ca) Thanks [@evanaronson](https://github.com/evanaronson)! - Reorder networks in the DAO creation wizard

- [#1181](https://github.com/aragon/app/pull/1181) [`2af3245`](https://github.com/aragon/app/commit/2af32454292bd7b9cc76b5e2d80b19a52a84d2dc) Thanks [@evanaronson](https://github.com/evanaronson)! - Fix proposal counter change

- [#1192](https://github.com/aragon/app/pull/1192) [`a077f50`](https://github.com/aragon/app/commit/a077f50a43eb2fc840b86ccadc5b3603ac8e5cd4) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Filter DAO transactions by linked account via a dropdown beside the transaction-type toggles

## 1.31.0

### Minor Changes

- [#1180](https://github.com/aragon/app/pull/1180) [`909dd9b`](https://github.com/aragon/app/commit/909dd9b9d723bc2e128f3bcd68190e59a7b7ffab) Thanks [@milosh86](https://github.com/milosh86)! - Enable the app to run inside Safe{Wallet} as a Safe App

- [#1171](https://github.com/aragon/app/pull/1171) [`8032855`](https://github.com/aragon/app/commit/8032855f987d023e143cf3d7c194592febad1127) Thanks [@milosh86](https://github.com/milosh86)! - Add optional action simulation to the direct execute actions flow

### Patch Changes

- [#1171](https://github.com/aragon/app/pull/1171) [`8032855`](https://github.com/aragon/app/commit/8032855f987d023e143cf3d7c194592febad1127) Thanks [@milosh86](https://github.com/milosh86)! - Unblock navigation after submitting the execute actions transaction and update execute flow copies

- [#1178](https://github.com/aragon/app/pull/1178) [`6ff6eb4`](https://github.com/aragon/app/commit/6ff6eb465859d70fa53c9e2238df9996d81e697c) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Update dependencies

- [#1169](https://github.com/aragon/app/pull/1169) [`a270445`](https://github.com/aragon/app/commit/a270445cd1ff54b938756defb4156ded5378149f) Thanks [@milosh86](https://github.com/milosh86)! - Improve performance with image cache TTL, ISR revalidation, dynamic dialog imports and font cleanup

## 1.30.0

### Minor Changes

- [#1164](https://github.com/aragon/app/pull/1164) [`12d9f42`](https://github.com/aragon/app/commit/12d9f428efae8fd39d8ceffa5074f4b14d9dcd48) Thanks [@milosh86](https://github.com/milosh86)! - Add execute actions flow for users with execute permission to directly submit DAO transactions without creating a proposal

- [#1158](https://github.com/aragon/app/pull/1158) [`4d9e97c`](https://github.com/aragon/app/commit/4d9e97cd1aba7c74231d46a96981f779d2346508) Thanks [@milosh86](https://github.com/milosh86)! - Show nested sub-actions decoded for `createProposal` and `execute` wrapper actions in the proposal details view

- [#1153](https://github.com/aragon/app/pull/1153) [`4434dab`](https://github.com/aragon/app/commit/4434dab0b2773f1eddc7e3c295431accead199d6) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Add proposal read view for createCampaign capital distributor actions

### Patch Changes

- [#1170](https://github.com/aragon/app/pull/1170) [`f481546`](https://github.com/aragon/app/commit/f481546f89529045672f5ebe0489975c6e92db35) Thanks [@milosh86](https://github.com/milosh86)! - Unblock navigation after submitting the execute actions transaction and update execute flow copies

## 1.29.0

### Minor Changes

- [#1149](https://github.com/aragon/app/pull/1149) [`ee9d5c0`](https://github.com/aragon/app/commit/ee9d5c0108cfad849862127ac4e0b30d3d66e6ae) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Support Hemi network

### Patch Changes

- [#1162](https://github.com/aragon/app/pull/1162) [`dbf6244`](https://github.com/aragon/app/commit/dbf6244514877dd43e0098f0e2ec3d49449467ae) Thanks [@milosh86](https://github.com/milosh86)! - Keep input focus when editing decoded proposal action fields (fix unstable array form field IDs)

- [#1159](https://github.com/aragon/app/pull/1159) [`e2311de`](https://github.com/aragon/app/commit/e2311de850f6ad69c3446879783479bfc805ade6) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Update deps and fix code scanning issues

- [#1161](https://github.com/aragon/app/pull/1161) [`88201bb`](https://github.com/aragon/app/commit/88201bbaf04d3760ef3a40f8378fae97e24d8244) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Fix crash when rendering proposal actions that target governance plugins hidden via CMS. Plugin visibility is now presentation-only: lookups always see the full plugin list, and hiding is applied only at listings via the new `visibleOnly` option

- [#1160](https://github.com/aragon/app/pull/1160) [`505923c`](https://github.com/aragon/app/commit/505923c7bb494ad47ba995a79b2f04a14220aea6) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Improve E2E reliability against staging.

## 1.28.0

### Minor Changes

- [#1143](https://github.com/aragon/app/pull/1143) [`b4f77d4`](https://github.com/aragon/app/commit/b4f77d4377c65d0bc2c1286ed6dc9447a81071ff) Thanks [@milosh86](https://github.com/milosh86)! - Add new asset address select component allowing users to pick a token from the DAO list or enter a custom address

- [#1147](https://github.com/aragon/app/pull/1147) [`e4dfa7b`](https://github.com/aragon/app/commit/e4dfa7b3a2a1e1ea7c485117a2dbe3433390ee3f) Thanks [@milosh86](https://github.com/milosh86)! - Add release and rename actions for Aragon names in the profile dialog

- [#1081](https://github.com/aragon/app/pull/1081) [`58eda73`](https://github.com/aragon/app/commit/58eda73bd14c9eb447b3c1985bc359f8c0a698ea) Thanks [@milosh86](https://github.com/milosh86)! - Implement member.dao.eth subdomain claiming and edit of ENS records for your primary ENS

- [#1117](https://github.com/aragon/app/pull/1117) [`8ce3ab4`](https://github.com/aragon/app/commit/8ce3ab4c99fc941ed75b094b1fc12536e323efe1) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Add support for existing proposal creation conditions in governance process

- [#1132](https://github.com/aragon/app/pull/1132) [`a2cb3f3`](https://github.com/aragon/app/commit/a2cb3f33fb42182eb27fde0a81163a9e50cf29e8) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Flatten and cleanup test DAO scenarios for gauges

- [#1133](https://github.com/aragon/app/pull/1133) [`d568a0e`](https://github.com/aragon/app/commit/d568a0e01e8c2fdd0a6cdc8fa700afc87c157715) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Hide ".aragon.eth" from the member data list item and member profile headers

- [#1124](https://github.com/aragon/app/pull/1124) [`a556a41`](https://github.com/aragon/app/commit/a556a41bf7416e77e255c070b49f1fa29d8e6631) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Implement shared guardrail skills system for agents

### Patch Changes

- [#1139](https://github.com/aragon/app/pull/1139) [`7de4a22`](https://github.com/aragon/app/commit/7de4a2239ce29514e71ca6f2dc4a8d945052cc7f) Thanks [@evanaronson](https://github.com/evanaronson)! - Remove zkSync Sepolia network support from the app.

- [#1133](https://github.com/aragon/app/pull/1133) [`d568a0e`](https://github.com/aragon/app/commit/d568a0e01e8c2fdd0a6cdc8fa700afc87c157715) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Render the member profile page for any valid address, falling back to ENS and address-only when the backend has no record (fixes featured delegates linking to non-indexed addresses)

- [#1130](https://github.com/aragon/app/pull/1130) [`14ac981`](https://github.com/aragon/app/commit/14ac981cde14a404d21881cab341b80e0d29983f) Thanks [@evanaronson](https://github.com/evanaronson)! - Set focus to WalletConnect dialog to allow wallet search to work

- [#1126](https://github.com/aragon/app/pull/1126) [`f523fef`](https://github.com/aragon/app/commit/f523fefd22f663a48507569ef3dc05f7906bf147) Thanks [@milosh86](https://github.com/milosh86)! - Fix sentry errors (APP-NEXT-1JH, APP-NEXT-1Z6, APP-NEXT-27P)

- [#1137](https://github.com/aragon/app/pull/1137) [`91efc98`](https://github.com/aragon/app/commit/91efc9869f6aedfbd958b83f6ef00b2212ac00bc) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Replace the sum-to-100 gauge vote dialog with relative integer weights so decimal inputs no longer silently disable 'Submit'

- [#1141](https://github.com/aragon/app/pull/1141) [`7b8c631`](https://github.com/aragon/app/commit/7b8c631ae9f6908f3aa7a708c06e24f91af5b564) Thanks [@evanaronson](https://github.com/evanaronson)! - Additional polish to Aragon Names and profiles

- [#1133](https://github.com/aragon/app/pull/1133) [`d568a0e`](https://github.com/aragon/app/commit/d568a0e01e8c2fdd0a6cdc8fa700afc87c157715) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Polish Aragon Profiles UX: remove external link icon from "My DAOs", prevent profile creation dialogs from closing on outside click, improve username error message when starting or ending with a hyphen, indicate transaction network when it differs from the current DAO, and reduce the bio field height

- [#1140](https://github.com/aragon/app/pull/1140) [`c00f6e9`](https://github.com/aragon/app/commit/c00f6e99d65524c0508c0e3565afbfc58a5ca948) Thanks [@milosh86](https://github.com/milosh86)! - Fix AppKit excess network approval prompts

- [#1131](https://github.com/aragon/app/pull/1131) [`0fdf355`](https://github.com/aragon/app/commit/0fdf35553f06f3cd94790b2f25524bd1a6dcd56f) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Remove .npmrc file, upgrade pnpm to 11, update package dependencies

- [#1133](https://github.com/aragon/app/pull/1133) [`d568a0e`](https://github.com/aragon/app/commit/d568a0e01e8c2fdd0a6cdc8fa700afc87c157715) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Fix DAO members list when the connected user isn't in the paginated backend response yet: pinning no longer evicts a real member from the token/lock-to-vote list, and the "X of Y" counter now reflects the rendered cards in admin/multisig lists.

- [#1136](https://github.com/aragon/app/pull/1136) [`89bef84`](https://github.com/aragon/app/commit/89bef84d0c6f16c6b1be75e760abd77cc6a4ce93) Thanks [@milosh86](https://github.com/milosh86)! - Set slotId prop of PluginFilterComponent as an optional prop

- [#1138](https://github.com/aragon/app/pull/1138) [`2462d5f`](https://github.com/aragon/app/commit/2462d5f9b1a7a611cc58065356c4718ddb082d40) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Fix "Something went wrong" on the DAO member page for valid but non-checksummed addresses by normalizing to EIP-55 and redirecting to the canonical URL.

- [#1129](https://github.com/aragon/app/pull/1129) [`a594f6e`](https://github.com/aragon/app/commit/a594f6e2e59be94f237b8437292991bb82298d50) Thanks [@milosh86](https://github.com/milosh86)! - Fix wallet connection by syncing state with AppKit and initializing AppKit early in providers

- [#1129](https://github.com/aragon/app/pull/1129) [`a594f6e`](https://github.com/aragon/app/commit/a594f6e2e59be94f237b8437292991bb82298d50) Thanks [@milosh86](https://github.com/milosh86)! - Fix slow WC QR code generation

- [#1134](https://github.com/aragon/app/pull/1134) [`b67fd57`](https://github.com/aragon/app/commit/b67fd5739fc3d7a020c2e1be6523dcef0fbb7756) Thanks [@milosh86](https://github.com/milosh86)! - Fetch real-time token total supply for LTV participation and settings

## 1.27.1

### Patch Changes

- [#1106](https://github.com/aragon/app/pull/1106) [`6da5128`](https://github.com/aragon/app/commit/6da5128016914519b36fcceec349cb235466f383) Thanks [@milosh86](https://github.com/milosh86)! - Fix empty card shown on process details page when anyone can create a proposal

- [#1112](https://github.com/aragon/app/pull/1112) [`43a4b47`](https://github.com/aragon/app/commit/43a4b474808590713dee9ef91f87655895024d19) Thanks [@milosh86](https://github.com/milosh86)! - Allow gaugeVoter plugin to work with 3rd-party escrow contracts

- [#1116](https://github.com/aragon/app/pull/1116) [`91c968a`](https://github.com/aragon/app/commit/91c968aa82d91389d6a20ded55454074d8164382) Thanks [@brickpop](https://github.com/brickpop)! - Set the Condition factory address for Citrea

- [#1110](https://github.com/aragon/app/pull/1110) [`0a3e228`](https://github.com/aragon/app/commit/0a3e22885a48149d6bd106a90502f090971a6443) Thanks [@milosh86](https://github.com/milosh86)! - Strip hop-by-hop headers from proxied backend requests

- [#1121](https://github.com/aragon/app/pull/1121) [`ebef184`](https://github.com/aragon/app/commit/ebef18486beabfdfe49999d7662436a6dd8f65d9) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Fix plugin visibility logic in useDaoPlugins hook

- [#1108](https://github.com/aragon/app/pull/1108) [`af22692`](https://github.com/aragon/app/commit/af22692639c1720a66096653e6f1ce0ad6a3afaa) Thanks [@evanaronson](https://github.com/evanaronson)! - Improve formatting of token address, name, symbol, and support for when they are missing

- [#1105](https://github.com/aragon/app/pull/1105) [`fed3069`](https://github.com/aragon/app/commit/fed3069e3f70b3705c389c5037aaaee3778cd231) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Pin SPP voting terminal Settings tab to the proposal snapshot so it agrees with the Breakdown tab on per-proposal settings (e.g. quorum threshold).

- [#1120](https://github.com/aragon/app/pull/1120) [`fbe4eae`](https://github.com/aragon/app/commit/fbe4eaebebfe28353eaa978135da45f76b5efbbb) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Update package dependencies and configuration files

## 1.27.0

### Minor Changes

- [#1083](https://github.com/aragon/app/pull/1083) [`818114c`](https://github.com/aragon/app/commit/818114cdeebccf8421c54f84eb7cab20df48d770) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Add featured delegates functionality to DAO dashboard and members page

- [#1072](https://github.com/aragon/app/pull/1072) [`03b5c2f`](https://github.com/aragon/app/commit/03b5c2f0131901945d365586e20b6df443bd1047) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Support Citrea network

- [#1079](https://github.com/aragon/app/pull/1079) [`964752b`](https://github.com/aragon/app/commit/964752b2cdd3e7edc5f8325fe485dbbadf0030fc) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Implement sorting for bodies in members list

- [#1092](https://github.com/aragon/app/pull/1092) [`11fe6b5`](https://github.com/aragon/app/commit/11fe6b58c389adcd6f5fec25ea62da557fb4000a) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Add Status DAO campaign creation with epoch-based reward distributions

- [#1090](https://github.com/aragon/app/pull/1090) [`51edae0`](https://github.com/aragon/app/commit/51edae00467c94066f3457e0cc05b74d08be4e19) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Add gauge icon and change nav order

- [#1085](https://github.com/aragon/app/pull/1085) [`34944ef`](https://github.com/aragon/app/commit/34944ef84dba33438a04e3c880e9c58d5e3dc617) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Create docs section for comprehensive slot creation & usage

### Patch Changes

- [#1077](https://github.com/aragon/app/pull/1077) [`b33e145`](https://github.com/aragon/app/commit/b33e145cb7705033893dabe8cf8cf935b467de10) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Update dependencies and harden supply chain security

- [#1080](https://github.com/aragon/app/pull/1080) [`2fd4d0c`](https://github.com/aragon/app/commit/2fd4d0c13227178415c83da71e786023a5e5b678) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Change release workflows

- [#1076](https://github.com/aragon/app/pull/1076) [`4c6ba34`](https://github.com/aragon/app/commit/4c6ba349e7efd3aa007589cfbc69e5ecda101b4b) Thanks [@milosh86](https://github.com/milosh86)! - Harden pnpm configuration with strictDepBuilds and trustPolicy settings

- [#1093](https://github.com/aragon/app/pull/1093) [`af539e4`](https://github.com/aragon/app/commit/af539e49e5917d9af5e96f67e89ec8b6d58bd769) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Support featured delegates in the aside panel

- [#1086](https://github.com/aragon/app/pull/1086) [`8dae43e`](https://github.com/aragon/app/commit/8dae43e93a5d921b361391bf77284722f5517694) Thanks [@evanaronson](https://github.com/evanaronson)! - Fix typos and grammatical issues in copy throughout the app

## 1.26.0

### Minor Changes

- [#1061](https://github.com/aragon/app/pull/1061) [`ef68d72`](https://github.com/aragon/app/commit/ef68d72650a0af27db401e544bcf49ba20eea05f) Thanks [@milosh86](https://github.com/milosh86)! - Add onboarding dashboard state with CTAs when only the admin plugin is installed

- [#1045](https://github.com/aragon/app/pull/1045) [`16d4619`](https://github.com/aragon/app/commit/16d46191df042e1db13f887353c7a28c5c372732) Thanks [@milosh86](https://github.com/milosh86)! - Add the number of delegations metrics to a token members list

- [#1062](https://github.com/aragon/app/pull/1062) [`f91e042`](https://github.com/aragon/app/commit/f91e04242746ef86c94684bf6e0ed851e1b3c6f7) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Implement gate for Governance Designer 'Advanced' flow

- [#1060](https://github.com/aragon/app/pull/1060) [`56550fe`](https://github.com/aragon/app/commit/56550fe3bb28980010c5870ecee39066d9680c4a) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Update Playwright smoke coverage to exercise real DAOs and feature-specific scenarios

### Patch Changes

- [#1073](https://github.com/aragon/app/pull/1073) [`cd6d7ef`](https://github.com/aragon/app/commit/cd6d7ef086758c3f9f6edf58fa8541df495aa8ba) Thanks [@milosh86](https://github.com/milosh86)! - Fix crash when removing items from watched field arrays

- [#1066](https://github.com/aragon/app/pull/1066) [`bb2198b`](https://github.com/aragon/app/commit/bb2198b1746d97e654fba7b87ee7456d4513b49e) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Resolve cryptex voting escrow addresses dynamically

## 1.25.0

### Minor Changes

- [#1027](https://github.com/aragon/app/pull/1027) [`fa0eb96`](https://github.com/aragon/app/commit/fa0eb9646f50971d3b8a9f61974347611dbd217c) Thanks [@milosh86](https://github.com/milosh86)! - Add member list onboarding entry point cards for delegation and lock/wrap

- [#1051](https://github.com/aragon/app/pull/1051) [`73ecc98`](https://github.com/aragon/app/commit/73ecc9828f201ad044c5f30b659e18f9533e0c49) Thanks [@milosh86](https://github.com/milosh86)! - Allow hiding DAO navbar links via CMS overrides

- [#1039](https://github.com/aragon/app/pull/1039) [`9a56f96`](https://github.com/aragon/app/commit/9a56f96821dd5c9ff69142fe271544adef580acb) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Pin “You” and “Your delegate” tags on token members list

- [#1044](https://github.com/aragon/app/pull/1044) [`0fbb973`](https://github.com/aragon/app/commit/0fbb973b2c939c29e38060155085c4b6b43ccf1f) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Implement debug impersonator tool, update wagmi v3 migration usage

- [#1055](https://github.com/aragon/app/pull/1055) [`b352490`](https://github.com/aragon/app/commit/b352490ebe8a26fbbcf8666e81876545d29497d7) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Centralise ENS resolution on frontend with real-time records.

- [#1028](https://github.com/aragon/app/pull/1028) [`2b61eef`](https://github.com/aragon/app/commit/2b61eefa03838b724b4d445a4255b179b35aec1b) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Add cryptex rewards support, refactor custom DAO slot configs

- [#1043](https://github.com/aragon/app/pull/1043) [`fd802e3`](https://github.com/aragon/app/commit/fd802e326e2aeca844216aa7c8e61f5d7e14ff99) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Fix params for token members list to get voting power properly, pin multisig connected user in list

### Patch Changes

- [#1040](https://github.com/aragon/app/pull/1040) [`8dd08ca`](https://github.com/aragon/app/commit/8dd08ca06fc05db327ebe7b9ff911074372714c9) Thanks [@milosh86](https://github.com/milosh86)! - Default includeLinkedAccounts to false in getDaoPlugins and explicitly opt in where needed

- [#1053](https://github.com/aragon/app/pull/1053) [`3e7e9a9`](https://github.com/aragon/app/commit/3e7e9a92564fe4054b27580aaba9641abdbb7ead) Thanks [@milosh86](https://github.com/milosh86)! - Cache CMS GitHub content fetches using Vercel Data Cache with time-based revalidation

- [#1036](https://github.com/aragon/app/pull/1036) [`e9b435d`](https://github.com/aragon/app/commit/e9b435d2e72f053aa76ce041ef4159443dc5ddf1) Thanks [@milosh86](https://github.com/milosh86)! - Fix info text alignment in lock, wrap and delegate forms

- [#1046](https://github.com/aragon/app/pull/1046) [`fddd573`](https://github.com/aragon/app/commit/fddd5735a7332af3956c43e7183675697fdfdd39) Thanks [@milosh86](https://github.com/milosh86)! - Remove unused SETTINGS_MEMBERS_INFO and SETTINGS_PANEL plugin slots and associated components

- [#1056](https://github.com/aragon/app/pull/1056) [`2228b60`](https://github.com/aragon/app/commit/2228b60aec8b67b99d00dade684824d8f8dd2ec4) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Fix innaccurate 'You' member showing on multisig for connected wallets

- [#1030](https://github.com/aragon/app/pull/1030) [`dcd09bf`](https://github.com/aragon/app/commit/dcd09bfd2c8c2863a7361b4d3fd70b0c361c00a7) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Remove compatibility adapter for linked accounts

- [#1047](https://github.com/aragon/app/pull/1047) [`73df695`](https://github.com/aragon/app/commit/73df69527a4986351217ad4a1f4534a08b12d7aa) Thanks [@milosh86](https://github.com/milosh86)! - Include sub-plugins when fetching plugins on the member details page

- [#1041](https://github.com/aragon/app/pull/1041) [`957c16a`](https://github.com/aragon/app/commit/957c16a8d8a55a6b04deeb4a4955f56dffea98b0) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Update dependencies

## 1.24.0

### Minor Changes

- [#1019](https://github.com/aragon/app/pull/1019) [`6f56480`](https://github.com/aragon/app/commit/6f5648088e8cfe427c236ece1252cb72aaa43bdf) Thanks [@milosh86](https://github.com/milosh86)! - Add lock and wrap onboarding dialogs

- [#1022](https://github.com/aragon/app/pull/1022) [`61725f5`](https://github.com/aragon/app/commit/61725f58469ab63a7c4fbc6d5e3029bce34e9a32) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Implement DAO overrides functionality to hide unneded bodies

### Patch Changes

- [#1031](https://github.com/aragon/app/pull/1031) [`9aa2408`](https://github.com/aragon/app/commit/9aa240871a98ed103e0aa53c52f1f9d9f017cfe3) Thanks [@milosh86](https://github.com/milosh86)! - Add Katana vKAT Management DAO slot configuration with the real Katana deployment address

- [#1033](https://github.com/aragon/app/pull/1033) [`2ede0c2`](https://github.com/aragon/app/commit/2ede0c2931e85d4d39ec9c56ebf65968fb213a2e) Thanks [@milosh86](https://github.com/milosh86)! - Include sub-plugins when fetching plugins for onboarding watchers

- [#1032](https://github.com/aragon/app/pull/1032) [`d6b1f57`](https://github.com/aragon/app/commit/d6b1f5717809b68e96380e1beb6385b37c13803c) Thanks [@evanaronson](https://github.com/evanaronson)! - Rearrange content on the DAO explore page

- [#1034](https://github.com/aragon/app/pull/1034) [`3d21f88`](https://github.com/aragon/app/commit/3d21f882ad7d82a2e57a245a1a199b9b0fc8e2bb) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Reduce Sentry sample and replay rates. Fix production release notifications.

## 1.23.1

### Patch Changes

- [#1017](https://github.com/aragon/app/pull/1017) [`31d8531`](https://github.com/aragon/app/commit/31d85310325cbdf15834b8597b74d11ee5ceeee1) Thanks [@evanaronson](https://github.com/evanaronson)! - Update DAO header link for XMAQUINA

- [#1020](https://github.com/aragon/app/pull/1020) [`c5467c1`](https://github.com/aragon/app/commit/c5467c108e7669128f2816bf4f7c7acdffc6eb2c) Thanks [@milosh86](https://github.com/milosh86)! - Fix includeLinkedAccounts param mistakenly named includeSubPlugins in getDaoPlugins calls

- [#1023](https://github.com/aragon/app/pull/1023) [`0c6b1c3`](https://github.com/aragon/app/commit/0c6b1c3ebda229bd8f423b58463cfd695ad74778) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Update dependencies

## 1.23.0

### Minor Changes

- [#998](https://github.com/aragon/app/pull/998) [`290856f`](https://github.com/aragon/app/commit/290856fe8ba2e24acb8bdfb50dd54746de1181f6) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Add Playwright E2E infrastructure and smoke tests with CI and Slack notifications.

- [#1014](https://github.com/aragon/app/pull/1014) [`79a6821`](https://github.com/aragon/app/commit/79a6821fbec353d154bb643f94387a4af04be300) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Rename SubDAO to linked account across the frontend and add API compatibility layer.

- [#1003](https://github.com/aragon/app/pull/1003) [`572872c`](https://github.com/aragon/app/commit/572872cbbc8e3f99e87684b1dc345d912a7c391e) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Implement custom DAO header for Cryptex

- [#1001](https://github.com/aragon/app/pull/1001) [`539232f`](https://github.com/aragon/app/commit/539232fb2e5a0d32d6d0cb0c5a7c4a7c9584b862) Thanks [@milosh86](https://github.com/milosh86)! - Add pause, resume, and end campaign basic actions for Capital Distributor

- [#996](https://github.com/aragon/app/pull/996) [`cf8e4fb`](https://github.com/aragon/app/commit/cf8e4fb191a6f210003fd645808ef1b058af9131) Thanks [@milosh86](https://github.com/milosh86)! - Implement Katana rewards calculation in campaign creation

- [#1013](https://github.com/aragon/app/pull/1013) [`90826fc`](https://github.com/aragon/app/commit/90826fc78082c36ed298ee61966d250865a8a3f7) Thanks [@milosh86](https://github.com/milosh86)! - Add token delegation onboarding dialogs

- [#999](https://github.com/aragon/app/pull/999) [`e480c59`](https://github.com/aragon/app/commit/e480c59abbfd01fc475aae678301b9de684d8933) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Upgrade to Next.js 16 with React Compiler and Turbopack

- [#1000](https://github.com/aragon/app/pull/1000) [`8d66325`](https://github.com/aragon/app/commit/8d66325dfa9da48a597d60ad0b8bb4f70dc39a70) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Implement fallback behavior for partial decoded actions

### Patch Changes

- [#1006](https://github.com/aragon/app/pull/1006) [`bd4e2d1`](https://github.com/aragon/app/commit/bd4e2d14fddd17e20a3cf0a8e2d67f5264af6cb8) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Fix runtime crash on BigInt conversion of floating-point strings from APIs (e.g. `"10000000000000000000000000.0"`). Add `bigIntUtils.safeParse()` utility that handles decimal suffixes, scientific notation, and non-finite numbers across all token and lock-to-vote plugin components.

- [#1011](https://github.com/aragon/app/pull/1011) [`8fbc8ca`](https://github.com/aragon/app/commit/8fbc8ca14f1aba82ec67336adda260128c730d6e) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Remove platform ping in slack during release

- [#1010](https://github.com/aragon/app/pull/1010) [`61d7011`](https://github.com/aragon/app/commit/61d7011af4d9e65e1278fa39469f5684faf2e4f6) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Fix misaligned add/remove members UI and update to latest spec

## 1.22.0

### Minor Changes

- [#986](https://github.com/aragon/app/pull/986) [`fb29e63`](https://github.com/aragon/app/commit/fb29e63531257a90e55800799e7dadbd3544183b) Thanks [@milosh86](https://github.com/milosh86)! - Add campaign creation basic view

- [#994](https://github.com/aragon/app/pull/994) [`75259e0`](https://github.com/aragon/app/commit/75259e0b5b71e6126811c2343a2c225f830d0500) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Upgrade wagmi from v2.19.5 to v3.4.2, update viem to 2.45.2, and remove all v3 deprecations

    - **wagmi v3**: Connector dependencies are now optional peer dependencies, giving more control over the dependency tree
    - **Removed overrides**: Eliminated `@reown/appkit` version override and `@wagmi/connectors` pin that are no longer needed
    - **useBalance migration**: Replaced deprecated `useBalance({ token })` with `useReadContract({ abi: erc20Abi, functionName: 'balanceOf' })` for ERC20 token balance fetching
    - **Import path optimization**: Moved chain definitions from `wagmi/chains` to `viem/chains` (the canonical source)
    - **useAccount → useConnection**: Migrated all `useAccount` hook usage to the new `useConnection` hook across ~60 files
    - **mutateFn rename**: Replaced deprecated `sendTransaction`/`switchChain` destructured names with `mutate` in `useSendTransaction` and `useSwitchChain` hooks
    - **Test updates**: Updated all test mocks and type references to use `useConnection` and `UseConnectionReturnType`

- [#992](https://github.com/aragon/app/pull/992) [`eb316ae`](https://github.com/aragon/app/commit/eb316ae369f5eb927d3ff33efbb39d3e59d118a3) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Fix vote history for SPP

### Patch Changes

- [#989](https://github.com/aragon/app/pull/989) [`70f14e8`](https://github.com/aragon/app/commit/70f14e8aa79f9348995f230234953feedb18b6b0) Thanks [@evanaronson](https://github.com/evanaronson)! - Hide veLocker chart when the slope is flat

- [#993](https://github.com/aragon/app/pull/993) [`b63b40e`](https://github.com/aragon/app/commit/b63b40e91710d7368fba1c59dd375829461435f8) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Fix ENS name rendering in the token delegation transaction dialog by resolving and passing the delegate ENS to the member list item.

- [#991](https://github.com/aragon/app/pull/991) [`7a346d5`](https://github.com/aragon/app/commit/7a346d5240502e7408ae28ed4cbc6107e454912a) Thanks [@evanaronson](https://github.com/evanaronson)! - Fall back on DAO address in places where DAO name is missing

- [#984](https://github.com/aragon/app/pull/984) [`17a413f`](https://github.com/aragon/app/commit/17a413fd00f9dca324b694b5a997d4d38d02b9c6) Thanks [@milosh86](https://github.com/milosh86)! - Remove empty avatar definition list items when no avatar is set

## 1.21.0

### Minor Changes

- [#967](https://github.com/aragon/app/pull/967) [`df6b7b2`](https://github.com/aragon/app/commit/df6b7b2ab2b9918b45e621d0db68501e0e32e0d1) Thanks [@asciiman](https://github.com/asciiman)! - Only show admin panel if current DAO has admin plugin

- [#982](https://github.com/aragon/app/pull/982) [`c66e810`](https://github.com/aragon/app/commit/c66e81001e3b2a2f7e3bd6c99d7f1203cbda85b4) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Implement policy uninstall functionality

- [#970](https://github.com/aragon/app/pull/970) [`c1f5531`](https://github.com/aragon/app/commit/c1f55313686fa37223f02abbb637981d751e00c0) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Implement DAO Policy Details Page

- [#960](https://github.com/aragon/app/pull/960) [`e305fbb`](https://github.com/aragon/app/commit/e305fbb9da8819372faf71df49e6437939cccd85) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Improve plugin targeting indicators throughout the app

- [#974](https://github.com/aragon/app/pull/974) [`e5378cd`](https://github.com/aragon/app/commit/e5378cd42330356f013e01247f761b30389923b9) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Update package dependencies

- [#983](https://github.com/aragon/app/pull/983) [`558012e`](https://github.com/aragon/app/commit/558012e24e8ae613a638f384160d1c5b88f191bb) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Show subDAOs' proposals and members

- [#968](https://github.com/aragon/app/pull/968) [`b65c8d6`](https://github.com/aragon/app/commit/b65c8d6e75bbb30995d9e46edb24479ca7a91cb9) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Filter action builder actions by target DAO permissions

- [#956](https://github.com/aragon/app/pull/956) [`df05b5f`](https://github.com/aragon/app/commit/df05b5f8c8a4c3b3962a40edda4542ea79a240f1) Thanks [@milosh86](https://github.com/milosh86)! - Add token panel to gauge voting page

### Patch Changes

- [#975](https://github.com/aragon/app/pull/975) [`64dc64b`](https://github.com/aragon/app/commit/64dc64b6710745940a0ccab54aed466ac5536a80) Thanks [@milosh86](https://github.com/milosh86)! - Fix transfer and raw_calldata actions issues in action composer

- [#964](https://github.com/aragon/app/pull/964) [`9bafdff`](https://github.com/aragon/app/commit/9bafdff3349705c1e6578776bab60e9f5267f688) Thanks [@milosh86](https://github.com/milosh86)! - Re-enable locking in token member panel

- [#976](https://github.com/aragon/app/pull/976) [`012805c`](https://github.com/aragon/app/commit/012805c08e7ce6aa1a9f801757b96850a4c6a712) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Remove plugin toggle from settings page

- [#977](https://github.com/aragon/app/pull/977) [`7d34ef4`](https://github.com/aragon/app/commit/7d34ef4562d8a16b36baa6fdc9b1f458e62c123f) Thanks [@dependabot](https://github.com/apps/dependabot)! - Update dependencies

## 1.20.0

### Minor Changes

- [#957](https://github.com/aragon/app/pull/957) [`aeed8f4`](https://github.com/aragon/app/commit/aeed8f4fec810713bb44197bea8ae2de89b8b12f) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Enhance Slack notifications and streamline release process

- [#952](https://github.com/aragon/app/pull/952) [`4a24965`](https://github.com/aragon/app/commit/4a24965573b5f67c0d4fda53f0f4f4c4e23533ea) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Implement multi-dispatch visualization UI

- [#955](https://github.com/aragon/app/pull/955) [`66606a0`](https://github.com/aragon/app/commit/66606a008c50cebb7515548288776199bcce7e25) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Switch backend url back to dev

### Patch Changes

- [#951](https://github.com/aragon/app/pull/951) [`24522ef`](https://github.com/aragon/app/commit/24522efaa8607b5d28719350b8e218e367dd9b2f) Thanks [@evanaronson](https://github.com/evanaronson)! - Add a custom DAO header for the Money Machine DAO

- [#954](https://github.com/aragon/app/pull/954) [`cb5b6a3`](https://github.com/aragon/app/commit/cb5b6a3bde66833c42e5e425c0bfb90c78d919cc) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Update dependencies

- [#953](https://github.com/aragon/app/pull/953) [`33e4343`](https://github.com/aragon/app/commit/33e43436f90e9322726481ae7c8a759a0aaf96e3) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Erros cleanup and improve error resilience

## 1.19.0

### Minor Changes

- [#931](https://github.com/aragon/app/pull/931) [`fc28a5c`](https://github.com/aragon/app/commit/fc28a5ccb4d5028466226ed771e537e340aaf7e2) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Implement debounced IPFS background pinning on metadata actions in composer

- [#932](https://github.com/aragon/app/pull/932) [`10f9f05`](https://github.com/aragon/app/commit/10f9f055c5a5f0bb1741c788d10089fb5dd49567) Thanks [@milosh86](https://github.com/milosh86)! - Implement decoding of uploaded actions

- [#942](https://github.com/aragon/app/pull/942) [`c2af304`](https://github.com/aragon/app/commit/c2af30440b7e6000505c0cbefd6c21e00bdd6c95) Thanks [@milosh86](https://github.com/milosh86)! - Improve multi-dispatch router UX

### Patch Changes

- [#946](https://github.com/aragon/app/pull/946) [`a9c9f32`](https://github.com/aragon/app/commit/a9c9f324a81c8f1a20a34d0e48bbe4efd33b59ab) Thanks [@milosh86](https://github.com/milosh86)! - Fix updateGaugeMetadata form initialization

- [#943](https://github.com/aragon/app/pull/943) [`a4b3942`](https://github.com/aragon/app/commit/a4b3942b3a84b4aacba94be8a9741fb8af9b7356) Thanks [@milosh86](https://github.com/milosh86)! - Fix infinite loop issue on create proposal page reload

- [#929](https://github.com/aragon/app/pull/929) [`ea5464c`](https://github.com/aragon/app/commit/ea5464c9b31ea89428dcf4422a33ebeefab1c977) Thanks [@dependabot](https://github.com/apps/dependabot)! - Dependency update

- [#939](https://github.com/aragon/app/pull/939) [`1cada4e`](https://github.com/aragon/app/commit/1cada4e3dd1bdae43917d07b93b2e54289825d39) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Allow for spaces when typing on ActionComposer input

## 1.18.0

### Minor Changes

- [#930](https://github.com/aragon/app/pull/930) [`d0fdcd7`](https://github.com/aragon/app/commit/d0fdcd7d956a6ca0bcfb4ba4e6bcc48005500474) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Migrate feature flags to latest client side pattern via debug panel, update component level implementations

- [#921](https://github.com/aragon/app/pull/921) [`bfff297`](https://github.com/aragon/app/commit/bfff297e034cd98577d7a942b0faa64a1b18bfc9) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Implement dropdown menu on proposal action composition to download or remove all actions before creation

- [#904](https://github.com/aragon/app/pull/904) [`712c0cb`](https://github.com/aragon/app/commit/712c0cb8b0ea1c989580fa0844acde5682189790) Thanks [@milosh86](https://github.com/milosh86)! - Implement basic actions for GaugeVoter contract

- [#920](https://github.com/aragon/app/pull/920) [`3b3d17d`](https://github.com/aragon/app/commit/3b3d17d0e45057fb2451a7ccad01193c5a69105e) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Implement Biome toolchain for better linting, formatting

### Patch Changes

- [#922](https://github.com/aragon/app/pull/922) [`7fff9ae`](https://github.com/aragon/app/commit/7fff9ae82146ae059c55bb9f3fafa927fc1ce3f1) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Added .git-blame-ignore-revs with formatter commits

## 1.17.0

### Minor Changes

- [#919](https://github.com/aragon/app/pull/919) [`9af766f`](https://github.com/aragon/app/commit/9af766fb5e58dff8e981d6b33de8ed2f053982ce) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Add MultiDispatch router plugin

- [#919](https://github.com/aragon/app/pull/919) [`9af766f`](https://github.com/aragon/app/commit/9af766fb5e58dff8e981d6b33de8ed2f053982ce) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Add CowSwap router

- [#919](https://github.com/aragon/app/pull/919) [`9af766f`](https://github.com/aragon/app/commit/9af766fb5e58dff8e981d6b33de8ed2f053982ce) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Implement necessary SubDAO UI changes for assets, transctions pages

- [#919](https://github.com/aragon/app/pull/919) [`9af766f`](https://github.com/aragon/app/commit/9af766fb5e58dff8e981d6b33de8ed2f053982ce) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Add Dispatch routers functionality

- [#919](https://github.com/aragon/app/pull/919) [`9af766f`](https://github.com/aragon/app/commit/9af766fb5e58dff8e981d6b33de8ed2f053982ce) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Implememt import/export flows for action compositions

### Patch Changes

- [#919](https://github.com/aragon/app/pull/919) [`9af766f`](https://github.com/aragon/app/commit/9af766fb5e58dff8e981d6b33de8ed2f053982ce) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Fix simulate actions dialog closing publish dialog on final wizard step

- [#919](https://github.com/aragon/app/pull/919) [`9af766f`](https://github.com/aragon/app/commit/9af766fb5e58dff8e981d6b33de8ed2f053982ce) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Update policy factory address

- [#919](https://github.com/aragon/app/pull/919) [`9af766f`](https://github.com/aragon/app/commit/9af766fb5e58dff8e981d6b33de8ed2f053982ce) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Fix navigation blocking side effects

- [#919](https://github.com/aragon/app/pull/919) [`9af766f`](https://github.com/aragon/app/commit/9af766fb5e58dff8e981d6b33de8ed2f053982ce) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Update peaq quicknode rpc url

- [#919](https://github.com/aragon/app/pull/919) [`9af766f`](https://github.com/aragon/app/commit/9af766fb5e58dff8e981d6b33de8ed2f053982ce) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Fix policy plugin metadata setup

- [#919](https://github.com/aragon/app/pull/919) [`9af766f`](https://github.com/aragon/app/commit/9af766fb5e58dff8e981d6b33de8ed2f053982ce) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Update sitemap generator to use now-required networks param

- [#919](https://github.com/aragon/app/pull/919) [`9af766f`](https://github.com/aragon/app/commit/9af766fb5e58dff8e981d6b33de8ed2f053982ce) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Improve the settings page according to the designs in Figma

- [#919](https://github.com/aragon/app/pull/919) [`9af766f`](https://github.com/aragon/app/commit/9af766fb5e58dff8e981d6b33de8ed2f053982ce) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Update Uniswap capital router setup contract address

## 1.16.0

### Minor Changes

- [#878](https://github.com/aragon/app/pull/878) [`a9bcbea`](https://github.com/aragon/app/commit/a9bcbeac7af13697500cea7150c68a93c3aaa4e9) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Modules for SubDAO settings page

- [#879](https://github.com/aragon/app/pull/879) [`189c10f`](https://github.com/aragon/app/commit/189c10f0f1327d19f468b03dd9167f16146f7394) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Implement custom DAO header for Xmaquina

- [#891](https://github.com/aragon/app/pull/891) [`89c3605`](https://github.com/aragon/app/commit/89c3605aa0caaa1accc8756be5a3f0aa7aeaa3e9) Thanks [@evanaronson](https://github.com/evanaronson)! - Remove support for Corn

- [#876](https://github.com/aragon/app/pull/876) [`ef7c0f7`](https://github.com/aragon/app/commit/ef7c0f7feb2dbef088e40a5eb90b79d4e3a46be9) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Extend current dialog architecture to support parent-child stacked dialogs where parent state is preserved

- [#880](https://github.com/aragon/app/pull/880) [`44b91e4`](https://github.com/aragon/app/commit/44b91e47dc856204c9d673d0bcd8930b8f941e74) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Add Feature Flags system

- [#874](https://github.com/aragon/app/pull/874) [`02f5684`](https://github.com/aragon/app/commit/02f5684aa2b8b8980927903f38907f43988f5499) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Integrate new changes to ProposalActionItem redesign

- [#890](https://github.com/aragon/app/pull/890) [`d50b7c1`](https://github.com/aragon/app/commit/d50b7c15183062224765405cd02732afff9f9744) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Add multi-provider RPC support to all chains

### Patch Changes

- [#872](https://github.com/aragon/app/pull/872) [`3cd4e96`](https://github.com/aragon/app/commit/3cd4e96c81d1b238165f4832b1da497fc4da162a) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Implement TimeUtils for normalizing time input format

- [#865](https://github.com/aragon/app/pull/865) [`18221ec`](https://github.com/aragon/app/commit/18221ecfcfa9eb9f82a903e4a9cf290cd622afba) Thanks [@evanaronson](https://github.com/evanaronson)! - Add Katana mainnet configuration, addresses, and plugin repository mappings

- [#871](https://github.com/aragon/app/pull/871) [`04bb517`](https://github.com/aragon/app/commit/04bb51722805ab06a8477fda7fee51f5dd0b615b) Thanks [@evanaronson](https://github.com/evanaronson)! - Centralize block explorer links and network context with useDaoChain hook, fixes several instances AddressInput that linked to the wrong block explorer

- [#887](https://github.com/aragon/app/pull/887) [`6ad03df`](https://github.com/aragon/app/commit/6ad03df68e38ce24fcaebedbf21e302356fb6705) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Improve handling for DAOs which have no installed plugins

## 1.15.1

### Patch Changes

- [#877](https://github.com/aragon/app/pull/877) [`6830ec5`](https://github.com/aragon/app/commit/6830ec5efb2a1248df0263ce8c01430f70713270) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Fix number input behavior on blur

## 1.15.0

### Minor Changes

- [#862](https://github.com/aragon/app/pull/862) [`ce4766f`](https://github.com/aragon/app/commit/ce4766f7c9f7e81a1a7def74acc1f8907f15ff60) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Overhaul state management of proposal actions composition for crash-free handling

- [#850](https://github.com/aragon/app/pull/850) [`7a1725d`](https://github.com/aragon/app/commit/7a1725d9ea242e3b69f9760e867b3277f0205e96) Thanks [@cristianizzo](https://github.com/cristianizzo)! - Add redirect functionality for DAO members page when no body plugin exists.

- [#793](https://github.com/aragon/app/pull/793) [`c69cca6`](https://github.com/aragon/app/commit/c69cca6547376f3d3f01ed7a3272a0391a7eb5ca) Thanks [@milosh86](https://github.com/milosh86)! - Implement GaugeRegistrar contract basic views

- [#852](https://github.com/aragon/app/pull/852) [`3829bdb`](https://github.com/aragon/app/commit/3829bdbf5c57771b10ecfbccfb667fa585ee5fac) Thanks [@evanaronson](https://github.com/evanaronson)! - Hide Tenderly simulation if the proposal is in a terminal status

- [#793](https://github.com/aragon/app/pull/793) [`c69cca6`](https://github.com/aragon/app/commit/c69cca6547376f3d3f01ed7a3272a0391a7eb5ca) Thanks [@milosh86](https://github.com/milosh86)! - Implement gauges page

- [#854](https://github.com/aragon/app/pull/854) [`e07a6e3`](https://github.com/aragon/app/commit/e07a6e3dd0177d8667383a6702ad84dbec4ce070) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Enhance security by adding input sanitization and CSP report endpoint

### Patch Changes

- [#861](https://github.com/aragon/app/pull/861) [`de5adb3`](https://github.com/aragon/app/commit/de5adb36b7e21d9497ecd970a7b15a314aa085ff) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Bump @aragon/gov-ui-kit to version 1.24.0 with proper ENS handling

- [#851](https://github.com/aragon/app/pull/851) [`f0520b6`](https://github.com/aragon/app/commit/f0520b6ce5073af11817ff9f6dd2e8c83a7e71af) Thanks [@harryburger](https://github.com/harryburger)! - Prevent unnecessary trailing API call on Tenderly simulations

- [#858](https://github.com/aragon/app/pull/858) [`d040dd7`](https://github.com/aragon/app/commit/d040dd76d0ac31b586c4afc4102d54577cc70d55) Thanks [@harryburger](https://github.com/harryburger)! - Improve plugin name fallback chain to use slug or interfaceType when subdomain is unavailable

- [#856](https://github.com/aragon/app/pull/856) [`29bab64`](https://github.com/aragon/app/commit/29bab645e1814c262e38aaa3d9bc80abe5f65bb5) Thanks [@evanaronson](https://github.com/evanaronson)! - Simplify default OSx updates proposal copy.

## 1.14.0

### Minor Changes

- [#843](https://github.com/aragon/app/pull/843) [`71d38b6`](https://github.com/aragon/app/commit/71d38b60b792886eb79905cf2b3c9d19f219edb1) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Add Dynamic Exit Queue to the token plugin flow for VE gauges

### Patch Changes

- [#845](https://github.com/aragon/app/pull/845) [`723ca11`](https://github.com/aragon/app/commit/723ca11ce59eabae950cc5e1a84f6f2c1bbd294b) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Adjust Sentry replaysOnErrorSampleRate

- [#844](https://github.com/aragon/app/pull/844) [`3a33f3e`](https://github.com/aragon/app/commit/3a33f3ea0a7f30bdbc859ae890e26d7b9f5f99b1) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Sentry DSN configuration to environment variable

- [#849](https://github.com/aragon/app/pull/849) [`e27c43e`](https://github.com/aragon/app/commit/e27c43e1501f8c5923f92fe1f7da59f53cbb9c62) Thanks [@milosh86](https://github.com/milosh86)! - Update safeJsonParse to try parsing regardless of the response content-type

- [#848](https://github.com/aragon/app/pull/848) [`7104e22`](https://github.com/aragon/app/commit/7104e22b88991ae5d824318137060bff70acabdd) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Add Sentry environments and sanitizer for logging of environment variables during builds

- [#832](https://github.com/aragon/app/pull/832) [`a76906a`](https://github.com/aragon/app/commit/a76906a77706509b21edc9d14a3e904b2b19c70c) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Integrate chainId into address input components

- [#796](https://github.com/aragon/app/pull/796) [`193d5d2`](https://github.com/aragon/app/commit/193d5d25f0cb43c4395591aa661d558365644b11) Thanks [@milosh86](https://github.com/milosh86)! - Add Common Ground app to `allowedInFrameHosts`

## 1.13.1

### Patch Changes

- [#836](https://github.com/aragon/app/pull/836) [`2231b77`](https://github.com/aragon/app/commit/2231b77f847488bbd45d7a889fe75b7203be500f) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Enable Avax

- [#828](https://github.com/aragon/app/pull/828) [`1d1bb45`](https://github.com/aragon/app/commit/1d1bb45891572d75ffc618ff2579ef7fb430aac2) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Fix JSON parse false-positives from no-content responses

- [#816](https://github.com/aragon/app/pull/816) [`5092895`](https://github.com/aragon/app/commit/50928952479e828b7262c8f483a84c5393eb0f42) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Migrate from Yarn to pnpm, update configurations

## 1.13.0

### Minor Changes

- [#789](https://github.com/aragon/app/pull/789) [`3ea6451`](https://github.com/aragon/app/commit/3ea645156bddadf12d66699f57e80edf181fa4f0) Thanks [@dependabot](https://github.com/apps/dependabot)! - Update dependencies

- [#787](https://github.com/aragon/app/pull/787) [`676db27`](https://github.com/aragon/app/commit/676db27765f8f5ce37641004e2b07a234696e675) Thanks [@tyhonchik](https://github.com/tyhonchik)! - Enforce Nodejs version checks

- [#808](https://github.com/aragon/app/pull/808) [`82b13bb`](https://github.com/aragon/app/commit/82b13bbc75d1e4423f659bffe06cfaca08480f7f) Thanks [@jjavieralv](https://github.com/jjavieralv)! - Add authentication headers between FE and BE

- [#799](https://github.com/aragon/app/pull/799) [`dafa927`](https://github.com/aragon/app/commit/dafa927bad39c987492abf427af080079dc80782) Thanks [@milosh86](https://github.com/milosh86)! - Implement proposal execute guard

- [#802](https://github.com/aragon/app/pull/802) [`f5274dd`](https://github.com/aragon/app/commit/f5274dd9f2c38592e8be457df91c3fcfc1e42758) Thanks [@milosh86](https://github.com/milosh86)! - Add support for Avalanche

### Patch Changes

- [#798](https://github.com/aragon/app/pull/798) [`aec9fe8`](https://github.com/aragon/app/commit/aec9fe811c7c8acead049a2aaeeb92d6ff015393) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Fix issue with erroneous warning for token related proposal actions

- [#830](https://github.com/aragon/app/pull/830) [`d7af187`](https://github.com/aragon/app/commit/d7af187bd0198121a50f5c76ba80f8f9f982e281) Thanks [@evanaronson](https://github.com/evanaronson)! - Fix token voting repo address on Avalanche

- [#806](https://github.com/aragon/app/pull/806) [`a65ba4e`](https://github.com/aragon/app/commit/a65ba4ec7ab9906bea68263d3099ed11b57fbd28) Thanks [@milosh86](https://github.com/milosh86)! - Fix handling of invalid DAO urls

- [#811](https://github.com/aragon/app/pull/811) [`4dfe943`](https://github.com/aragon/app/commit/4dfe943ff1f8982f2923e45e2d9bf2eeb1bea4fc) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Implement onchain query for wrapped token balances instead of fetching deprecated backend value

## 1.12.0

### Minor Changes

- [#776](https://github.com/aragon/app/pull/776) [`4b4d02c`](https://github.com/aragon/app/commit/4b4d02c644d1de788becef33a11d67fc04244a5a) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Implement useTokenCurrentDelegate hook to fix UX on TokenDelegationForm

- [#774](https://github.com/aragon/app/pull/774) [`c7ff966`](https://github.com/aragon/app/commit/c7ff9667db9d5a5a2cfaa814b3a175101143052d) Thanks [@dependabot](https://github.com/apps/dependabot)! - Update minor and patch NPM dependencies

- [#766](https://github.com/aragon/app/pull/766) [`f40bfe8`](https://github.com/aragon/app/commit/f40bfe8a823d3d273c52e71b52b30fafaeacba3d) Thanks [@milosh86](https://github.com/milosh86)! - Enable Safe bodies to create proposals

- [#772](https://github.com/aragon/app/pull/772) [`6fe7bec`](https://github.com/aragon/app/commit/6fe7bec2c15a28b20ee892112995182ba90c97b2) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Rename, refactor 'PluginFilterComponent' for Toggle implementation

- [#657](https://github.com/aragon/app/pull/657) [`64102f8`](https://github.com/aragon/app/commit/64102f85b42e257e64f13a5577c7e31e895aa261) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump `recharts` to v3

- [#777](https://github.com/aragon/app/pull/777) [`4f46a7e`](https://github.com/aragon/app/commit/4f46a7e6a423ed86f888c7057e81b23f864e0d0b) Thanks [@cgero-eth](https://github.com/cgero-eth)! - Implement plugin uninstallation flow

- [#771](https://github.com/aragon/app/pull/771) [`c1024d4`](https://github.com/aragon/app/commit/c1024d4e61b611bb1322bf2527a6e4a248d4a7e1) Thanks [@cgero-eth](https://github.com/cgero-eth)! - Support api-key secret for Aragon backend requests

### Patch Changes

- [#785](https://github.com/aragon/app/pull/785) [`dae895c`](https://github.com/aragon/app/commit/dae895c70a0e840f2275082168732b7ff3ad1cef) Thanks [@milosh86](https://github.com/milosh86)! - Implement check if uninstall prepare event has happened before applying

- [#782](https://github.com/aragon/app/pull/782) [`83b8e47`](https://github.com/aragon/app/commit/83b8e4757c7823ab9b9750cde989d56fa73f1a55) Thanks [@milosh86](https://github.com/milosh86)! - Add content-type header to RPC proxy requests and improve monitoring logs

- [#786](https://github.com/aragon/app/pull/786) [`3eeca4d`](https://github.com/aragon/app/commit/3eeca4d008365ce79adc06b29bd9b7716e1b1518) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Fix breaking transactions with multiple token mint recipients

## 1.11.0

### Minor Changes

- [#735](https://github.com/aragon/app/pull/735) [`e025ee6`](https://github.com/aragon/app/commit/e025ee6b4a1c143fa23ed94ae9bb8dd3d0aea86b) Thanks [@milosh86](https://github.com/milosh86)! - Implement Tenderly simulations for proposal actions

- [#754](https://github.com/aragon/app/pull/754) [`6f3b6e8`](https://github.com/aragon/app/commit/6f3b6e87d735ced17846ddbd2825b056c88b5a90) Thanks [@milosh86](https://github.com/milosh86)! - Add support for token voting 1.4

### Patch Changes

- [#765](https://github.com/aragon/app/pull/765) [`50079a0`](https://github.com/aragon/app/commit/50079a02740b99bccee602920beb5116879e8801) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Align page error internationalization pattern

- [#767](https://github.com/aragon/app/pull/767) [`34425b8`](https://github.com/aragon/app/commit/34425b8c8a67ebaed4e8c9d43d81eafb11696a57) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Implement unique enum ID for LockToVote dialog

- [#759](https://github.com/aragon/app/pull/759) [`19d9a09`](https://github.com/aragon/app/commit/19d9a090302ce176cc4983ac37aacaf9c47243e4) Thanks [@milosh86](https://github.com/milosh86)! - Strip all headers from RPC requests to prevent 413 errors

- [#763](https://github.com/aragon/app/pull/763) [`de9bc77`](https://github.com/aragon/app/commit/de9bc7751f625f56131317c6f80107d24a7e89ba) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Fix calculation for stage 'Expiration period' on process details

- [#769](https://github.com/aragon/app/pull/769) [`9820915`](https://github.com/aragon/app/commit/9820915e6a0d7bc4e3081e4d11b80e07c6eec760) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Fix isSupportReached utility for token-based plugins to handle support-threshold setting with decimals

- [#764](https://github.com/aragon/app/pull/764) [`5ee5042`](https://github.com/aragon/app/commit/5ee5042240d2e6a67491b9ecb826dfded54716f7) Thanks [@evanaronson](https://github.com/evanaronson)! - Add Lock To Vote plugin support for ZKsync and ZKsync Sepolia

## 1.10.0

### Minor Changes

- [#706](https://github.com/aragon/app/pull/706) [`facccf9`](https://github.com/aragon/app/commit/facccf93b678038768ca3287375c89a91ca2d3e1) Thanks [@cgero-eth](https://github.com/cgero-eth)! - Add support for `lock-to-vote` plugin

### Patch Changes

- [#760](https://github.com/aragon/app/pull/760) [`3f0f702`](https://github.com/aragon/app/commit/3f0f702ab900d5bf095e8cd30433659a03e9c038) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Update assets for Boundless DAO launch on mainnet

- [#752](https://github.com/aragon/app/pull/752) [`e345715`](https://github.com/aragon/app/commit/e345715e83546ca66297528034612fd9ba0a1ccc) Thanks [@milosh86](https://github.com/milosh86)! - Handle all nullish cases for `totalSupply` on token data lists

- [#762](https://github.com/aragon/app/pull/762) [`f649090`](https://github.com/aragon/app/commit/f6490901fd80ec8206fc39b0385b30a25b27bbe4) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Resolve @walletconnect packages on 2.21.7 release

- [#740](https://github.com/aragon/app/pull/740) [`0b4ed2a`](https://github.com/aragon/app/commit/0b4ed2ae87bafcd5eb1f38ebbd5e6cebec10e15f) Thanks [@milosh86](https://github.com/milosh86)! - Remove unused SETTINGS_GOVERNANCE_INFO plugin slot

- [#757](https://github.com/aragon/app/pull/757) [`0919c56`](https://github.com/aragon/app/commit/0919c568d31a7643e1abfafa98b158436f0c57f8) Thanks [@milosh86](https://github.com/milosh86)! - Remove unused slot component from lockToVote plugin

## 1.9.0

### Minor Changes

- [#727](https://github.com/aragon/app/pull/727) [`5a33552`](https://github.com/aragon/app/commit/5a335524695ad9daa6ef0c256a0a7c6e92fb0539) Thanks [@dependabot](https://github.com/apps/dependabot)! - Update minor and patch NPM dependencies

- [#716](https://github.com/aragon/app/pull/716) [`1694687`](https://github.com/aragon/app/commit/1694687ca52d54703e263269a8809e0049f4b150) Thanks [@cgero-eth](https://github.com/cgero-eth)! - Add support for campaigns with Merkle tree strategy and regulatory checks

- [#719](https://github.com/aragon/app/pull/719) [`d350e51`](https://github.com/aragon/app/commit/d350e51995da36a4e30428f4899d1034a4701c56) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump actions/cache to 4.2.4

- [#734](https://github.com/aragon/app/pull/734) [`b2d9703`](https://github.com/aragon/app/commit/b2d970381dbe9289436960f1b416a8102d889e8c) Thanks [@cgero-eth](https://github.com/cgero-eth)! - Display native transfer view for authorized transfer actions

- [#748](https://github.com/aragon/app/pull/748) [`ea475ad`](https://github.com/aragon/app/commit/ea475ad38d8e441890f9dbb1d2e28afd3bea4533) Thanks [@milosh86](https://github.com/milosh86)! - Remove the fiat value from DAO transactions list item

- [#730](https://github.com/aragon/app/pull/730) [`56060ee`](https://github.com/aragon/app/commit/56060ee36e9070d0cec6d97859fd949d090c533e) Thanks [@jjavieralv](https://github.com/jjavieralv)! - Rename repository from app-next to app

- [#718](https://github.com/aragon/app/pull/718) [`95662fe`](https://github.com/aragon/app/commit/95662fe6f47c986772d27761f81b53495d4e64b0) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump actions/download-artifact to v5

- [#750](https://github.com/aragon/app/pull/750) [`d86c692`](https://github.com/aragon/app/commit/d86c692963fa522b365b4fe698950c68156beb7b) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Update member details page 'Last Activity' for block number usage

- [#724](https://github.com/aragon/app/pull/724) [`c50be3f`](https://github.com/aragon/app/commit/c50be3f1daa8f0c8d989676ac9a5070c973ad382) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @sentry/nextjs to v10

- [#710](https://github.com/aragon/app/pull/710) [`2929212`](https://github.com/aragon/app/commit/29292123f219d1bb4eecf1041e09f947b13d2ded) Thanks [@dependabot](https://github.com/apps/dependabot)! - Update minor and patch NPM dependencies

- [#725](https://github.com/aragon/app/pull/725) [`b834d23`](https://github.com/aragon/app/commit/b834d232f7bc7365e77f302fd25855ea5d04a3bc) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump vercel to v46

- [#737](https://github.com/aragon/app/pull/737) [`fb06119`](https://github.com/aragon/app/commit/fb061198ebe7455481c46f641b0c583f05cb6f81) Thanks [@cgero-eth](https://github.com/cgero-eth)! - Update governance designer to support reusing existing bodies

- [#732](https://github.com/aragon/app/pull/732) [`c959a26`](https://github.com/aragon/app/commit/c959a26957525359e80ecd6c29b3b5a62ffdb647) Thanks [@cgero-eth](https://github.com/cgero-eth)! - Update governance designer and process page to support execute condition without function selectors

- [#726](https://github.com/aragon/app/pull/726) [`e71483a`](https://github.com/aragon/app/commit/e71483a7245af9d53f19e95b7a2c3dbb906cf0b1) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump 1password/load-secrets-action to v3

### Patch Changes

- [#721](https://github.com/aragon/app/pull/721) [`b9a6082`](https://github.com/aragon/app/commit/b9a6082d27fccc6158a8960d4d20acd41db611bd) Thanks [@milosh86](https://github.com/milosh86)! - Remove erroneous function selector details for native transfer actions

- [#720](https://github.com/aragon/app/pull/720) [`8f0790a`](https://github.com/aragon/app/commit/8f0790a360030ceb1d0fdf30cfc11cd5a0cabda3) Thanks [@evanaronson](https://github.com/evanaronson)! - Move call to action button on granular permission management step of proposal creation wizard below data list

- [#723](https://github.com/aragon/app/pull/723) [`5debf07`](https://github.com/aragon/app/commit/5debf078d215cc6275d891788e9b653815f0e57a) Thanks [@evanaronson](https://github.com/evanaronson)! - Force casing of proposal slugs to always show in uppercase

- [#738](https://github.com/aragon/app/pull/738) [`cd7500c`](https://github.com/aragon/app/commit/cd7500c946dc3f2a2abd444668288c94707b98d3) Thanks [@milosh86](https://github.com/milosh86)! - Rename `type` to `side` in transaction interface in `finance` module

## 1.8.0

### Minor Changes

- [#659](https://github.com/aragon/app/pull/659) [`6eb0257`](https://github.com/aragon/app/commit/6eb025717fe966d1a234470fcd22a05f4e62bbb7) Thanks [@evanaronson](https://github.com/evanaronson)! - Apply minor UI changes to the transfer basic action component and fix validation of AssetInput component

- [#679](https://github.com/aragon/app/pull/679) [`a79a660`](https://github.com/aragon/app/commit/a79a660cc0fa7b0237c99ed25f424c1508551c72) Thanks [@cgero-eth](https://github.com/cgero-eth)! - Update tabs handling to reflect state on URL search parameters

- [#677](https://github.com/aragon/app/pull/677) [`aa22d3a`](https://github.com/aragon/app/commit/aa22d3ab95f4965404f3b886fe680e2f43b77ef5) Thanks [@milosh86](https://github.com/milosh86)! - Implement proper merging of native and custom actions in the `ActionComposer`

- [#660](https://github.com/aragon/app/pull/660) [`cbc80cd`](https://github.com/aragon/app/commit/cbc80cd68a1c37940a5e9182d356879bbe389bb2) Thanks [@cgero-eth](https://github.com/cgero-eth)! - Support capital-distributor plugin and base claim experience

- [#669](https://github.com/aragon/app/pull/669) [`1906da8`](https://github.com/aragon/app/commit/1906da82c35bc52a55558325a01869f78cce74ad) Thanks [@dependabot](https://github.com/apps/dependabot)! - Update minor and patch NPM dependencies

- [#676](https://github.com/aragon/app/pull/676) [`693dfd0`](https://github.com/aragon/app/commit/693dfd0085a4bcaac8f434959a467336d159023c) Thanks [@dependabot](https://github.com/apps/dependabot)! - Update minor and patch NPM dependencies

- [#654](https://github.com/aragon/app/pull/654) [`439c190`](https://github.com/aragon/app/commit/439c190aad733d3c80605b06a13d0878953ef1c2) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Update addresses validation

- [#662](https://github.com/aragon/app/pull/662) [`ee8f1ad`](https://github.com/aragon/app/commit/ee8f1adce4955c035d2f1bd65e71308ad7c02341) Thanks [@shan8851](https://github.com/shan8851)! - Refactor governance designer flow to support read-only view

- [#702](https://github.com/aragon/app/pull/702) [`2115878`](https://github.com/aragon/app/commit/211587829429ec6392b7d889ebee72bb154ae780) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @eslint/plugin-kit from 0.3.1 to 0.3.4

- [#674](https://github.com/aragon/app/pull/674) [`9866f6c`](https://github.com/aragon/app/commit/9866f6c0b897657837166e4077f5e3381921cc83) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Update useMemberLocks params to use escrowAddress instead of pluginAddress

- [#703](https://github.com/aragon/app/pull/703) [`8183696`](https://github.com/aragon/app/commit/8183696be3b14b54679c811c0df667b2f6381dcf) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump linkifyjs from 4.3.1 to 4.3.2

- [#667](https://github.com/aragon/app/pull/667) [`fc71493`](https://github.com/aragon/app/commit/fc71493a8dd813b8661ef4c9c3736a5f726e02f9) Thanks [@evanaronson](https://github.com/evanaronson)! - Add token name and symbol fallback to fix an issue where form validation would block token importing

- [#677](https://github.com/aragon/app/pull/677) [`aa22d3a`](https://github.com/aragon/app/commit/aa22d3ab95f4965404f3b886fe680e2f43b77ef5) Thanks [@milosh86](https://github.com/milosh86)! - Add `excludeActionTypes` prop to `ActionComposer` to filter out specific action types

- [#658](https://github.com/aragon/app/pull/658) [`214b242`](https://github.com/aragon/app/commit/214b2426dab3bf8524e219d960dd0b27c07ac53e) Thanks [@dependabot](https://github.com/apps/dependabot)! - Update minor and patch NPM dependencies

- [#691](https://github.com/aragon/app/pull/691) [`1f1e82e`](https://github.com/aragon/app/commit/1f1e82e362aa547f6c9b49e74d7ad2333eb4c975) Thanks [@shan8851](https://github.com/shan8851)! - Add restriction to remove admin to processes with full execute

- [#684](https://github.com/aragon/app/pull/684) [`b396783`](https://github.com/aragon/app/commit/b3967831b2a6c0c3c76b4931d950763d7068a82a) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @eslint/plugin-kit to 0.3.3

- [#693](https://github.com/aragon/app/pull/693) [`af629a3`](https://github.com/aragon/app/commit/af629a3ae2fcbc5de42eb29059cd9249d2208719) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Display authorized actions on process pages

- [#711](https://github.com/aragon/app/pull/711) [`8ac04ff`](https://github.com/aragon/app/commit/8ac04ff66e4b5a90fe7914d2ed65d7a4541c43c0) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Fix crash on settings DAO page when all plugins have been uninstalled

- [#672](https://github.com/aragon/app/pull/672) [`1febb73`](https://github.com/aragon/app/commit/1febb730fb2b9752f2d7368fcf33ae286981d0e2) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Update Collapsible component for collapsedLines prop change

- [#681](https://github.com/aragon/app/pull/681) [`2d62015`](https://github.com/aragon/app/commit/2d6201555fa2b37ebf934c5f7a3773dda07fa064) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Implement ProcessDetails page with read-only Process form components

- [#683](https://github.com/aragon/app/pull/683) [`bc9be7d`](https://github.com/aragon/app/commit/bc9be7d4a3162aacd0cafed8751559861f317203) Thanks [@cgero-eth](https://github.com/cgero-eth)! - Display governance processes on settings page

- [#686](https://github.com/aragon/app/pull/686) [`c165d6e`](https://github.com/aragon/app/commit/c165d6eda5a0080455c8ffbfc3197eadfd747c20) Thanks [@shan8851](https://github.com/shan8851)! - Implement permission granting to a governance process

- [#714](https://github.com/aragon/app/pull/714) [`a8f3487`](https://github.com/aragon/app/commit/a8f34878fb79ce799acefe8fd9a6b32ca47a4e77) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Remove delegationCount from app experience

- [#670](https://github.com/aragon/app/pull/670) [`6830e95`](https://github.com/aragon/app/commit/6830e95ee4b432260ba564cc0a306f55b886d55a) Thanks [@milosh86](https://github.com/milosh86)! - Update action composer to merge native and custom actions

- [#661](https://github.com/aragon/app/pull/661) [`7dc9260`](https://github.com/aragon/app/commit/7dc9260c59f2ef47764031264550d7e7717c2ad4) Thanks [@cgero-eth](https://github.com/cgero-eth)! - Update DAO creation transaction dialog to wait for the admin plugin to be indexed

- [#698](https://github.com/aragon/app/pull/698) [`894ea8e`](https://github.com/aragon/app/commit/894ea8ec8d6f567c2cd2606f5b7f05f9a4f3be30) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Implement LockToVote plugin setup

- [#688](https://github.com/aragon/app/pull/688) [`cd369cb`](https://github.com/aragon/app/commit/cd369cb404e8e3a1aff4f7dc245adbd775c5d5b9) Thanks [@dependabot](https://github.com/apps/dependabot)! - Update minor and patch NPM dependencies

- [#665](https://github.com/aragon/app/pull/665) [`10d1331`](https://github.com/aragon/app/commit/10d133175e54e7d9c4468f83f2a5b8353594a8f1) Thanks [@evanaronson](https://github.com/evanaronson)! - Fixed an issue where non-mainnet DAOs with a subname but no ENS were crashing the app

- [#699](https://github.com/aragon/app/pull/699) [`e60afea`](https://github.com/aragon/app/commit/e60afea5557877725d637b0578254cd37512a67e) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump cross-env to v10

### Patch Changes

- [#715](https://github.com/aragon/app/pull/715) [`68080f1`](https://github.com/aragon/app/commit/68080f1bbcdeb786354e8177a1bdcca9a19c5abd) Thanks [@milosh86](https://github.com/milosh86)! - Refactor function selector util to make it reusable across the app

- [#708](https://github.com/aragon/app/pull/708) [`9a89b99`](https://github.com/aragon/app/commit/9a89b99dbf6b86b117a63378defc731198895c8c) Thanks [@milosh86](https://github.com/milosh86)! - Introduce Turbopack into dev build to improve HMR speed

- [#695](https://github.com/aragon/app/pull/695) [`d176bac`](https://github.com/aragon/app/commit/d176bac95ad3702371a4e931abbe71408d347d4f) Thanks [@milosh86](https://github.com/milosh86)! - Fix allowed actions switch init logic in `ActionComposer`

- [#695](https://github.com/aragon/app/pull/695) [`d176bac`](https://github.com/aragon/app/commit/d176bac95ad3702371a4e931abbe71408d347d4f) Thanks [@milosh86](https://github.com/milosh86)! - Set maximum page size for `useAllowedActions` hook in `ActionComposer`

- [#694](https://github.com/aragon/app/pull/694) [`60e2798`](https://github.com/aragon/app/commit/60e2798a938b27db4f92760e649e5c26bd25f412) Thanks [@shan8851](https://github.com/shan8851)! - Fix transaction for building execute conditions and add validation to selectors field

- [#697](https://github.com/aragon/app/pull/697) [`f5fbbd0`](https://github.com/aragon/app/commit/f5fbbd0eea185b2b5f7cbb33ab2b762a29a0936f) Thanks [@cgero-eth](https://github.com/cgero-eth)! - Fix formatting of min participation setting value for token-voting plugin

- [#678](https://github.com/aragon/app/pull/678) [`a0bb3bd`](https://github.com/aragon/app/commit/a0bb3bdb2b1de7ec2207171b847c7452f955801e) Thanks [@milosh86](https://github.com/milosh86)! - Refactor ActionComposer into shared, reusable component

- [#695](https://github.com/aragon/app/pull/695) [`d176bac`](https://github.com/aragon/app/commit/d176bac95ad3702371a4e931abbe71408d347d4f) Thanks [@milosh86](https://github.com/milosh86)! - Fix `getAllowedActionItems` in `ActionComposer` to properly handle native items from all plugins

- [#664](https://github.com/aragon/app/pull/664) [`6517943`](https://github.com/aragon/app/commit/651794377affb3c3b09a5e7c197051d2cb1efb87) Thanks [@shan8851](https://github.com/shan8851)! - Fix manage admins flow by adding new max page size param

- [#713](https://github.com/aragon/app/pull/713) [`277dbf7`](https://github.com/aragon/app/commit/277dbf76d9c43ad81cdeacd608da0af75799e544) Thanks [@milosh86](https://github.com/milosh86)! - Add missing condition factory addresses

- [#685](https://github.com/aragon/app/pull/685) [`bff98d7`](https://github.com/aragon/app/commit/bff98d7a3e385201affd295d09e341d0f5dc5155) Thanks [@milosh86](https://github.com/milosh86)! - Update `ActionComposer` to show by default only actions that process has permissions to do

- [#689](https://github.com/aragon/app/pull/689) [`2d4b8c0`](https://github.com/aragon/app/commit/2d4b8c010e3e27cbb3fda430f994acb3fefeeaff) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Correctly handle decimal values for `minParticipation` setting on token-voting plugin

- [#682](https://github.com/aragon/app/pull/682) [`10cb0ba`](https://github.com/aragon/app/commit/10cb0baf19fab4ec57c53eaa8ba112756df77ae4) Thanks [@milosh86](https://github.com/milosh86)! - Wrap generateMetadata utils in try-catch to properly log Sentry errors

- [#696](https://github.com/aragon/app/pull/696) [`c6904d6`](https://github.com/aragon/app/commit/c6904d6bd72be669450767bfb78a8afabcb05d54) Thanks [@shan8851](https://github.com/shan8851)! - Fix transaction data for deploying execute condition with selectors to match what is expected on the smart contract

- [#687](https://github.com/aragon/app/pull/687) [`9032e22`](https://github.com/aragon/app/commit/9032e22fa749ea63dbdfb8dc04a419f8fd1d0709) Thanks [@cgero-eth](https://github.com/cgero-eth)! - Update values of tab IDs to lowercase for better URL consistency

- [#675](https://github.com/aragon/app/pull/675) [`1491370`](https://github.com/aragon/app/commit/1491370fbc1830c6031236c0c2c0c8a50118baf8) Thanks [@milosh86](https://github.com/milosh86)! - Refactor plugin system to prefer interfaceType over subdomain

- [#715](https://github.com/aragon/app/pull/715) [`68080f1`](https://github.com/aragon/app/commit/68080f1bbcdeb786354e8177a1bdcca9a19c5abd) Thanks [@milosh86](https://github.com/milosh86)! - Fix invalid duplicate action validation on actions from imported contract

## 1.7.0

### Minor Changes

- [#648](https://github.com/aragon/app/pull/648) [`7ceabfe`](https://github.com/aragon/app/commit/7ceabfe78d598daefed746c9fc9378e1bcf83bbc) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump `vercel` to v44

- [#617](https://github.com/aragon/app/pull/617) [`69cba92`](https://github.com/aragon/app/commit/69cba920466cd8a5a39fb804e7f17fc4edac8897) Thanks [@shan8851](https://github.com/shan8851)! - Add VE-locks support to token-member panel

- [#647](https://github.com/aragon/app/pull/647) [`628f124`](https://github.com/aragon/app/commit/628f1241cc3b97cfa8946a044f57ec93d0eae5cc) Thanks [@dependabot](https://github.com/apps/dependabot)! - Update minor and patch NPM dependencies

- [#652](https://github.com/aragon/app/pull/652) [`0c39864`](https://github.com/aragon/app/commit/0c39864816aae4473fe11ea813d29939922ee2f6) Thanks [@shan8851](https://github.com/shan8851)! - Update all backend endpoints to v2 and enforce daoId or network and pluginAddress params

- [#644](https://github.com/aragon/app/pull/644) [`fbc361e`](https://github.com/aragon/app/commit/fbc361e9cce00917332c3d2f610c8e0e9391499a) Thanks [@shan8851](https://github.com/shan8851)! - Implement versioning for Aragon backend endpoints

- [#653](https://github.com/aragon/app/pull/653) [`9c8f1f1`](https://github.com/aragon/app/commit/9c8f1f18c9edfcb54b153ff6adf790d579d4e28a) Thanks [@evanaronson](https://github.com/evanaronson)! - Update strings across app to adhere to style guide

- [#646](https://github.com/aragon/app/pull/646) [`fc99fa1`](https://github.com/aragon/app/commit/fc99fa1cea5c6c61c4a5ef82d5e2e368735ddacf) Thanks [@shan8851](https://github.com/shan8851)! - Add direct RPC calls for checking voting permissions and remove redundant backend endpoint

- [#651](https://github.com/aragon/app/pull/651) [`8158a61`](https://github.com/aragon/app/commit/8158a6157d145509458a427402b81d91807b9dad) Thanks [@jjavieralv](https://github.com/jjavieralv)! - Update release workflow to sign arabot commit

- [#641](https://github.com/aragon/app/pull/641) [`c1584b7`](https://github.com/aragon/app/commit/c1584b768c27ca63f65de13d9fcba40b1c85dc8e) Thanks [@milosh86](https://github.com/milosh86)! - Implement form validation improvements on TokenVoting setup wizard

- [#649](https://github.com/aragon/app/pull/649) [`23dd5de`](https://github.com/aragon/app/commit/23dd5dea154aa1bf24192ac5e964e33d476a2be4) Thanks [@cgero-eth](https://github.com/cgero-eth)! - Add support for Chiliz network

- [#636](https://github.com/aragon/app/pull/636) [`8036f00`](https://github.com/aragon/app/commit/8036f005f183d559e67ac3bad1eb937359df4791) Thanks [@dependabot](https://github.com/apps/dependabot)! - Update minor and patch NPM dependencies

- [#645](https://github.com/aragon/app/pull/645) [`72d9435`](https://github.com/aragon/app/commit/72d94355a5ec76aadd28ef40d10d916c53b38aa3) Thanks [@cgero-eth](https://github.com/cgero-eth)! - Add support for custom plugin and DAO pages

- [#650](https://github.com/aragon/app/pull/650) [`19f8103`](https://github.com/aragon/app/commit/19f81034bafa320b8b2fd8d51bf63dcb7d475674) Thanks [@shan8851](https://github.com/shan8851)! - Remove legacy app button

### Patch Changes

- [#638](https://github.com/aragon/app/pull/638) [`b641def`](https://github.com/aragon/app/commit/b641def7fe40d0db998b8256218f5868301a4103) Thanks [@milosh86](https://github.com/milosh86)! - Add `networks` query param to `daoListByMemberParams` to prevent unknown DAO issues

- [#637](https://github.com/aragon/app/pull/637) [`44190a4`](https://github.com/aragon/app/commit/44190a4576948525278cfb07fbdc8a5358b13afb) Thanks [@cgero-eth](https://github.com/cgero-eth)! - Correctly display native transfer actions on proposal page

- [#635](https://github.com/aragon/app/pull/635) [`ad6c063`](https://github.com/aragon/app/commit/ad6c06315dd9a17ed33c57decbb0559c6be8627d) Thanks [@cgero-eth](https://github.com/cgero-eth)! - Fix crash on Explore page on wallet-connect user disconnect

- [#639](https://github.com/aragon/app/pull/639) [`b3cdb19`](https://github.com/aragon/app/commit/b3cdb19488aa22caddffb23877ee4a00c6d46c84) Thanks [@shan8851](https://github.com/shan8851)! - Implement UX and form validation improvements on governance designer flow

- [#656](https://github.com/aragon/app/pull/656) [`3dcec7e`](https://github.com/aragon/app/commit/3dcec7eae8b0ca149474a490d832c8700655d898) Thanks [@evanaronson](https://github.com/evanaronson)! - Update the logo for the Optimism chain.

- [#642](https://github.com/aragon/app/pull/642) [`dee94d5`](https://github.com/aragon/app/commit/dee94d5af1194f53555831a4d56580f59adfb482) Thanks [@evanaronson](https://github.com/evanaronson)! - Fix style and formatting inconsistencies in the body overview of the voting terminal

## 1.6.0

### Minor Changes

- [#615](https://github.com/aragon/app/pull/615) [`81c9193`](https://github.com/aragon/app/commit/81c91936b7a76e3156d982ba2c660cf84deac1de) Thanks [@cgero-eth](https://github.com/cgero-eth)! - Implement "all" proposals tab on DAO proposals page

- [#620](https://github.com/aragon/app/pull/620) [`6c14e18`](https://github.com/aragon/app/commit/6c14e182b0edaed67067042a5ad5faa25698ef44) Thanks [@dependabot](https://github.com/apps/dependabot)! - Update minor and patch NPM dependencies

- [#601](https://github.com/aragon/app/pull/601) [`bb4bd7a`](https://github.com/aragon/app/commit/bb4bd7a70210f5283946cb89a7b4fa11bc81441a) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Implement custom dashboard page header for Boundless DAO

- [#630](https://github.com/aragon/app/pull/630) [`620c865`](https://github.com/aragon/app/commit/620c8656a2067e425103844919d8486174185448) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump vercel to 43.2.0

- [#619](https://github.com/aragon/app/pull/619) [`5beca0a`](https://github.com/aragon/app/commit/5beca0a0de299b11658c3132667f9dd565e803b7) Thanks [@evanaronson](https://github.com/evanaronson)! - Display token with copy button on members settings

- [#621](https://github.com/aragon/app/pull/621) [`675f1b7`](https://github.com/aragon/app/commit/675f1b73e45a21555bac3dcb8e4dc6cea421bc2e) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump `brace-expansion` to 1.1.12

- [#629](https://github.com/aragon/app/pull/629) [`b2c0094`](https://github.com/aragon/app/commit/b2c0094b2f3afe9721a130a702164adc5f832b52) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @types/node to v24

- [#623](https://github.com/aragon/app/pull/623) [`76f0fa8`](https://github.com/aragon/app/commit/76f0fa88acec3dc18d185a7dc0400598b13e0746) Thanks [@milosh86](https://github.com/milosh86)! - Add support for Corn network

- [#626](https://github.com/aragon/app/pull/626) [`0724e18`](https://github.com/aragon/app/commit/0724e1899f207d2ea73603b60220568d0ec1fe5b) Thanks [@dependabot](https://github.com/apps/dependabot)! - Update jest to v30

- [#614](https://github.com/aragon/app/pull/614) [`988584d`](https://github.com/aragon/app/commit/988584d329d91639582fef5da93757da0d88b89e) Thanks [@dependabot](https://github.com/apps/dependabot)! - Update minor and patch NPM dependencies

- [#631](https://github.com/aragon/app/pull/631) [`8b4e2a2`](https://github.com/aragon/app/commit/8b4e2a2b6cf7b4e36cd436d9ded501baad4fd23f) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump softprops/action-gh-release to 2.3.2

### Patch Changes

- [#625](https://github.com/aragon/app/pull/625) [`9ead3e6`](https://github.com/aragon/app/commit/9ead3e6b5bbd81fa72b25983a49df32dcb6637c0) Thanks [@evanaronson](https://github.com/evanaronson)! - Fix order of proposals on member pages

- [#624](https://github.com/aragon/app/pull/624) [`ef92185`](https://github.com/aragon/app/commit/ef9218515d93e61472fa4bdb8da04f6a6371af55) Thanks [@cgero-eth](https://github.com/cgero-eth)! - Fix token validation to block wizard when address is not a valid token

- [#618](https://github.com/aragon/app/pull/618) [`aef1bae`](https://github.com/aragon/app/commit/aef1baeb650850e5dbe0d20d042372460d1c2dce) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Correctly display proposals slug, hide proposals created on uninstalled plugins

- [#607](https://github.com/aragon/app/pull/607) [`ab2b7d5`](https://github.com/aragon/app/commit/ab2b7d5cde137fba83e4332a840d95b74dff2057) Thanks [@evanaronson](https://github.com/evanaronson)! - Fix governance token checks for ERC20 compatibility

## 1.5.0

### Minor Changes

- [#598](https://github.com/aragon/app/pull/598) [`b674a31`](https://github.com/aragon/app/commit/b674a31d5d5e859430757f887c8ab269d84aa461) Thanks [@dependabot](https://github.com/apps/dependabot)! - Update minor and patch NPM dependencies

- [#589](https://github.com/aragon/app/pull/589) [`132fb1d`](https://github.com/aragon/app/commit/132fb1dcf513e2c7f1e697d073e83fd6e785a36b) Thanks [@dependabot](https://github.com/apps/dependabot)! - Update minor and patch NPM dependencies

- [#592](https://github.com/aragon/app/pull/592) [`38a793f`](https://github.com/aragon/app/commit/38a793f43b7f7a80c0435ae806f9c2677d51c1e5) Thanks [@milosh86](https://github.com/milosh86)! - Add support for Optimism network

- [#595](https://github.com/aragon/app/pull/595) [`ce51275`](https://github.com/aragon/app/commit/ce512756a222905777e9f25fcb545fbcf8f54a96) Thanks [@cgero-eth](https://github.com/cgero-eth)! - Use /can-create-proposal endpoint to check user proposal-creation permission

- [#522](https://github.com/aragon/app/pull/522) [`e65598e`](https://github.com/aragon/app/commit/e65598e725d12eb8cbc333e458e9b8b33827f077) Thanks [@cgero-eth](https://github.com/cgero-eth)! - Implement quick copy with `Clipboard` component

- [#599](https://github.com/aragon/app/pull/599) [`9cc4c5a`](https://github.com/aragon/app/commit/9cc4c5a8d26a50fb178896bf90f5557218d14de7) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump vercel to v42

- [#608](https://github.com/aragon/app/pull/608) [`ddfbd7a`](https://github.com/aragon/app/commit/ddfbd7a85ff53b405e706d7b9cbbe083f875f9c4) Thanks [@evanaronson](https://github.com/evanaronson)! - Enable feature to upgrade OSx smart contracts on production and staging environments

- [#522](https://github.com/aragon/app/pull/522) [`e65598e`](https://github.com/aragon/app/commit/e65598e725d12eb8cbc333e458e9b8b33827f077) Thanks [@cgero-eth](https://github.com/cgero-eth)! - Improve veto communications in voting terminal and vote dialog

- [#522](https://github.com/aragon/app/pull/522) [`e65598e`](https://github.com/aragon/app/commit/e65598e725d12eb8cbc333e458e9b8b33827f077) Thanks [@cgero-eth](https://github.com/cgero-eth)! - Display plugin info on settings tab of voting terminal

- [#597](https://github.com/aragon/app/pull/597) [`8c2e7dd`](https://github.com/aragon/app/commit/8c2e7dd765faeb43c7d3924858ab40b0365e7582) Thanks [@evanaronson](https://github.com/evanaronson)! - Fix casing issue on a string on the voting guard

- [#522](https://github.com/aragon/app/pull/522) [`e65598e`](https://github.com/aragon/app/commit/e65598e725d12eb8cbc333e458e9b8b33827f077) Thanks [@cgero-eth](https://github.com/cgero-eth)! - Update style and layout of navigation on DAO pages

- [#522](https://github.com/aragon/app/pull/522) [`e65598e`](https://github.com/aragon/app/commit/e65598e725d12eb8cbc333e458e9b8b33827f077) Thanks [@cgero-eth](https://github.com/cgero-eth)! - Migrate Tailwind CSS library to v4

- [#587](https://github.com/aragon/app/pull/587) [`40644bd`](https://github.com/aragon/app/commit/40644bd135e068a1f5ea54ffae7b0f864807ad82) Thanks [@evanaronson](https://github.com/evanaronson)! - Set "Early Stage Advance" as the default setting in the Governance Designer

### Patch Changes

- [#522](https://github.com/aragon/app/pull/522) [`e65598e`](https://github.com/aragon/app/commit/e65598e725d12eb8cbc333e458e9b8b33827f077) Thanks [@cgero-eth](https://github.com/cgero-eth)! - Update SPP utilities to correctly handle optimistic stages

- [#522](https://github.com/aragon/app/pull/522) [`e65598e`](https://github.com/aragon/app/commit/e65598e725d12eb8cbc333e458e9b8b33827f077) Thanks [@cgero-eth](https://github.com/cgero-eth)! - Fix crash on Explore page on user disconnect

## 1.4.0

### Minor Changes

- [#551](https://github.com/aragon/app/pull/551) [`0212491`](https://github.com/aragon/app/commit/0212491da541561fbcda7b0714c827c0efe270dc) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump lint-staged to v16

- [#543](https://github.com/aragon/app/pull/543) [`f54ea0a`](https://github.com/aragon/app/commit/f54ea0ab3138c1e10547527141d6f377d59b2f89) Thanks [@cgero-eth](https://github.com/cgero-eth)! - Implement flow for updating DAO smart contracts (only enabled on non production environments)

- [#549](https://github.com/aragon/app/pull/549) [`373102e`](https://github.com/aragon/app/commit/373102e75fc80a7dba6cd848e4563584cde13737) Thanks [@dependabot](https://github.com/apps/dependabot)! - Update minor and patch NPM dependencies

- [#545](https://github.com/aragon/app/pull/545) [`c3e4d26`](https://github.com/aragon/app/commit/c3e4d26e5c7fb4595632be142f50e4afb56c96d7) Thanks [@milosh86](https://github.com/milosh86)! - Add support for ENS in DAO urls

- [#542](https://github.com/aragon/app/pull/542) [`e40a5f5`](https://github.com/aragon/app/commit/e40a5f55d8be82df1cd3a3f78daac1485a7f8cbe) Thanks [@dependabot](https://github.com/apps/dependabot)! - Update minor and patch NPM dependencies

### Patch Changes

- [#553](https://github.com/aragon/app/pull/553) [`e33baa7`](https://github.com/aragon/app/commit/e33baa7719291f7d7d136a45203c6116d6c76c8d) Thanks [@shan8851](https://github.com/shan8851)! - Refactor plugins directory to improve DX for complex slot components as app complexity grows, update documentation accordingly

- [#585](https://github.com/aragon/app/pull/585) [`61cb6a8`](https://github.com/aragon/app/commit/61cb6a8a8bdad77dcefeea1b954673a292098d8b) Thanks [@milosh86](https://github.com/milosh86)! - Fix calling get-dao-by-ens API to use full ENS name

- [#548](https://github.com/aragon/app/pull/548) [`83b3310`](https://github.com/aragon/app/commit/83b3310fc4df6bad9d8fbe7c3ec600795aafa407) Thanks [@shan8851](https://github.com/shan8851)! - Update to new simplified proposals endpoint and introduce new getProposalActions endpoint and usage throughout the app

- [#537](https://github.com/aragon/app/pull/537) [`43720fe`](https://github.com/aragon/app/commit/43720fedecc9395ee6fa2847825d1d38577d5408) Thanks [@cgero-eth](https://github.com/cgero-eth)! - Update release workflow to retrieve secrets from 1Password

- [#546](https://github.com/aragon/app/pull/546) [`c92fc7b`](https://github.com/aragon/app/commit/c92fc7b373b99d3242562f30c80ee5af905230f2) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Implement branded external bodies on ProposalVoting, support loading state decoding ProposlActions

- [#554](https://github.com/aragon/app/pull/554) [`92fd154`](https://github.com/aragon/app/commit/92fd154336398c0e9bdd7193b59c5328c3a2edf0) Thanks [@evanaronson](https://github.com/evanaronson)! - Update strings and resolve typos throughout the app

- [#552](https://github.com/aragon/app/pull/552) [`a2ab827`](https://github.com/aragon/app/commit/a2ab827d01e4f765b09431224787398c943002d5) Thanks [@milosh86](https://github.com/milosh86)! - Fix test warnings and create process link

## 1.3.0

### Minor Changes

- [#528](https://github.com/aragon/app/pull/528) [`62e9b1f`](https://github.com/aragon/app/commit/62e9b1f8bf655f4b923c786d69c975f89503208d) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Display links to block explorer on external body setup

- [#523](https://github.com/aragon/app/pull/523) [`5b2e14a`](https://github.com/aragon/app/commit/5b2e14a0ff07d6732798f4eaed31fb5e515f2e9c) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump actions/download-artifact to 4.3.0

- [#495](https://github.com/aragon/app/pull/495) [`d9c0cd5`](https://github.com/aragon/app/commit/d9c0cd556bec8a8153b5f24ae57036c3ef92b5e3) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Implement debug panel

- [#509](https://github.com/aragon/app/pull/509) [`ced4fa0`](https://github.com/aragon/app/commit/ced4fa08c0c622b637c715a41e7d265b082a317c) Thanks [@cgero-eth](https://github.com/cgero-eth)! - Hide testnet DAOs from all-daos list on explore page

- [#506](https://github.com/aragon/app/pull/506) [`25f4f92`](https://github.com/aragon/app/commit/25f4f9256eb0e080e49edaa361bc4090bedf39b4) Thanks [@cgero-eth](https://github.com/cgero-eth)! - Update Governance Designer and Voting Terminal to support external addresses

- [#524](https://github.com/aragon/app/pull/524) [`ada13c8`](https://github.com/aragon/app/commit/ada13c817d14250e72f866a814ce6720f77d2d13) Thanks [@dependabot](https://github.com/apps/dependabot)! - Update minor and patch NPM dependencies

- [#518](https://github.com/aragon/app/pull/518) [`86c37de`](https://github.com/aragon/app/commit/86c37de11c446f7a1457c02c859a742fda56e9bb) Thanks [@shan8851](https://github.com/shan8851)! - Use universal proposal status utility for token and multisig plugins

- [#503](https://github.com/aragon/app/pull/503) [`9fbad8f`](https://github.com/aragon/app/commit/9fbad8fbbce01d0e9baf23f769f23799e6da43cf) Thanks [@dependabot](https://github.com/apps/dependabot)! - Update minor and patch NPM dependencies

- [#513](https://github.com/aragon/app/pull/513) [`2ddb6d3`](https://github.com/aragon/app/commit/2ddb6d3568980ee407840d059c437a0ec189d944) Thanks [@shan8851](https://github.com/shan8851)! - Add ens subdomain to dao creation on mainnet

- [#527](https://github.com/aragon/app/pull/527) [`2dd614a`](https://github.com/aragon/app/commit/2dd614abcd8a2d9738e5959e4f504f1d706adb7a) Thanks [@evanaronson](https://github.com/evanaronson)! - Change demo DAO header from Aragon X to the Aragon demo DAO

- [#514](https://github.com/aragon/app/pull/514) [`81e9251`](https://github.com/aragon/app/commit/81e925125fc9fa626a2bd560f8398a51ad9ea146) Thanks [@cgero-eth](https://github.com/cgero-eth)! - Implement proxy function for backend requests

- [#505](https://github.com/aragon/app/pull/505) [`4be4893`](https://github.com/aragon/app/commit/4be4893e66f7617e116361a8969dbc607cd4f5c0) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump softprops/action-gh-release to 2.2.2

- [#492](https://github.com/aragon/app/pull/492) [`73f7080`](https://github.com/aragon/app/commit/73f7080432457e358b3678fb02d4b5c466e763eb) Thanks [@dependabot](https://github.com/apps/dependabot)! - Update minor and patch NPM dependencies

- [#489](https://github.com/aragon/app/pull/489) [`8aab0cf`](https://github.com/aragon/app/commit/8aab0cf8355a3a4de708f2dd84da07f7da9f977e) Thanks [@milosh86](https://github.com/milosh86)! - Implement new process creation flow via an existing process

### Patch Changes

- [#490](https://github.com/aragon/app/pull/490) [`17a570a`](https://github.com/aragon/app/commit/17a570a9ee25fe98b7187bd8d181138355647a96) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Increase query params for min dimensions on IPFS asset fetching

- [#529](https://github.com/aragon/app/pull/529) [`e44c680`](https://github.com/aragon/app/commit/e44c68063a856dff1f185694cd8db535d1367a5d) Thanks [@shan8851](https://github.com/shan8851)! - Fix validation on ens subdomain during DAO creation flow to stop failed transactions

- [#510](https://github.com/aragon/app/pull/510) [`019aeea`](https://github.com/aragon/app/commit/019aeeac07753e308553877972fd5791f90528dc) Thanks [@shan8851](https://github.com/shan8851)! - Update create DAO form to place Sepolia as first item and add help text recommending Sepolia for first time use

- [#498](https://github.com/aragon/app/pull/498) [`b6ec741`](https://github.com/aragon/app/commit/b6ec7416865ccb90e1ff0412dc0b02b42f392853) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Fix sizes of AdminManage and AdminUninstall dialogs

- [#491](https://github.com/aragon/app/pull/491) [`c8cd33b`](https://github.com/aragon/app/commit/c8cd33b1184d16f4e05c8bcc1f7b499429f0ccbc) Thanks [@shan8851](https://github.com/shan8851)! - Adjust CSP to allow for vercel comments outside of production

- [#531](https://github.com/aragon/app/pull/531) [`873c0b5`](https://github.com/aragon/app/commit/873c0b5cc24823f88e43b4e223f64e24866dbd06) Thanks [@milosh86](https://github.com/milosh86)! - Fix validation bug when creating simple governance processes

- [#532](https://github.com/aragon/app/pull/532) [`24d49b1`](https://github.com/aragon/app/commit/24d49b14f3b6cde0970cb5697344a56a1371be73) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump base-x from 5.0.0 to 5.0.1

- [#528](https://github.com/aragon/app/pull/528) [`62e9b1f`](https://github.com/aragon/app/commit/62e9b1f8bf655f4b923c786d69c975f89503208d) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Fix ENS resolution on DAO members page

- [#538](https://github.com/aragon/app/pull/538) [`6cff6b9`](https://github.com/aragon/app/commit/6cff6b9bf49b76fde6c532bea90cf22685699488) Thanks [@evanaronson](https://github.com/evanaronson)! - Update strings across app to adhere to style guide

- [#511](https://github.com/aragon/app/pull/511) [`9fdce56`](https://github.com/aragon/app/commit/9fdce560b3e2ffe45150a37c21b76c713001937f) Thanks [@milosh86](https://github.com/milosh86)! - Fix referential stability issue with useRouter

- [#496](https://github.com/aragon/app/pull/496) [`d281ddb`](https://github.com/aragon/app/commit/d281ddb38f5bd1ca71cbe4e5670929d5bba04ff2) Thanks [@evanaronson](https://github.com/evanaronson)! - Update strings across app to adhere to style guide

- [#497](https://github.com/aragon/app/pull/497) [`8536fd3`](https://github.com/aragon/app/commit/8536fd352a300084b40dce1f4fe191f3ff440eca) Thanks [@milosh86](https://github.com/milosh86)! - Add permission check to process creation flow via new useProposalPermissionCheckGuard hook

- [#533](https://github.com/aragon/app/pull/533) [`8a69dd8`](https://github.com/aragon/app/commit/8a69dd8ee38470a1072f66985f639a7ebb36514f) Thanks [@cgero-eth](https://github.com/cgero-eth)! - Update backend URL on all environments

- [#525](https://github.com/aragon/app/pull/525) [`6724f78`](https://github.com/aragon/app/commit/6724f7876675bcf53b0f4dd695a9d02ce4367ea0) Thanks [@milosh86](https://github.com/milosh86)! - Update member DAOs sorting to be sorted by the blockTimestamp

- [#526](https://github.com/aragon/app/pull/526) [`8a38815`](https://github.com/aragon/app/commit/8a38815e32e4345229ad38535f85e2c35faed7eb) Thanks [@shan8851](https://github.com/shan8851)! - Implement shared GovernanceBodyInfo component and use on the process creation flow

- [#535](https://github.com/aragon/app/pull/535) [`75e0d68`](https://github.com/aragon/app/commit/75e0d683da3bc5552e3b270873397d6b4665cb02) Thanks [@shan8851](https://github.com/shan8851)! - Fix labels and help text on the create new token flow

- [#499](https://github.com/aragon/app/pull/499) [`76accf0`](https://github.com/aragon/app/commit/76accf0b9fc3a0c9068466ddabc31c81f7770bf1) Thanks [@milosh86](https://github.com/milosh86)! - Update new process proposal labels and dialogs order

## 1.2.0

### Minor Changes

- [#493](https://github.com/aragon/app/pull/493) [`20dc0e9`](https://github.com/aragon/app/commit/20dc0e9668d5dcad39c7e600ee0862f896af8dd2) Thanks [@cgero-eth](https://github.com/cgero-eth)! - Add beta support for Peaq network

- [#475](https://github.com/aragon/app/pull/475) [`1bdff2f`](https://github.com/aragon/app/commit/1bdff2f4e393d78f6b33e582fa27991de992fc62) Thanks [@cgero-eth](https://github.com/cgero-eth)! - Batch multiple plugin preparation transactions into one using the global executor

- [#484](https://github.com/aragon/app/pull/484) [`7b5c204`](https://github.com/aragon/app/commit/7b5c204373e9554ecdbb9e43429e4b193e2ecf3b) Thanks [@shan8851](https://github.com/shan8851)! - Refactor publish proposal, remove publishProcess and manageAdminsDialog and use publish proposal instead

- [#480](https://github.com/aragon/app/pull/480) [`d3e1bde`](https://github.com/aragon/app/commit/d3e1bde2adc5c41f53f0ad69289b073f4dcc96b3) Thanks [@dependabot](https://github.com/apps/dependabot)! - Update minor and patch NPM dependencies

- [#435](https://github.com/aragon/app/pull/435) [`2fa3666`](https://github.com/aragon/app/commit/2fa36660f967a6692a34978d8233516b40f4325e) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Add indexing step to transaction dialog

### Patch Changes

- [#486](https://github.com/aragon/app/pull/486) [`71b4fe9`](https://github.com/aragon/app/commit/71b4fe998ecb6db93b07062112da6bfaa24c7c42) Thanks [@shan8851](https://github.com/shan8851)! - Update indexing step timing and disable proceed anyway button after succesful response

- [#482](https://github.com/aragon/app/pull/482) [`dc5c0a1`](https://github.com/aragon/app/commit/dc5c0a18001387ee9fb9c99fbb50b7ba2857b92e) Thanks [@shan8851](https://github.com/shan8851)! - Correctly implement enabled step property transaction status query when indexing

- [#483](https://github.com/aragon/app/pull/483) [`e203ecb`](https://github.com/aragon/app/commit/e203ecbc4cef01b0a73670bb9c2d6e3161bc0c34) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Fix token and multisig normalise action functions

- [#488](https://github.com/aragon/app/pull/488) [`dd18098`](https://github.com/aragon/app/commit/dd180987a58d09f8a21b079af5e710dbd899910f) Thanks [@shan8851](https://github.com/shan8851)! - Fix issue where links are still clickable when disabled

## 1.1.0

### Minor Changes

- [#442](https://github.com/aragon/app/pull/442) [`d9c7078`](https://github.com/aragon/app/commit/d9c70780248fb7c418fe7afeb5a96860d1baba87) Thanks [@cgero-eth](https://github.com/cgero-eth)! - Update configs to use Node v22

- [#462](https://github.com/aragon/app/pull/462) [`249f12a`](https://github.com/aragon/app/commit/249f12ac92b23c2c9283cac1ba7dda512d820653) Thanks [@milosh86](https://github.com/milosh86)! - Implement token compatibility checks for token importing

- [#427](https://github.com/aragon/app/pull/427) [`61ccad4`](https://github.com/aragon/app/commit/61ccad42899170d711ccbab1b4826ebdbd7f51bd) Thanks [@evanaronson](https://github.com/evanaronson)! - Implement a theme system that supports DAO UI customizations at specified slots

- [#443](https://github.com/aragon/app/pull/443) [`0671a49`](https://github.com/aragon/app/commit/0671a49d7f9b2caea263cc534880014d8c70ec05) Thanks [@dependabot](https://github.com/apps/dependabot)! - Update minor and patch NPM dependencies

- [#445](https://github.com/aragon/app/pull/445) [`add889b`](https://github.com/aragon/app/commit/add889b96d820ae37a31dc34056262b8a1c1eee3) Thanks [@dependabot](https://github.com/apps/dependabot)! - Update dependencies of Github actions

- [#474](https://github.com/aragon/app/pull/474) [`da80098`](https://github.com/aragon/app/commit/da800988f6d6346b02a9e59409766ccfea199509) Thanks [@shan8851](https://github.com/shan8851)! - Fix issue with focus and scrolling in wallet connect modal.

- [#451](https://github.com/aragon/app/pull/451) [`a3594f9`](https://github.com/aragon/app/commit/a3594f995dc11c7bd3e05e2a8ba43881a0e31849) Thanks [@cgero-eth](https://github.com/cgero-eth)! - Refactor body-setup flow on governance designer

- [#460](https://github.com/aragon/app/pull/460) [`4803e9c`](https://github.com/aragon/app/commit/4803e9c1241db7169d6c6a5ec27b3f4c81d1d3e1) Thanks [@dependabot](https://github.com/apps/dependabot)! - Update minor and patch NPM dependencies

- [#469](https://github.com/aragon/app/pull/469) [`e17903f`](https://github.com/aragon/app/commit/e17903faee2e7536aa427631144e7e6cc98e922f) Thanks [@evanaronson](https://github.com/evanaronson)! - Update strings across app to adhere to style guide

- [#459](https://github.com/aragon/app/pull/459) [`1d9c95a`](https://github.com/aragon/app/commit/1d9c95a0c6c9a82ea03a77071725431cd7a2b780) Thanks [@shan8851](https://github.com/shan8851)! - Support setup of simple-governance processes

### Patch Changes

- [`eb776f4`](https://github.com/aragon/app/commit/eb776f432bcd56a8c5ea57e990927774f2bfd94b) Thanks [@cgero-eth](https://github.com/cgero-eth)! - Uses summary for shorter description on Proposal metadata

- [#464](https://github.com/aragon/app/pull/464) [`5af343e`](https://github.com/aragon/app/commit/5af343ed781c07998b57014adeabceacb55bbf3d) Thanks [@cgero-eth](https://github.com/cgero-eth)! - Update gov-ui-kit library to fix calculation of support for token-voting plugin

- [#463](https://github.com/aragon/app/pull/463) [`31d6926`](https://github.com/aragon/app/commit/31d69263f54eea83542790a3b0c9881a4cfedf44) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Implement XML sitemap and refactor metadata generation for SEO, specifically `Proposal` page

- [#444](https://github.com/aragon/app/pull/444) [`314c859`](https://github.com/aragon/app/commit/314c859e6b9e9586240098633ec8ad6db65d16ca) Thanks [@evanaronson](https://github.com/evanaronson)! - Update button strings for TransactionDialog when signing a transaction

- [#465](https://github.com/aragon/app/pull/465) [`0b0f51d`](https://github.com/aragon/app/commit/0b0f51df902c569fe763dcdac1e3ce29f3857189) Thanks [@cgero-eth](https://github.com/cgero-eth)! - Fix validation of bodies of create process form

- [#446](https://github.com/aragon/app/pull/446) [`b99fde2`](https://github.com/aragon/app/commit/b99fde28df212552dfc7bf11ed2d35e54ee88405) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Update heading spacing and layout on dashboard pages, fix title casing of strings, update number of items rendered on DAO pages

- [#440](https://github.com/aragon/app/pull/440) [`38d787e`](https://github.com/aragon/app/commit/38d787e84668c1a921097b405a506dc7d80f5213) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump next dependencies to 15.2.3

## 1.0.1

### Patch Changes

- [#439](https://github.com/aragon/app/pull/439) [`a88f690`](https://github.com/aragon/app/commit/a88f690dad88f373498f77b5bbc0f55c36713e61) Thanks [@cgero-eth](https://github.com/cgero-eth)! - Open DAO links on a new page

- [#439](https://github.com/aragon/app/pull/439) [`a88f690`](https://github.com/aragon/app/commit/a88f690dad88f373498f77b5bbc0f55c36713e61) Thanks [@cgero-eth](https://github.com/cgero-eth)! - Update gov-ui-kit library to fix bug when changing order of proposal actions

- [#439](https://github.com/aragon/app/pull/439) [`a88f690`](https://github.com/aragon/app/commit/a88f690dad88f373498f77b5bbc0f55c36713e61) Thanks [@cgero-eth](https://github.com/cgero-eth)! - Reduce max image size of DAO avatar on create-dao form

## 1.0.0

### Major Changes

- [#406](https://github.com/aragon/app/pull/406) [`195eba1`](https://github.com/aragon/app/commit/195eba107564b52008db0bc7130310285c50b440) Thanks [@shan8851](https://github.com/shan8851)! - Update app branding and version display

### Minor Changes

- [#392](https://github.com/aragon/app/pull/392) [`8d80a64`](https://github.com/aragon/app/commit/8d80a641ef0a255f56755193ff217f0f5df4c34b) Thanks [@shan8851](https://github.com/shan8851)! - Implement manage admins flow and introduce new AddressesInput component

- [#379](https://github.com/aragon/app/pull/379) [`3caf174`](https://github.com/aragon/app/commit/3caf174330c4db739126f3bef0f57eee0aff3afb) Thanks [@evanaronson](https://github.com/evanaronson)! - Refactor of proposal status utility to fix an issue where active proposals were being marked as rejected

- [#416](https://github.com/aragon/app/pull/416) [`a87e931`](https://github.com/aragon/app/commit/a87e931031fba87a0e13d6cea5f98753c5157fc3) Thanks [@evanaronson](https://github.com/evanaronson)! - Add production Sepolia and Peaq OSx contract addresses and versions

- [#428](https://github.com/aragon/app/pull/428) [`b28abfa`](https://github.com/aragon/app/commit/b28abfa0637317b925d174d385092d9e8d26da2b) Thanks [@cgero-eth](https://github.com/cgero-eth)! - Add contract addresses for Arbitrum mainnet

- [#422](https://github.com/aragon/app/pull/422) [`be5cba7`](https://github.com/aragon/app/commit/be5cba7a50f82086158920a24d29a1281ab8bb53) Thanks [@cgero-eth](https://github.com/cgero-eth)! - Update workflows and configs to use production domains

- [#388](https://github.com/aragon/app/pull/388) [`e01ebb6`](https://github.com/aragon/app/commit/e01ebb6039bd70306f7f24fa53064c9e351fa1e2) Thanks [@milosh86](https://github.com/milosh86)! - Implement explore page new design with DAO search functionality

- [#395](https://github.com/aragon/app/pull/395) [`28e5cf0`](https://github.com/aragon/app/commit/28e5cf06a9f452f73616196204986867bb0d0f62) Thanks [@cgero-eth](https://github.com/cgero-eth)! - Implement token wrap and unwrap feature

- [#433](https://github.com/aragon/app/pull/433) [`c09e6b3`](https://github.com/aragon/app/commit/c09e6b38168ac6a169d2ae29ef5053da1bcb4508) Thanks [@milosh86](https://github.com/milosh86)! - Disable unsupported networks and add "Soon" tag

- [#390](https://github.com/aragon/app/pull/390) [`f6c192d`](https://github.com/aragon/app/commit/f6c192de169a78e5ee8334dfba3569adb79c1abe) Thanks [@cgero-eth](https://github.com/cgero-eth)! - Update integration of E2E tests

- [#426](https://github.com/aragon/app/pull/426) [`b38f03a`](https://github.com/aragon/app/commit/b38f03a5e17ac9904238056cdd417b29831fffab) Thanks [@evanaronson](https://github.com/evanaronson)! - Add ZKsync Sepolia OSx contract addresses

- [#410](https://github.com/aragon/app/pull/410) [`cfe2208`](https://github.com/aragon/app/commit/cfe2208f35e65542a7500ab24b6e049f37addac0) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @babel dependencies to fix Dependabot alerts

- [#430](https://github.com/aragon/app/pull/430) [`3e32c3d`](https://github.com/aragon/app/commit/3e32c3d69b2d7e01f031cbfa3a0d116ed68eaeea) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Add contract addresses for remaining chains

- [#385](https://github.com/aragon/app/pull/385) [`c6c3f65`](https://github.com/aragon/app/commit/c6c3f6597b74eaea0af83002809e516ba2c69d39) Thanks [@dependabot](https://github.com/apps/dependabot)! - Update minor and patch NPM dependencies

- [#411](https://github.com/aragon/app/pull/411) [`5e03398`](https://github.com/aragon/app/commit/5e033981ef0c42a093eda93743235f98a5bf8623) Thanks [@shan8851](https://github.com/shan8851)! - Implement EFP social graph info on member profiles

- [#399](https://github.com/aragon/app/pull/399) [`00089c6`](https://github.com/aragon/app/commit/00089c6f4a36ed63d2f5df0481d4c4838cbad7e2) Thanks [@milosh86](https://github.com/milosh86)! - Implement featured DAOs carousel on the Explore page

- [#387](https://github.com/aragon/app/pull/387) [`38952f8`](https://github.com/aragon/app/commit/38952f84bae3baf40959f78b94b7eca3410e187c) Thanks [@dependabot](https://github.com/apps/dependabot)! - Update minor and patch Github action dependencies

- [#384](https://github.com/aragon/app/pull/384) [`b7b9856`](https://github.com/aragon/app/commit/b7b98563b53fda9838bb889e424ce72974963d1f) Thanks [@evanaronson](https://github.com/evanaronson)! - Update strings across whole app to match style guide

### Patch Changes

- [#393](https://github.com/aragon/app/pull/393) [`6fd1ea9`](https://github.com/aragon/app/commit/6fd1ea943fac474d67c85aa23ac0cbf111acd793) Thanks [@milosh86](https://github.com/milosh86)! - Fix crashes due to missing wallet connection guard

- [#420](https://github.com/aragon/app/pull/420) [`1ccce51`](https://github.com/aragon/app/commit/1ccce515b5c71aef4e3a4b9963939def10d8661d) Thanks [@milosh86](https://github.com/milosh86)! - Fix token delegation submit button disabled state transitions

- [#398](https://github.com/aragon/app/pull/398) [`cf4e8aa`](https://github.com/aragon/app/commit/cf4e8aaab35b213d5440e658b07596aace0c5ff2) Thanks [@milosh86](https://github.com/milosh86)! - Fix DAO filter double click crash and add showSearch flag to DaoList component

- [#396](https://github.com/aragon/app/pull/396) [`b0e1300`](https://github.com/aragon/app/commit/b0e13009d2bef03987d31a89f6d1af81fe9404ed) Thanks [@milosh86](https://github.com/milosh86)! - Fix onSuccess callback bug in useConnectedWalletGuard hook

- [#405](https://github.com/aragon/app/pull/405) [`c0fcfc5`](https://github.com/aragon/app/commit/c0fcfc57125144904729d47fbf37892638993026) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Fix parameters for uninstalling the admin plugin

- [#407](https://github.com/aragon/app/pull/407) [`b6461bc`](https://github.com/aragon/app/commit/b6461bc4dbb4cb75f4035c2d5de1442123ea9fb2) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Implement feature flag to disable token import with help text on production environment

- [#394](https://github.com/aragon/app/pull/394) [`67d996b`](https://github.com/aragon/app/commit/67d996b8e3cf409f272b559df47a0fe95fd28aa0) Thanks [@shan8851](https://github.com/shan8851)! - Add feedback link to explore page and legacy app and feedback links to dao pages.

- [#391](https://github.com/aragon/app/pull/391) [`80c140a`](https://github.com/aragon/app/commit/80c140a1e2a9f79c4aae34f0bd35b6302be9f4c6) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Implement 'Remove all admins' flow with dialogs & guards

- [#434](https://github.com/aragon/app/pull/434) [`71d6c15`](https://github.com/aragon/app/commit/71d6c15e7a7adff783d51baf0ac65cc37d6b69c7) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Implement NextTopLoader component to app layout

- [#402](https://github.com/aragon/app/pull/402) [`4e60a57`](https://github.com/aragon/app/commit/4e60a57e27b20da1a317bd311ef2a5c6f735e0ad) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Implement external Octav link on FinanceDetailsList

- [#421](https://github.com/aragon/app/pull/421) [`e1c5192`](https://github.com/aragon/app/commit/e1c51924bf9260248220896d7c5b83c6626ea212) Thanks [@cgero-eth](https://github.com/cgero-eth)! - Fix open/close state of Autocomplete input, always display "add contract address" item

- [#437](https://github.com/aragon/app/pull/437) [`ee9833b`](https://github.com/aragon/app/commit/ee9833b08cda475d68bb5296f93340310d5cb1b9) Thanks [@cgero-eth](https://github.com/cgero-eth)! - Update order of networks on DAO creation

- [#412](https://github.com/aragon/app/pull/412) [`0e810ed`](https://github.com/aragon/app/commit/0e810ed199b269b6ebfe1177a6ab3cbd320e2e26) Thanks [@shan8851](https://github.com/shan8851)! - Add manage admins button to admin banner and update banner messaging

- [#400](https://github.com/aragon/app/pull/400) [`d830381`](https://github.com/aragon/app/commit/d830381707a6d908107b6f3234cff220209b27f6) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Adjust additional localizations for launch overhaul

- [#401](https://github.com/aragon/app/pull/401) [`db5f123`](https://github.com/aragon/app/commit/db5f123284457f24353e7a607965022d8a5adaf3) Thanks [@shan8851](https://github.com/shan8851)! - Update Help link in footer to support and change url to the customer service form

- [#418](https://github.com/aragon/app/pull/418) [`62feea0`](https://github.com/aragon/app/commit/62feea0b08fac2635f9e32a2dc19c0ed1378d4da) Thanks [@shan8851](https://github.com/shan8851)! - Add terms and conditions agreement to wallet connect

- [#397](https://github.com/aragon/app/pull/397) [`296b536`](https://github.com/aragon/app/commit/296b536b1edfae9367de3a6789342f5e6c42c6fe) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Allow unverified contracts to be added to action builder

## 0.3.0

### Minor Changes

- [#360](https://github.com/aragon/app/pull/360) [`e1f5dd9`](https://github.com/aragon/app/commit/e1f5dd9f1ba0aadb7b4762aa3efe128c487caefe) Thanks [@cgero-eth](https://github.com/cgero-eth)! - Support Peaq network

- [#363](https://github.com/aragon/app/pull/363) [`3b46587`](https://github.com/aragon/app/commit/3b4658762d6ccd37a6ca44b8e1a8f41316e3ce47) Thanks [@dependabot](https://github.com/apps/dependabot)! - Update minor and patch NPM dependencies

- [#382](https://github.com/aragon/app/pull/382) [`1261b5e`](https://github.com/aragon/app/commit/1261b5e95776f4e490299d0b29873cf37ec30cb1) Thanks [@cgero-eth](https://github.com/cgero-eth)! - Disable postinstall scripts by default

- [#366](https://github.com/aragon/app/pull/366) [`f3f9f29`](https://github.com/aragon/app/commit/f3f9f293019edbdac20e95d90059c1f2ba3ffc80) Thanks [@cgero-eth](https://github.com/cgero-eth)! - Implement token panel and delegation feature

- [#356](https://github.com/aragon/app/pull/356) [`1174610`](https://github.com/aragon/app/commit/11746101f8e67fbc9b61cff32f2b5139ee26ce38) Thanks [@cgero-eth](https://github.com/cgero-eth)! - Rework wizard component to support dialog variant

- [#381](https://github.com/aragon/app/pull/381) [`acbc94a`](https://github.com/aragon/app/commit/acbc94a601af91e367877dfa3b0b7b69dccba994) Thanks [@evanaronson](https://github.com/evanaronson)! - Fix strings on governance designer flow

### Patch Changes

- [#368](https://github.com/aragon/app/pull/368) [`32d0165`](https://github.com/aragon/app/commit/32d01652b54103e508dcdb06666d864c594f2eb2) Thanks [@cgero-eth](https://github.com/cgero-eth)! - Correctly update avatar field on DAO metadata form

- [#364](https://github.com/aragon/app/pull/364) [`ecce75a`](https://github.com/aragon/app/commit/ecce75ae8a052a70698d3033d580fe2fce871457) Thanks [@shan8851](https://github.com/shan8851)! - Implement admin card on settings page

- [#378](https://github.com/aragon/app/pull/378) [`765356a`](https://github.com/aragon/app/commit/765356a2ff278a24a83fc5a540dfceacb5ef0913) Thanks [@milosh86](https://github.com/milosh86)! - Force scroll to top when switching steps of a wizard

- [#376](https://github.com/aragon/app/pull/376) [`9df579c`](https://github.com/aragon/app/commit/9df579c929c78aecb8124c4ec1b2cc883fb77c42) Thanks [@shan8851](https://github.com/shan8851)! - Fix resource input item to accept urls with params and longer urls without crashing.

- [#369](https://github.com/aragon/app/pull/369) [`52a9818`](https://github.com/aragon/app/commit/52a9818870451c80e00e1d42f4cf8390289cae77) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Fix bug preventing proposal creation on single plugins DAOs

- [#370](https://github.com/aragon/app/pull/370) [`4d0b3a0`](https://github.com/aragon/app/commit/4d0b3a004b26b0a95fb410ffc9340a8cad8e4c2f) Thanks [@shan8851](https://github.com/shan8851)! - Fix Aside card heading on the proposals page, allow `onChainId` to wrap rather than be truncated.

- [#361](https://github.com/aragon/app/pull/361) [`90c79e3`](https://github.com/aragon/app/commit/90c79e3a3047002576c5281152704195e94cd504) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Refactor proposal creation requirements selection for plugin encapsulation

- [#362](https://github.com/aragon/app/pull/362) [`a6ed0c9`](https://github.com/aragon/app/commit/a6ed0c9dbd2a4f28325e6eb5c2e77e07ce787a07) Thanks [@shan8851](https://github.com/shan8851)! - Remove PageContext, introduce new Page component - PageAsideCard and move all aside content into cards and introduce tabs on the proposals and members page.

- [#357](https://github.com/aragon/app/pull/357) [`de5b9bc`](https://github.com/aragon/app/commit/de5b9bc555a971cccf2e58d2d753fc42fdd5385b) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Align page layouts to latest specs for more content area

- [#380](https://github.com/aragon/app/pull/380) [`88d1e6a`](https://github.com/aragon/app/commit/88d1e6ae3da62aff89b662828a13bc7d878a5972) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Improve expanded / collapsed states handling of actions on create proposal flow

- [#358](https://github.com/aragon/app/pull/358) [`7b1234a`](https://github.com/aragon/app/commit/7b1234a37456bdbfe8e2cd8b63d5ac82241d5558) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Implement feature flag for production href in footer

## 0.2.0

### Minor Changes

- [#350](https://github.com/aragon/app/pull/350) [`9b57b74`](https://github.com/aragon/app/commit/9b57b74eac76ae53930a4ddbe95e0ec9722dd380) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump vercel to v41

- [#353](https://github.com/aragon/app/pull/353) [`706a549`](https://github.com/aragon/app/commit/706a549e105360a65dc8663649d47921682f0ee3) Thanks [@dependabot](https://github.com/apps/dependabot)! - Update minor and patch NPM dependencies

- [#327](https://github.com/aragon/app/pull/327) [`47db370`](https://github.com/aragon/app/commit/47db37080ba1f9965bb3a63176edfc27acbc2c91) Thanks [@Barukimang](https://github.com/Barukimang)! - Implement workflow to trigger E2E tests

- [#352](https://github.com/aragon/app/pull/352) [`36dd6eb`](https://github.com/aragon/app/commit/36dd6eb111a47dcc528b1d912ad869016bcd1ee4) Thanks [@dependabot](https://github.com/apps/dependabot)! - Bump @sentry/nextjs to v9

- [#344](https://github.com/aragon/app/pull/344) [`10fa242`](https://github.com/aragon/app/commit/10fa2424b7d6eb38df7fd2b5d807491c4ff524f1) Thanks [@cgero-eth](https://github.com/cgero-eth)! - Integrate Sentry for application monitoring and error tracking

### Patch Changes

- [#336](https://github.com/aragon/app/pull/336) [`a0d7fdb`](https://github.com/aragon/app/commit/a0d7fdb1d3ec5746720c91a214ec59265dcd147d) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Prevent early render of Execute button for SPP proposals

- [#342](https://github.com/aragon/app/pull/342) [`99f9d81`](https://github.com/aragon/app/commit/99f9d81c3ca48945a290eed98a8245ce4ecae036) Thanks [@thekidnamedkd](https://github.com/thekidnamedkd)! - Refactor prepare process utilities and add tests

- [#345](https://github.com/aragon/app/pull/345) [`2a4c711`](https://github.com/aragon/app/commit/2a4c7117f6e78507dde1cee2e4477c25c48c4a2d) Thanks [@shan8851](https://github.com/shan8851)! - Refactor publish process utilities and add tests

- [#344](https://github.com/aragon/app/pull/344) [`10fa242`](https://github.com/aragon/app/commit/10fa2424b7d6eb38df7fd2b5d807491c4ff524f1) Thanks [@cgero-eth](https://github.com/cgero-eth)! - Fix DAO banner action when Governance Designer feature is disabled

- [#348](https://github.com/aragon/app/pull/348) [`bf65af6`](https://github.com/aragon/app/commit/bf65af6340875743e454b11981edb887830db10a) Thanks [@shan8851](https://github.com/shan8851)! - Refactor body process read component to use new create dao slot and plugin specific components

- [#355](https://github.com/aragon/app/pull/355) [`18a17f1`](https://github.com/aragon/app/commit/18a17f1e4049ee3de200470283aa0d8eea7aa765) Thanks [@shan8851](https://github.com/shan8851)! - Fix translation string value on TokenProcessBodyField component

- [#359](https://github.com/aragon/app/pull/359) [`731a92d`](https://github.com/aragon/app/commit/731a92d1c22d290cea6f168264f9085877a341da) Thanks [@evanaronson](https://github.com/evanaronson)! - Fix button label on publish proposal dialog

- [#347](https://github.com/aragon/app/pull/347) [`482c1b5`](https://github.com/aragon/app/commit/482c1b5c6eeffed9fa5a6908ea80ad6877e60b56) Thanks [@cgero-eth](https://github.com/cgero-eth)! - Monitor transaction failed errors

## 0.1.0

### Minor Changes

- [`d4d4610`](https://github.com/aragon/app/commit/d4d46105ff9b708b60e9204f94ebfffb1e80bf4a) Thanks [@cgero-eth](https://github.com/cgero-eth)! - Initial release of app-next
