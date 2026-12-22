# Design prototypes

Live prototypes of the Aragon App's flows, for designing on a claude.ai design canvas before engineering builds the
change. A prototype is one frame per flow: it holds state and redraws on each click, at desktop and phone width. A
design is a diff of these files on a ticket's branch, and it merges together with the code that implements it.
`RUNBOOK.md` has the steps.

Two earlier ideas, static screens and exported snapshots, are kept for reference on the branches
`docs/design-canvas` and `docs/design-snapshots`. Nothing here is built, deployed or released.
`app-design-catch-up.yml` catches the prototypes up with `main` when an app release PR opens, in a pull request
into `main`, and `pnpm test` checks, locally and on every pull request, that each part maps to app code that exists
(`affected.cjs --check`).

## What is here

| Path | What it is |
| --- | --- |
| `canvas/*.dc.html` | Seventeen prototypes and the parts they are built from (128 files) |
| `canvas/app.css` | The app's page layout, transcribed by hand. It came from idea 1 and also holds rules for pages that have no prototype yet |
| `canvas/proto.css` | The few rules only the prototypes need |
| `canvas/actions.js` | The actions of the "Add actions" steps: what the composer offers, validation, calldata, the JSON file |
| `canvas/address-book.js` | The address book every prototype shares: saved names, DAO and ENS names, recent addresses. Feeds the kit's address popover and address field |
| `canvas/action-views.js` | The app's own view of an action in a read-only action card: a transfer opens on the basic view (`AssetTransfer`), with Decoded and Raw under "View action as" |
| `canvas/form-errors.js` | Goes to the first error of a form on a failed submit. Loaded by the wizards |
| `canvas/links.js` | Carries the details of a link between two prototypes (`X.dc.html?account=atlas`), which a canvas drops. Loaded by every prototype |
| `canvas/flags.js` | The feature flags the prototypes show (OCC's), and the switch for the Sio modes. It also loads Inter, the Sio typeface, from the kit. Loaded by every prototype |
| `canvas/canvas.json` | The canvas layout: which frames exist and where they sit. Written by `publish/layout-canvas.cjs`, not by hand |
| `canvas-layout.json` | The source of the layout: the pages, and the prototypes on each, in rows. Which part goes on which parts page is worked out from what each prototype mounts |
| `canvas/assets/mock/` | Mock DAO avatars and token logos |
| `app-assets.json` | Images the prototypes show that belong to the app (chain logos), by path in the repo |
| `canvases/prototypes.json` | Which canvas these files are published to, each image's upload on it, the kit version, and the app commit the prototypes were built from |
| `canvases/<name>.json` | A ticket's canvas, on that ticket's branch from its first save: the same record, plus the branch it was cut from and, once the design is saved, its `intent` and the `states` that matter |
| `sources.json` | Which app code each part shows, and its route. `publish/affected.cjs` reads it to list the parts a range of app changes touched |
| `publish/` | Scripts that prepare the files for a canvas, pull a canvas's files back, lay the canvas out, load-check the prototypes (`check-canvas.cjs`; see `RUNBOOK.md`, "Load check"), list the parts behind the app (`affected.cjs`; "Catch up with main") and screenshot the running app to compare with the canvas (`shoot-app.cjs`; "Implement a design", step 6) |
| `RUNBOOK.md` | Steps for a Claude Code session: a new canvas for a ticket, saving a designer's changes into a branch, updating a canvas, implementing a design, catching up with the app |
| `../skills/shared/aragon-app-canvas*/` | The commands. `/aragon-app-canvas-create` makes a canvas from a branch and touches nothing in git. `/aragon-app-canvas-save` puts what was changed on a canvas into its branch as a commit. `/aragon-app-canvas-update` brings the repo's files onto a canvas. `/aragon-app-canvas` followed by plain words ("refresh the main canvas", "implement this design") covers those and the rest. All of them point a session at the runbook |
| `BRIEF.md` | What a Claude agent is given to build or update a prototype, including the canvas pitfalls |

The prototypes:

- `Landing.dc.html`: the sign-in landing page at `/`. The entry point. "Continue with wallet" opens the mock connect dialog
  and, once a wallet is picked, leads to the workspace; "Explore a demo workspace" (button and previews) leads to the
  workspace too; Email, Google and Passkey are disabled under "coming soon"; Privacy and Terms are external links.
- `Explore.dc.html`: the explore page at `/explore`; it links to the DAO and the two creation wizards.
- `Dao.dc.html`: one mock DAO (Meridian, token voting). Pages: dashboard, proposals, proposal detail, members, member
  detail, assets, transactions, settings, permissions, governance process detail. Connect wallet and the user menu;
  voting, simulating and executing a proposal; delegation; transaction type tabs and the transaction detail dialog.
- `CreateDaoFlow.dc.html`: the create DAO wizard, with validation and a simulated publish transaction.
- `WsGettingStarted.dc.html`: Getting started, the first-time path after connecting with no workspace: picking the
  accounts to start with, or creating one.
- `CreateProposalFlow.dc.html`: the create proposal wizard for the token-voting DAO: describe, add actions
  with the action composer, simulate, settings, publish.
- `SafeFlow.dc.html`: a Safe account page: balances, owners, pending transactions, review, approve and execute.
- `AtlasDao.dc.html`: the multisig mock DAO (Atlas Grants Council): all its pages, approving and executing a proposal.
- `NorthstarDao.dc.html`: the multi-stage mock DAO (Northstar Protocol): all its pages, body tabs on members, proposal
  stages, approve, veto, advance and execute, with Safes as voting bodies.
- `CreateProcessFlow.dc.html`: the create governance process wizard with the governance designer: voting bodies,
  stages, stage settings, proposal creation rules, permissions, publish.
- `Workspace.dc.html`: a workspace holding the three mock DAOs and a Safe. All-accounts overview, to-dos, proposals,
  members, assets and transactions; the account selector; each account's pages, which are the same part files the
  DAO prototypes use; the Safe's dashboard and pending transactions.
- `SafeTransactionFlow.dc.html`: creating a Safe transaction from the workspace: add actions with the
  action composer (transfers, contract calls, the Safe's owner actions), simulate, review, sign.
- `WrapFlow.dc.html`: wrapping and unwrapping a governance token, on the members page of a sample DAO.
- `LockFlow.dc.html`: lock-to-vote on a sample DAO: locking, unlocking, voting, and the dialogs between them.

Every other file is a part. Each prototype is responsive: the phone layout is the same file at a narrow width, so there are no separate phone frames.

The canvas is [Aragon App prototypes](https://claude.ai/artifact/NnpGqxhynigQPwVyKgsc5p). It is private; ask its
owner for access.

## Which app the prototypes show

Every prototype, and every canvas made from these files, shows **the build being designed for: `main` with the
feature flags of the OCC environment** (new.app.aragon.org), not what users of app.aragon.org see today.

- **Code:** `main`. The first prototypes were built from commit `041dc08` (16 November 2026). They were caught up
  with `main` on 20, 21 and 25 November; `canvases/prototypes.json` → `appCommit` records the last. `RUNBOOK.md`,
  "Catch up with main", has the procedure.
- **Feature flags:** OCC's values, with one exception: `gateAdvancedGovernance` is off (OCC has it on), so the
  governance designer's Advanced option is not gated; its tweak `advancedGated` shows the gated version. The values
  come from `feature-flags.json` in the `aragon/app-cms` repository (`main`) and from the app's own flag definitions,
  resolved as `RUNBOOK.md` step 5b says. `canvas/flags.js`, which every prototype loads, holds the same values and
  turns on the Sio colour, typography and spacing. As of 22 December that means:

  | | Flags |
  | --- | --- |
  | On | `workspaces`, `linkedAccount`, `governanceDesigner`, `osxUpdates`, `aragonProfiles`, `supportChat`, `supportChatDocs`, `helpCenter`, `telegramSubscription`, `sioColour`, `sioTypography`, `sioSpacing` |
  | Off | `capitalFlowAutomation` (no Automation section in DAO settings), `existingProposalCreationCondition` (no existing conditions in the governance designer), `domainMemberList`, `gateAdvancedGovernance` (the exception), and the developer-only `debugPanel`, `useMocks` |

  The flag values are read when a catch-up runs, not continuously: check `app-cms` when in doubt.
- **Data:** mock data written for this, not any real DAO.

## How they were made

On 18 November, six Claude Sonnet agents built the first four in parallel from `BRIEF.md`. The first version was on the canvas
12.8 minutes after the start and the set was complete at 14.8 minutes. The DAO pages and the explore page were made
by lifting the matching static screen from `docs/design-canvas` and making it live. The two wizards were built from
the app's source and reference screenshots.

A second batch the same day added create proposal, the Safe page and most of the DAO's interactions: eight agents,
about 28 minutes from start to canvas. A third added the governance designer, the multisig and multi-stage DAOs,
wrapping and lock-to-vote: five agents, about 31 minutes. A fourth added the workspace and creating a Safe
transaction: three agents. Create proposal and voting were ported from older prototypes on
`docs/design-canvas`.

## Layout of the canvas

The first page, Flows, has one flow per frame, in five rows: Setup (the landing page, getting started, Explore),
Workspace Setup, Accounts (the three DAOs and the Safe), Creation, Token Panel. The landing page sits with the frames
it leads to, so following its links does not change page. The second, Reference, has the three sheets of states (`AddressStates`,
`WorkspaceStates`, `FormStates`), which are not screens of the app. The last page, Parts, holds the files the prototypes are
built from, in a titled row per group of prototypes with the shared parts first. The canvas shows every file as a
frame, so the parts have to sit somewhere; they are also where a page or dialog is edited. After adding or removing a canvas file, run `node design/publish/layout-canvas.cjs`: it rewrites
`canvas/canvas.json` and fails if a file is mounted by no prototype.

## Publishing

A canvas shows files; it cannot read the repo. A Claude Code session copies the files to it.

```sh
node design/publish/prepare-publish.cjs <folder>
```

writes the files to `<folder>/project/` with each image path swapped for that image's upload on the canvas, as
recorded in `canvases/prototypes.json` (a second canvas has a record of its own: pass its name as a second argument). The session then publishes that folder to the canvas with its Artifact tool.
If an image has no upload yet, the script lists it; after uploading, `publish/record-assets.cjs` records the urls.

The Governance UI Kit files the prototypes load (`ds/aragon-gov-ui-kit/…`) are not in the repo. Each canvas copies
them from the [design system artifact](https://claude.ai/artifact/XkBmSpR3iXii2onniUDV5x), which the design sync
builds from `packages/gov-ui-kit`. Anyone starting a canvas needs access to that artifact. `RUNBOOK.md`, "The UI kit
on a canvas", says what to do when a canvas's copy falls behind.

## What is not here

- **Reference screenshots, the mock backend and the static screens.** They are on `docs/design-canvas`. They are what
  an agent looks at to build a prototype for an area that has none.
- **An automatic visual comparison.** `publish/shoot-app.cjs` screenshots the local app (read-only wallet on
  Ethereum mainnet, writes to outside services aborted) next to `check-canvas.cjs --shots`, and a person or agent
  compares them by eye as the last step of "Implement a design". Nothing diffs the images, and the app shows
  whatever data the local environment reaches: there is no mock backend.

## Known gaps in the prototypes

- **Safe.** The standalone Safe account frame is review-only; approving and executing a Safe transaction happens in
  the workspace, on the transaction's voting card, as in the app. The review dialog's warning states, rejecting a
  transaction and error states are not drawn. A Safe transaction created in "Create a Safe transaction" does not then
  appear in the workspace's queue. Everything Safe except the account page was built from source with no screenshot.
- **Safe transactions in the workspace.** An expanded Safe transaction follows the app's components (a voting card
  with Breakdown, Votes and Settings tabs, the simulation, the actions; an execution summary once executed), and a
  transaction can be rejected, which adds the rejection as its own row. Rebuilt from source on 20 November after a
  flattened, invented version was spotted. Not reachable, because the prototype has one connected owner and the
  Safe needs three: a rejection gathering enough approvals to execute, and a second owner approving an existing
  rejection. Not drawn: loading and load-error states, the "You" mark on the connected owner's vote, the gas-refund
  warning in the review, and the error states of the create Safe transaction dialog. A rejection does not appear in
  the to-dos. None of this has been compared with a screenshot.
- **Create proposal from the workspace** exits back to the workspace by carrying the account on the link. That works
  in the local check; whether the canvas keeps it when following a link between frames is not confirmed. If it does
  not, the wizard exits to the DAO as before. The "+ Proposal" buttons on an account's own pages inside the
  workspace still exit to the DAO.
- **Address book** (`canvas/address-book.js`, `WsAddressNameDialogs`, `AddressStates`): saved names, the popover, its pencil
  and the list of an address field work in every frame and carry from one to the next until the tab closes. Built from
  source; no screenshot was compared. ENS is made up: a few sample names, any other `.eth` name gets an address, and one
  starting with "unknown" has none. A Safe body's name in Northstar's filters and headings is the name saved for it,
  else its short address, as in the app.
- **Create proposal from Send and New transaction** (`WsSelectProcessDialog`, `WsTransactionsAccountDialog`) always
  opens Meridian's wizard, whichever DAO was picked: no wizard is drawn for the other two processes. Not drawn: a
  process the wallet is not eligible for, and the direct execute flow of a wallet with execute permission on a DAO.
- **Workspace admin** (`WsWorkspaceAdmin`, `WsEditDetailsDialog`, `WsDeleteWorkspaceDialogs`, from "Workspace settings" in the
  workspace menu) is built from source; no screenshot was compared. Everything on it works. Not drawn: the errors of
  saving, exporting, removing and deleting. Changes to a workspace are undone by a reload; saved names are not.
- **DAO transactions** (`DaoTransactionDialog`) are plain rows; an execution opens its detail dialog, as in the app.
  Built from source; no screenshot was compared.
- **DAO settings** (`DaoSettingsDialogs`): "+ Process", "Upgrade contracts" and "Uninstall process" open the app's
  dialogs. Atlas and Northstar have one process, so uninstalling there says another process is needed first.
  Meridian's OSx is shown one version behind so that the upgrade list has two entries. Built from source; no
  screenshot was compared.
- **Meridian's second process** (`DaoCouncilProcess`, `DaoCouncilProposal`): Meridian has a token voting process (MGP)
  and a council multisig (MCM), so its pages show what the app shows with several processes: the toggles on the
  proposals, members, dashboard and member pages, the dialog that asks which process a new proposal is for, and the
  full "Uninstall process" path. The uninstall dialog lists only the other process; the app lists both (it excludes
  by slug where the dialog compares ids). Not updated: the transactions page has no execution of the council, and the
  council's two proposals are not in the workspace's lists. Built from source; no screenshot was compared.
- **Permissions graph** (`PermissionsGraph`) pans, zooms, goes full screen and opens a panel for a node or an edge.
  The layout is fixed by hand, where the app computes it. The panel covers the zoom buttons on a phone, as in the app.
- **Workspace states** (`WorkspaceStates`): a workspace or account that does not open, the banner of an account
  outside the workspace, and the empty and failed lists are gathered on one reference frame. They are not reachable
  inside the workspace prototype itself, whose sample data always loads.
- **Form states** (`FormStates`): the alert of an "Add actions" step whose actions could not be prepared (uploaded to
  IPFS), an imported transfer whose token could not be read, and the bar a Safe shows in the account list while its
  value loads, on one reference frame. Each is a prop of the part the flows use (`ActionsEditor`, `WizardActions`,
  `WsAccountPicker`) that no flow sets: preparing never fails here, a file's transfer of an unknown token is imported
  as a plain contract call, and the sample values are there at once. The loading bar is drawn as it is meant to
  look; the app's own markup gives it no size. Built from source; no screenshot was compared.
- **Forwarded actions.** The nested dialog of the cross-chain "Forward message" action is not drawn: the action
  composer has no such action.
- **First error on a failed submit** (`canvas/form-errors.js`): the wizards and the process dialogs scroll to the first
  field with an error and focus it. The app finds the field by the form library; the prototypes find it by its message.
- **Vote amounts do not reconcile.** On a proposal, the individual votes in the Votes tab do not add up to the totals in
  the Breakdown tab; the mismatch comes from the mock data.
- **The vote list is drawn by script.** `DaoProposal.dc.html` defines a small component in code for the Votes tab, so
  that list cannot be selected or edited on the canvas like the rest.
- **Action composer and actions footer** (`ActionComposer`, `ActionsEditor`, `WizardActions`, with `canvas/actions.js`)
  are built from the app's source; no screenshot was compared. Made up for lack of a backend: any contract verifies as
  USD Coin with three functions, any WalletConnect link (`wc:…`) connects to one sample dApp that sends two requests, a
  metadata action's calldata is a placeholder. Not drawn: the logo field of the metadata forms, the "Only show allowed
  actions" switch (no mock process has an allowlist), "Change threshold" of a Safe (the app's search does not offer it),
  and the error states of verifying, connecting and simulating. On a phone "More" and the simulate button stand on a row
  above Back and Next; the app keeps the four in one row, which its classes make wider than a phone.
- **Create proposal:** simulation always succeeds. "View proposal" lands on the DAO's dashboard, not on the new proposal.
- **Permissions:** the graph view is a still picture. "Uninstall process" does nothing.
- **Delegation:** the signing dialog does not show the delegate's row. "Add delegate statement" does nothing.
- **Proposals, members and assets have no filters, search or sort,** because the app shows none for a DAO with one
  governance process and no linked accounts.
- **One proposal (MGP-1) shows another proposal's page:** no screenshot of it was ever captured.
- **Member pages** show the right header per member, but the activity lists are always the same member's, and some
  balances are approximated.
- **Wrapping and lock-to-vote were built from the app's source alone.** No mock DAO uses those plugins, so there was no
  screen or screenshot to compare. They run on sample DAOs and sample data written into the prototypes.
- **Multi-stage DAO:** the eight proposals are one template driven by data, so a single proposal's markup cannot be
  edited on its own. Safe voting bodies skip the app's "is this wallet the Safe" check so the flow is never stuck.
  Token holders have no vote area, so a veto through the token body is not built.
- **Multisig DAO:** one existing approval is attributed to a different council member than in the mock data, so that
  the connected user has something to approve.
- **"+ Proposal" in the multisig and multi-stage DAOs opens the token-voting wizard.** It is the only one built.
- **Governance designer:** the import-token, lock-to-vote and external-address body variants, the inner states of
  steps 3 and 4, and "Remove stage" were carried over from an older prototype and only checked to render.
- **Create proposal draws part of its form by script** (the action forms in `ActionsEditor.dc.html`), as the vote
  list does. Create a Safe transaction uses the same part.
- **Workspace:** "Add account", "Workspace admin" and "Import workspace" do nothing. "New proposal" skips the app's pick-a-process step and always opens
  the token-voting wizard. A member's "other DAOs" rows leave the workspace for the standalone DAO prototype.
- **Create a Safe transaction** was built from the app's source alone (it merged days before and has no screenshot).
- **Not built, from the 25 November catch-up** (app pages and dialogs that merged with no prototype): Getting
  started as the `/workspace` page for a connected wallet with no workspace (it replaced the old wizard route); the
  Add accounts dialog with its account select and suggested accounts; the four-step Create account dialog (network,
  details, signers and approvals, Safe or Aragon account) and its Deploy Safe Account and Deploy Aragon Account
  transaction dialogs; "Opening your workspace…" on `/workspace`. "Add account" in the account menu does nothing
  here. The edit workspace wizard was removed from the app. The governance designer inside a workspace is still
  only an open pull request.
- **Create a Safe transaction, since the 30 November catch-up:** Transfer lists the Safe's balances and simulation always
  succeeds; its failure and error states are not drawn. The
  review names an ETH-only transfer "Transfer", which is assumed, not compared with the app.
- **Tokens.** Since 22 December the layout in `app.css` and `proto.css` takes the same kit and app roles as the app's
  own classes (colour, type, spacing, radius, shadow), so it follows the Sio modes `canvas/flags.js` turns on. Raw
  values are left where the app has them too (the Explore hero offsets, the landing title, the graph's React Flow
  controls), in the connect-wallet window, which copies a third party's, and in a few avatar and badge sizes.
- **Landing page:** the app's page opens the wallet SDK modal directly; the prototype opens the Aragon connect dialog
  first. The app's demo activates a demo workspace ("aragon-demo"); the prototype links to the workspace prototype.
  Connecting leaves the landing through a real link to `Workspace.dc.html`, which opens on its own signed-out state.
  Disconnecting back to the landing is not built.
- **Not built, from the 21 November catch-up** (app pages that merged with no prototype): the Getting started wizard for a user with no workspace; the workspace admin page
  (details, accounts with "Remove from workspace", storage, export) and its Edit details dialog; the demo workspace;
  the empty state of a workspace with no accounts; "These actions are authorized by …" on a process's details page
  (no mock process has an execute-selector condition); the logo input's invalid-file-type error.
- **Workspace navigation draws its selectors by hand.** The joined selector block is the kit's `Dropdown.Group`, but
  the two selectors and their menus inside it are markup with `app.css` rules: the kit `Dropdown` takes its whole
  trigger as one element, which would have to be built in script, where it cannot be selected or edited on the
  canvas. The avatar stack (`AvatarStack`) and the chain badges (the avatar's `badge` prop) are the kit's own, built in
  `renderVals()`; every mock account is on Ethereum.
- **The workspace welcome dialog** opens when the workspace is entered from "View workspace" at the end of create
  workspace, by carrying `?welcome=1` on the link; whether the canvas keeps the query when following a link between
  frames is not confirmed (see "Create proposal from the workspace").
- **Governance designer at phone width:** in the stage settings dialog the value label of the approval threshold bar
  hangs about 15 px past the window's edge.
- **Deliberately inert controls** (they exist in the app and do nothing here): Copy buttons, "Download as JSON",
  "Ask Aragon", "Open support chat", "+ Policy", "Upgrade contracts", logo and avatar file upload, and the wizard's wallet button.
- **Checks.** On 19 November a "break-it" pass tested ten kinds of failure on every prototype (unwired handlers,
  dead links, dialogs that lock the page, dialogs at phone width, typing and Enter, the part wrapper, a later clock,
  list counts, widths between phone and desktop, state that should carry between pages) and fixed about fifty
  findings. It was run once by agents; nothing repeats it. Before that: Each prototype loads without errors at 1440 and 390 px wide, and each flow's main path was clicked through
  once by the agent that built it. On 18 November, 66 states (Explore, the three DAOs' pages and proposals, the first
  steps of the wizards, the Safe page) were compared once with the reference screenshots on `docs/design-canvas`: 30
  matched, and nine distinct mistakes were found, of which seven were fixed. Left as they are: transaction times
  that read 18:18 where the app shows 18:00, and one Safe transaction's signature count, changed on purpose so that
  one approval reaches the threshold. That comparison was run by hand; nothing repeats it. It cannot see what
  changes on scroll or hover: the sticky bars were checked separately by reading the app's source. The workspace,
  wrapping, lock-to-vote, dialogs and later wizard steps have no screenshot and were not compared. The delegation dialogs and most dialogs
  of the create proposal wizard were not looked at at phone width.