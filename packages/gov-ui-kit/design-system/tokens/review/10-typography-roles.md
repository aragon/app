# Typography: all semantic roles

Stand: 17.12.2026. Generated from the token sources (`typography.tokens.json`, `app.tokens.json`, `modes/typography.next-v3-sio.tokens.json`, `typography.config.json`). Values: font size / line height in px, mobile → md, weight. «Uses» counts `type-<role>` classes in app, kit and assistant-chat (no tests, stories or debug tools).

## 1. Roles

| Role | Used for | Uses | Today (Manrope) | Next v3 sio (Inter Variable) | Rename |
|---|---|---|---|---|---|
| `display` | The one statement a landing screen leads with; never more than one per screen. | 7 | 30/38 → 48/60, 400 | 32/40 → 48/52, 600 | display |
| `title-page` | Names the whole screen the person is on (one per page; the h1). | 4 | 24/30 → 30/38, 400 | 24/32 → 32/38, 500 | title-page |
| `title-section` | Names a region of a page that groups several cards, lists or blocks. | 3 | 20/25 → 24/30, 400 | 20/26 → 24/32, 500 | title-section |
| `title-group` | Names one self-contained block: a card, a side panel, a dialog, a wizard step's field group. | 10 | 18/23 → 20/25, 400 | 18/24 → 20/26, 500 | title-group |
| `title-item` | Names one item among peers in a list, table or grid. | 33 | 16/20 → 18/23, 400 | 16/20 fix, 500 | title-item |
| `body` | Running text a person reads in full on a page. | 7 | 16/24 → 18/27, 400 | 16/24 fix, 400 | body |
| `body-lg` | Lead paragraph under a page title: the large step of body (design token review) | 0 | 16/24 → 18/27, 400 | 16/24 → 18/28, 400 |  |
| `body-compact` | Running text inside a component that has little room: alert and dialog descriptions, help under a field. | 22 | 14/21 → 16/24, 400 | 14/20 → 16/24, 400 | → body-sm |
| `body-sm` | Small running text and UI text: the one role that body-compact, supporting, label-option and control-sm become when the type roles are renamed (design token review) | 0 | 14/21 → 16/24, 400 | 14/20 → 16/24, 400 | body-sm |
| `supporting` | A short secondary line that qualifies a title or a value. | 30 | 14/18 → 16/20, 400 | 14/20 → 16/24, 400 | → body-sm |
| `caption` | Small print nobody reads first: footnotes, counters, units, URLs under a link name, legal lines. | 13 | 12/15 → 14/18, 400 | 12/16 → 14/20, 400 | caption |
| `label` | Names a field the person fills in (form label, legend). | 8 | 16/20 → 18/23, 400 | 14/20 → 16/20, 500 | label |
| `label-option` | Names one choice the person can pick (checkbox, radio, switch, toggle). | 3 | 14/18 → 16/20, 400 | 14/20 → 16/24, 400 | → body-sm |
| `control` | Text inside an interactive control of the default size: buttons, tabs, menu and navigation items, typed text | 31 | 16/20 fix, 400 | 16/20 fix, 400 | control |
| `control-sm` | The small step of control, for small controls (the step follows the control size, not the width) | 11 | 14/18 fix, 400 | 14/20 → 16/24, 400 | → body-sm |
| `stat` | A headline figure in a summary, read at a glance and compared with its neighbours. | 1 | 18/28 → 20/28, 400 | 20/26 → 24/32, 500 | stat |
| `tooltip` | A short transient explanation that appears on hover or focus | 1 | 14/18 fix, 600 | 14/20 fix, 600 | tooltip |

Modifiers: `type-strong` (600, 29 uses), `type-mono` (13), `type-numeric` (tabular figures in the Next previews, 5).

## 2. The scale behind the roles (Next v3 sio)

| Size | Line height | Roles |
|---|---|---|
| 12 | 16 | `caption` |
| 14 | 20 | `body-sm`, `body-compact`, `supporting`, `label-option`, `control-sm`, `caption`, `label`, `tooltip` |
| 16 | 20 | `title-item`, `label`, `control` |
| 16 | 24 | `body`, `body-lg`, `body-sm`, `body-compact`, `supporting`, `label-option`, `control-sm` |
| 18 | 24 | `title-group` |
| 18 | 28 | `body-lg` |
| 20 | 26 | `title-section`, `title-group`, `stat` |
| 24 | 32 | `title-page`, `title-section`, `stat` |
| 32 | 38 | `title-page` |
| 32 | 40 | `display` |
| 48 | 52 | `display` |

## 3. Exceptions

In Next v3 sio every exception follows a role: its own prefix (`title-item--compact-card` → `title-item`) unless a rule in `typography.config.json` names another one. Most of them disappear in the rename.

