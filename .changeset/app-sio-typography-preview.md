---
"@aragon/app": patch
---

Add the "Next v3 sio" typography preview to the debug panel. The name and the network line of a workspace account row are 2 apart on mobile and 4 from md (`gap-y-tight--2-4`), like the transaction rows. Navigation links: the icon of the current page takes the new `icon-surface-selected` alias (today the same blue), other icons darken on hover (`icon-surface-hover`), and the link of the current page keeps its colour on hover. Single-column pages stop at 800px of content below the `lg` breakpoint; aside cards put 8px between their title and content; the workspace switcher subtitle and the gauge voting label take `type-caption`. A dropdown filter of a page (proposals, members) sits beside the header actions, at their size, instead of in its own row above the list. The SPP voting body breakdown hides its empty section (`empty:hidden`), which added 24px of padding with nothing in it. The permission id of a permission action and its resolved name are set in `type-mono`. The name dialog shows a fixed address in a locked `AddressInput` (avatar, explorer link and copy) instead of a value box. The footer takes `type-body-sm` (was `type-caption--unstepped`, 12px), the first use of the small-text role, with the Aragon logo at 24px so its wordmark matches the text. From `md` the footer is one line: "Powered by" on the left, its links in the middle, its notices on the right (at least 16px apart); narrower, they stack 8px apart, centred. The workspace switcher button has 12px on the left (by the round avatar) and 16px on the right. The workspace and account selectors are laid out like a data list row: 16px on every side and 16px between avatar and text (the avatar no longer sits in a 44px slot). The items of the user menu take the kit item's inset and a 16px icon, as high as the sidebar links (44px, was 48), and the mobile menu has 16px on every side (was 32 at the top). Its divider is inset like its header.

Use the kit's elevation shadow roles and its radius roles (`rounded-surface`, `rounded-control`, `rounded-control-sm`) in the app's own surfaces and controls.

The single-stage voting card names the plugin above its status, the sidebar Connect button is large, and the signed-in account trigger keeps the large control height (48px) with a 20px name and a caption address.

Workspace list rows (transactions, to-dos) align their value, tag and accordion chevron with the title's first line; the avatar stays centred.

Both sidebar selectors are fixed at 64px and share one type setup: the name in the control role, the address as a caption.

The tag of a workspace list row centres on the title line without adding height.

The note under an action button (`FooterInfo`) is a caption.

Every note under a card's or dialog's call to action (EFP, Octav, Aragon profile, uninstall process and policy) uses `FooterInfo`, so they share one caption style.

Page and section headers align their title and buttons on one baseline.

The sidebar drops its tinted shadow and keeps its border; nav links, sidebar selectors and app controls take the kit's `transition-state`, chevrons `transition-motion`.

Stat cards set a leading number apart from its unit ("2" + " months ago") everywhere; titled pages keep a 24px gap under the title and the wide section gap between sections, like the dashboard; the settings sections space title and content like every other section; the upgrade-contracts note is a `FooterInfo`.

Resource link pairs (label and URL) sit a group gap apart, and "Not changeable" notes are captions in the secondary colour.

Add the "Dark v3 sio" colour theme to the debug panel's token preview.

"All accounts" shows its accounts in the space of one avatar: the first at the top left, the second (or a "+N" count from three accounts on) at the bottom right, cut out by a ring in the surface colour.

The permissions list header sticks to the top beside the sidebar (under the top bar below it) on the page colour with an eased fade and a masked 8px backdrop blur.

The support chat launcher, sidebar selectors, autocomplete options, the proposal code block and the permissions graph take radius roles instead of fixed radii.