| Exception | Where | Uses | Today | v3 sio follows |
|---|---|---|---|---|
| `supporting--inline-alert` | kit | 1 | 12/15 → 16/20, 400 | `supporting` |
| `title-group--alert` | kit | 1 | 14/18 → 16/24, 400 | `title-group` |
| `label-option--radio` | kit | 1 | 16/20 fix, 400 | `label-option` |
| `title-item--compact-list` | kit | 2 | 14/18 → 16/20, 400 | `title-item` |
| `supporting--row-value` | kit | 7 | 16/20 → 18/23, 400 | `supporting` |
| `stat--summary-card` | kit | 1 | 24/30 → 30/38, 400 | `stat` |
| `supporting--detail-value` | kit | 12 | 16/20 fix, 400 | `supporting` |
| `caption--footnote` | kit | 3 | 16/20 fix, 400 | `caption` |
| `control--list-action` | kit | 1 | 16/20 → 18/23, 400 | `control` |
| `control--stepped-nav` | kit | 1 | 14/18 → 16/20, 400 | `control` |
| `control--tall-line` | kit | 6 | 16/24 fix, 400 | `control` |
| `supporting--body-size` | kit | 10 | 16/24 fix, 400 | `body` |
| `body--unstepped` | kit | 21 | 16/24 fix, 400 | `body` |
| `caption--definition-description` | kit | 2 | 12/18 → 14/21, 400 | `caption` |
| `body-compact--unstepped` | kit | 20 | 14/21 fix, 400 | `body-compact` |
| `label-option--card` | kit | 2 | 14/18 → 16/24, 400 | `label-option` |
| `supporting--compact-meta` | kit | 18 | 14/18 fix, 400 | `supporting` |
| `label-option--toggle` | kit | 1 | 14/21 → 16/24, 400 | `label-option` |
| `caption--framework-leading` | kit | 3 | 12/16 → 14/20, 400 | `body-sm` |
| `title-item--entity-list` | kit | 3 | 18/23 → 20/25, 400 | `title-item` |
| `title-item--framework-leading` | kit | 4 | 16/24 → 18/28, 400 | `title-item` |
| `supporting--framework-leading` | kit | 15 | 14/20 → 16/24, 400 | `supporting` |
| `caption--compact-label` | kit | 4 | 14/20 fix, 400 | `caption` |
| `title-item--unstepped` | kit | 7 | 18/23 fix, 400 | `title-item` |
| `title-group--voting-body` | kit | 1 | 16/24 → 18/28, 400 | `title-item` |
| `title-item--picker-row` | kit | 10 | 18/28 fix, 400 | `title-item` |
| `body-compact--component-note` | kit | 13 | 14/20 fix, 400 | `body-compact` |
| `caption--list-date` | kit | 2 | 14/18 → 16/20, 400 | `caption` |
| `title-section--inline-empty-state` | kit | 1 | 16/20 → 18/23, 400 | `title-group` |
| `supporting--inline-empty-state` | kit | 1 | 12/15 → 14/18, 400 | `supporting` |
| `title-page--markdown` | kit | 1 | 24/32 → 30/36, 800 | `title-page` |
| `title-section--markdown` | kit | 1 | 20/28 → 24/32, 700 | `title-section` |
| `title-group--markdown` | kit | 1 | 18/28 → 20/28, 600 | `title-group` |
| `title-item--markdown` | kit | 1 | 16/24 → 18/28, 600 | `title-item` |
| `supporting--markdown` | kit | 1 | 14/20 → 16/24, 400 | `supporting` |
| `caption--markdown` | kit | 1 | 12/16 → 14/20, 400 | `caption` |
| `body-compact--markdown` | kit | 1 | 14/20 → 16/24, 400 | `body-compact` |
| `body-compact--markdown-quote` | kit | 1 | 14/20 → 16/24, 500 | `body-compact` |
| `supporting--compact-detail` | app | 49 | 14/20 fix, 400 | `supporting` |
| `control--compact-value` | app | 1 | 14/20 fix, 400 | `control` |
| `title-item--compact-card` | app | 7 | 16/20 fix, 400 | `title-item` |
| `body--demo-header` | app | 2 | 16/24 → 20/30, 400 | `body` |
| `stat--dao-header` | app | 2 | 24/32 → 36/40, 400 | `stat` |
| `caption--dao-header-stat` | app | 4 | 16/24 → 18/28, 400 | `caption` |
| `title-group--dao-header-action-compact` | app | 3 | 24/30 fix, 400 | `title-group` |
| `title-group--dao-header-action` | app | 3 | 20/25 → 24/30, 400 | `title-group` |
| `body--partner-header` | app | 2 | 18/28 → 20/28, 400 | `body` |
| `supporting--dao-header-action` | app | 1 | 16/20 → 18/23, 400 | `supporting` |
| `supporting--dao-header-action-compact` | app | 3 | 18/23 fix, 400 | `supporting` |
| `body--xmaquina-header` | app | 1 | 16/24 → 24/32, 400 | `body` |
| `title-group--profile-card` | app | 3 | 20/25 fix, 400 | `title-group` |
| `control-sm--framework-leading` | app | 2 | 14/20 fix, 400 | `control-sm` |
| `caption--unstepped` | app | 19 | 12/16 fix, 400 | `caption` |
| `title-page--wizard-nav` | app | 1 | 16/20 fix, 400 | `title-page` |
| `control--workspace-switcher` | app | 1 | 14/20 → 16/24, 400 | `control` |
| `body-compact--dialog-lead` | app | 0 | 18/23 → 20/25, 400 | `body-compact` |
| `body-compact--dialog-note` | app | 1 | 14/18 fix, 400 | `body-compact` |
| `title-group--profile-card-address` | app | 1 | 20/28 fix, 400 | `title-group` |
| `label--router` | app | 1 | 18/23 fix, 400 | `label` |
| `supporting--cryptex-header` | app | 2 | 14/19 → 16/22, 400 | `supporting` |
| `control--dao-name` | app | 1 | 18/28 fix, 400 | `control` |
| `control--dao-name-wide` | app | 1 | 20/28 fix, 400 | `control` |
| `supporting--sm-step-label` | app | 3 | 14/20 fix, 400 | `supporting` |
| `supporting--sm-step-label-wide` | app | 3 | 16/24 fix, 400 | `supporting` |
| `title-group--compact` | app | 2 | 16/20 fix, 400 | `title-group` |
| `title-group--wizard-intro` | app | 1 | 18/23 → 24/30, 400 | `title-group` |
| `title-item--stage-card` | app | 1 | 20/28 fix, 400 | `title-item` |
| `body--framework-leading` | app | 2 | 16/24 → 18/28, 400 | `body-lg` |
| `body--explore-hero` | app | 1 | 18/27 → 24/36, 400 | `body` |
| `body-compact--transaction-review` | app | 4 | 14/20 → 16/24, 400 | `body-compact` |
| `supporting--framework-leading-large` | app | 5 | 16/24 → 18/28, 400 | `supporting` |
| `title-item--document-default` | app | 2 | 16/24 fix, 400 | `title-item` |
| `supporting--column-heading` | app | 4 | 14/20 fix, 400 | `supporting` |
| `caption--column-heading` | app | 2 | 12/16 fix, 400 | `caption` |
| `stat--chart` | app | 1 | 18/28 fix, 400 | `stat` |
| `stat--voting-terminal` | app | 2 | 14/20 → 18/28, 400 | `stat` |
| `caption--voting-terminal` | app | 2 | 12/16 → 16/24, 400 | `caption` |
| `supporting--sm-step-value` | app | 2 | 16/24 fix, 400 | `supporting` |
| `supporting--sm-step-value-wide` | app | 2 | 18/28 fix, 400 | `supporting` |
| `supporting--indicator-xs` | app | 1 | 12/16 fix, 400 | `supporting` |
| `caption--input-hint` | app | 2 | 12/15 fix, 400 | `caption` |
| `title-item--chat` | app | 1 | 14/20 fix, 400 | `title-item` |
| `caption--chat-note` | app | 5 | 12/18 fix, 400 | `caption` |
| `title-page--chat-markdown` | app | 1 | 20/28 fix, 400 | `title-page` |
| `title-section--chat-markdown` | app | 1 | 18/28 fix, 400 | `title-section` |
| `title-group--chat-markdown` | app | 1 | 16/24 fix, 400 | `title-group` |
| `title-item--chat-markdown` | app | 1 | 16/24 fix, 400 | `title-item` |
| `supporting--chat-markdown` | app | 1 | 14/20 fix, 400 | `supporting` |
| `control-sm--chat` | app | 1 | 12/16 fix, 400 | `control-sm` |
| `body-compact--chat-message` | app | 3 | 14/23 fix, 400 | `body-compact` |
| `title-section--network-groups` | app | 2 | 16/20 → 18/23, 400 | `title-section` |
| `title-page--gate-prompt` | app | 0 | 18/23 → 20/25, 400 | `title-page` |
| `title-section--explore` | app | 2 | 24/30 → 30/38, 400 | `title-section` |
| `title-page--onboarding` | app | 2 | 30/38 → 36/45, 400 | `title-page` |
| `stat--stat-card` | app | 1 | 18/23 → 20/25, 400 | `stat` |
| `title-group--cta-card` | app | 1 | 24/30 → 30/38, 400 | `title-group` |
| `title-group--cta-card-compact` | app | 1 | 20/25 → 24/30, 400 | `title-group` |
| `title-group--small-panel` | app | 2 | 16/20 → 18/23, 400 | `title-group` |
| `title-section--chat-empty-state` | app | 1 | 18/23 → 20/25, 400 | `title-section` |
