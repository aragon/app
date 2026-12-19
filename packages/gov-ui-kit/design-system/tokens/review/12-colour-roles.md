# Colour: every semantic role with its primitive

Stand: 17.12.2026. Generated from `primitives.tokens.json`, `semantic.tokens.json`, `app.tokens.json` (Today) and the preview chain of the colour theme "Next v3 sio" (`palette` → `primitives.next` → `semantic.next` → `semantic.next-v3-sio`; the v3 sio file started as a copy of Next v2, so it carries the Next v2 values plus the changes of sio). Each cell: the primitive the role resolves to, the semantic aliases on the way (via …) and the hex. «Uses» counts the class (`text-surface-primary` …) in app, kit and assistant-chat without tests and stories; 0 means unused. «=» marks roles whose colour is the same in both.

## Text (61)

| Role (class) | Uses | Today | Next v3 sio | |
|---|---|---|---|---|
| `text-accent-active-secondary-button` | 1 | color.primary.400 #3164fa | palette.aragon.600 (via text.accent.active) #0037d2 |  |
| `text-accent-active` | 1 | color.primary.600 #0037d2 | palette.aragon.600 #0037d2 | = |
| `text-accent-default` | 3 | color.primary.400 #3164fa | palette.aragon.400 #3164fa | = |
| `text-accent-hover` | 2 | color.primary.400 #3164fa | palette.aragon.500 #003bf5 |  |
| `text-accent-inverse-brand` | 1 | color.primary.50 #f5f8ff | palette.gray.0 (via text.accent.inverse) #ffffff |  |
| `text-accent-inverse` | 10 | color.neutral.0 #ffffff | palette.gray.0 #ffffff | = |
| `text-accent-primary` | 21 | color.primary.400 #3164fa | palette.aragon.400 #3164fa | = |
| `text-accent-secondary` | 0 | color.primary.900 #001f5c | palette.aragon.900 #001f5c | = |
| `text-critical-active` | 1 | color.critical.800 #901132 | palette.red.800 #9f0712 |  |
| `text-critical-default` | 2 | color.critical.800 #901132 | palette.red.800 #9f0712 |  |
| `text-critical-hover-attachment` | 1 | color.critical.600 #d62736 | palette.red.800 (via text.critical.hover) #9f0712 |  |
| `text-critical-hover` | 1 | color.critical.800 #901132 | palette.red.800 #9f0712 |  |
| `text-critical-primary-input` | 1 | color.critical.600 #d62736 | palette.red.700 (via text.critical.primary) #c10007 |  |
| `text-critical-primary-message` | 5 | color.critical.600 #d62736 | palette.red.700 (via text.critical.primary) #c10007 |  |
| `text-critical-primary-title` | 1 | color.critical.600 #d62736 | palette.red.700 (via text.critical.primary) #c10007 |  |
| `text-critical-primary-tx-error` | 3 | color.critical.700 #b31b35 | palette.red.700 (via text.critical.primary) #c10007 |  |
| `text-critical-primary` | 17 | color.critical.800 #901132 | palette.red.700 #c10007 |  |
| `text-critical-secondary` | 1 | color.critical.900 #770a30 | palette.red.900 #82181a |  |
| `text-info-primary-title` | 1 | color.info.600 #1588b9 | palette.blue.700 (via text.info.primary) #007595 |  |
| `text-info-primary` | 5 | color.info.800 #09497d | palette.blue.700 #007595 |  |
| `text-info-secondary` | 1 | color.info.900 #053467 | palette.blue.900 #104e64 |  |
| `text-link-active-action` | 1 | color.primary.800 #002985 | palette.aragon.800 (via text.link.active) #002985 | = |
| `text-link-active` | 2 | color.primary.700 #0031ad | palette.aragon.800 #002985 |  |
| `text-link-default` | 6 | color.primary.400 #3164fa | palette.aragon.400 #3164fa | = |
| `text-link-hover-action` | 3 | color.primary.600 #0037d2 | palette.aragon.600 (via text.link.hover) #0037d2 | = |
| `text-link-hover` | 3 | color.primary.500 #003bf5 | palette.aragon.600 #0037d2 |  |
| `text-link-secondary-active` | 2 | color.neutral.800 #323f4b | palette.gray.900 #171717 |  |
| `text-link-secondary-default` | 4 | color.neutral.500 #616e7c | palette.gray.600 #525252 |  |
| `text-link-secondary-hover-nav` | 3 | color.neutral.800 #323f4b | palette.gray.800 #262626 |  |
| `text-link-secondary-hover` | 2 | color.neutral.600 #52606d | palette.gray.600 #525252 |  |
| `text-success-active` | 1 | color.success.800 #467603 | palette.green.800 #016630 |  |
| `text-success-default` | 1 | color.success.800 #467603 | palette.green.800 #016630 |  |
| `text-success-hover` | 1 | color.success.800 #467603 | palette.green.800 #016630 |  |
| `text-success-primary-title` | 1 | color.success.600 #74af07 | palette.green.700 (via text.success.primary) #008236 |  |
| `text-success-primary` | 14 | color.success.800 #467603 | palette.green.700 #008236 |  |
| `text-success-secondary` | 1 | color.success.900 #366101 | palette.green.900 #0d542b |  |
| `text-surface-active` | 8 | color.neutral.800 #323f4b | palette.gray.700 #404040 |  |
| `text-surface-default-attachment` | 1 | color.neutral.800 #323f4b | palette.gray.500 (via text.surface.default) #737373 |  |
| `text-surface-default-wizard` | 1 | color.neutral.300 #9aa5b1 | palette.gray.500 (via text.surface.default) #737373 |  |
| `text-surface-default` | 15 | color.neutral.500 #616e7c | palette.gray.500 #737373 |  |
| `text-surface-disabled` | 15 | color.neutral.300 #9aa5b1 | palette.gray.400 #a1a1a1 |  |
| `text-surface-hover-label` | 7 | color.neutral.800 #323f4b | palette.gray.600 (via text.surface.hover) #525252 |  |
| `text-surface-hover` | 1 | color.neutral.500 #616e7c | palette.gray.600 #525252 |  |
| `text-surface-inverse` | 1 | color.neutral.50 #f5f7fa | palette.gray.50 #fafafa |  |
| `text-surface-placeholder` | 5 | color.neutral.300 #9aa5b1 | palette.gray.500 #737373 |  |
| `text-surface-primary-detail` | 3 | color.neutral.700 #3e4c59 | palette.gray.800 (via text.surface.primary) #262626 |  |
| `text-surface-primary-panel-title` | 3 | color.neutral.900 #1f2933 | palette.gray.800 (via text.surface.primary) #262626 |  |
| `text-surface-primary` | 196 | color.neutral.800 #323f4b | palette.gray.800 #262626 |  |
| `text-surface-secondary-ticket` | 2 | color.neutral.600 #52606d | palette.gray.600 (via text.surface.secondary) #525252 |  |
| `text-surface-secondary` | 306 | color.neutral.500 #616e7c | palette.gray.600 #525252 |  |
| `text-surface-selected-label` | 2 | color.neutral.800 #323f4b | palette.gray.900 #171717 |  |
| `text-surface-selected` | 1 | color.primary.400 #3164fa | palette.aragon.400 #3164fa | = |
| `text-surface-tertiary-hint` | 6 | color.neutral.300 #9aa5b1 | palette.gray.500 (via text.surface.tertiary) #737373 |  |
| `text-surface-tertiary` | 38 | color.neutral.400 #7b8794 | palette.gray.500 #737373 |  |
| `text-warning-active` | 1 | color.warning.800 #93430f | palette.orange.800 #9f2d00 |  |
| `text-warning-default` | 1 | color.warning.800 #93430f | palette.orange.800 #9f2d00 |  |
| `text-warning-hover` | 1 | color.warning.800 #93430f | palette.orange.800 #9f2d00 |  |
| `text-warning-primary-input` | 1 | color.warning.600 #db7d24 | palette.orange.700 (via text.warning.primary) #ca3500 |  |
| `text-warning-primary-title` | 1 | color.warning.600 #db7d24 | palette.orange.700 (via text.warning.primary) #ca3500 |  |
| `text-warning-primary` | 11 | color.warning.800 #93430f | palette.orange.700 #ca3500 |  |
| `text-warning-secondary` | 1 | color.warning.900 #7a3009 | palette.orange.900 #7e2a0c |  |

## Icons (56)

| Role (class) | Uses | Today | Next v3 sio | |
|---|---|---|---|---|
| `icon-accent-active-action` | 1 | color.primary.700 #0031ad | palette.aragon.600 (via icon.accent.active) #0037d2 |  |
| `icon-accent-active` | 4 | color.primary.400 #3164fa | palette.aragon.600 #0037d2 |  |
| `icon-accent-default` | 4 | color.primary.300 #628cfe | palette.aragon.300 #628cfe | = |
| `icon-accent-hover-action` | 1 | color.primary.500 #003bf5 | palette.aragon.400 (via icon.accent.hover) #3164fa |  |
| `icon-accent-hover` | 5 | color.primary.400 #3164fa | palette.aragon.400 #3164fa | = |
| `icon-accent-inverse` | 2 | color.neutral.0 #ffffff | palette.gray.0 #ffffff | = |
| `icon-accent-primary` | 3 | color.primary.400 #3164fa | palette.aragon.400 #3164fa | = |
| `icon-accent-secondary` | 0 | color.primary.100 #c4d7ff | palette.aragon.100 #c4d7ff | = |
| `icon-accent-selected` | 6 | color.primary.400 #3164fa | palette.aragon.400 #3164fa | = |
| `icon-accent-tertiary` | 0 | color.primary.900 #001f5c | palette.aragon.900 #001f5c | = |
| `icon-brand-primary` | 3 | color.primary.400 #3164fa | palette.aragon.400 #3164fa | = |
| `icon-brand-secondary` | 0 | color.primary.100 #c4d7ff | palette.aragon.100 #c4d7ff | = |
| `icon-brand-tertiary` | 0 | color.primary.800 #002985 | palette.aragon.800 #002985 | = |
| `icon-critical-active` | 1 | color.critical.600 #d62736 | palette.red.700 #c10007 |  |
| `icon-critical-default` | 2 | color.critical.500 #f93636 | palette.red.600 #e7000b |  |
| `icon-critical-hover` | 2 | color.critical.600 #d62736 | palette.red.700 #c10007 |  |
| `icon-critical-primary-avatar` | 1 | color.critical.600 #d62736 | palette.red.600 (via icon.critical.primary) #e7000b |  |
| `icon-critical-primary-chat` | 2 | color.critical.600 #d62736 | palette.red.600 (via icon.critical.primary) #e7000b |  |
| `icon-critical-primary-input` | 1 | color.critical.600 #d62736 | palette.red.600 (via icon.critical.primary) #e7000b |  |
| `icon-critical-primary` | 4 | color.critical.500 #f93636 | palette.red.600 #e7000b |  |
| `icon-critical-secondary` | 0 | color.critical.100 #fee4d6 | palette.red.100 #ffe2e2 |  |
| `icon-info-primary-avatar` | 1 | color.info.600 #1588b9 | palette.blue.600 (via icon.info.primary) #0092b8 |  |
| `icon-info-primary` | 2 | color.info.500 #1eadd8 | palette.blue.600 #0092b8 |  |
| `icon-info-secondary` | 0 | color.info.100 #d1fdfa | palette.blue.100 #cefafe |  |
| `icon-success-active` | 1 | color.success.600 #74af07 | palette.green.700 #008236 |  |
| `icon-success-default` | 1 | color.success.500 #8ecc0a | palette.green.600 #00a63e |  |
| `icon-success-hover` | 1 | color.success.600 #74af07 | palette.green.700 #008236 |  |
| `icon-success-primary-avatar` | 1 | color.success.600 #74af07 | palette.green.600 (via icon.success.primary) #00a63e |  |
| `icon-success-primary-chat` | 1 | color.success.600 #74af07 | palette.green.600 (via icon.success.primary) #00a63e |  |
| `icon-success-primary` | 2 | color.success.500 #8ecc0a | palette.green.600 #00a63e |  |
| `icon-success-secondary` | 0 | color.success.100 #f3fccc | palette.green.100 #dcfce7 |  |
| `icon-surface-active-control` | 2 | color.neutral.600 #52606d | palette.gray.800 (via icon.surface.active) #262626 |  |
| `icon-surface-active` | 2 | color.neutral.500 #616e7c | palette.gray.800 #262626 |  |
| `icon-surface-default-asset-transfer` | 1 | color.primary.300 #628cfe | palette.gray.400 (via icon.surface.default) #a1a1a1 |  |
| `icon-surface-default-card` | 2 | color.neutral.500 #616e7c | palette.gray.400 (via icon.surface.default) #a1a1a1 |  |
| `icon-surface-default-clear` | 1 | color.neutral.600 #52606d | palette.gray.400 (via icon.surface.default) #a1a1a1 |  |
| `icon-surface-default-control` | 3 | color.neutral.400 #7b8794 | palette.gray.400 (via icon.surface.default) #a1a1a1 |  |
| `icon-surface-default-tab` | 2 | color.neutral.500 #616e7c | palette.gray.400 (via icon.surface.default) #a1a1a1 |  |
| `icon-surface-default` | 11 | color.neutral.300 #9aa5b1 | palette.gray.400 #a1a1a1 |  |
| `icon-surface-disabled-accordion` | 1 | color.neutral.100 #e4e7eb | palette.gray.300 (via icon.surface.disabled) #d4d4d4 |  |
| `icon-surface-disabled-control` | 2 | color.neutral.200 #cbd2d9 | palette.gray.300 (via icon.surface.disabled) #d4d4d4 |  |
| `icon-surface-disabled` | 7 | color.neutral.300 #9aa5b1 | palette.gray.300 #d4d4d4 |  |
| `icon-surface-hover-control` | 1 | color.neutral.600 #52606d | palette.gray.600 (via icon.surface.hover) #525252 |  |
| `icon-surface-hover-tab` | 1 | color.neutral.300 #9aa5b1 | palette.gray.600 (via icon.surface.hover) #525252 |  |
| `icon-surface-hover` | 2 | color.neutral.500 #616e7c | palette.gray.600 #525252 |  |
| `icon-surface-primary-item` | 2 | color.neutral.500 #616e7c | palette.gray.500 (via icon.surface.primary) #737373 |  |
| `icon-surface-primary` | 3 | color.neutral.400 #7b8794 | palette.gray.500 #737373 |  |
| `icon-surface-secondary` | 6 | color.neutral.300 #9aa5b1 | palette.gray.500 #737373 |  |
| `icon-surface-selected` | 1 | color.primary.400 #3164fa | palette.gray.700 #404040 |  |
| `icon-warning-active` | 1 | color.warning.600 #db7d24 | palette.orange.700 #ca3500 |  |
| `icon-warning-default` | 2 | color.warning.500 #ff9f32 | palette.orange.600 #f54900 |  |
| `icon-warning-hover` | 2 | color.warning.600 #db7d24 | palette.orange.700 #ca3500 |  |
| `icon-warning-primary-avatar` | 1 | color.warning.600 #db7d24 | palette.orange.600 (via icon.warning.primary) #f54900 |  |
| `icon-warning-primary-input` | 1 | color.warning.600 #db7d24 | palette.orange.600 (via icon.warning.primary) #f54900 |  |
| `icon-warning-primary` | 5 | color.warning.500 #ff9f32 | palette.orange.600 #f54900 |  |
| `icon-warning-secondary` | 0 | color.warning.100 #fff3d6 | palette.orange.100 #ffedd4 |  |

## Backgrounds (70)

| Role (class) | Uses | Today | Next v3 sio | |
|---|---|---|---|---|
| `bg-accent-active-inverse` | 2 | color.neutral.0 #ffffff | palette.gray.0 #ffffff | = |
| `bg-accent-active` | 1 | color.primary.800 #002985 | palette.aragon.600 #0037d2 |  |
| `bg-accent-default-inverse` | 2 | color.neutral.0 #ffffff | palette.gray.0 #ffffff | = |
| `bg-accent-default` | 2 | color.primary.400 #3164fa | palette.aragon.400 #3164fa | = |
| `bg-accent-hover-inverse` | 2 | color.primary.50 #f5f8ff | palette.gray.50 #fafafa |  |
| `bg-accent-hover` | 2 | color.primary.500 #003bf5 | palette.aragon.500 #003bf5 | = |
| `bg-accent-solid-ping` | 1 | color.primary.500 #003bf5 | palette.aragon.400 (via bg.accent.solid) #3164fa |  |
| `bg-accent-solid` | 6 | color.primary.400 #3164fa | palette.aragon.400 #3164fa | = |
| `bg-accent-subtle` | 4 | color.primary.50 #f5f8ff | palette.aragon.50 #f5f8ff | = |
| `bg-accent-transparent-active` | 1 |  #3164fa α0.08 | palette.aragon.400a8 #3164fa α0.0784313725490196 |  |
| `bg-accent-transparent-default` | 0 |  #c4d7ff α0.01 | palette.aragon.100a1 #f5f8ff α0.011764705882352941 |  |
| `bg-accent-transparent-hover` | 1 |  #3164fa α0.04 | palette.aragon.400a4 #3164fa α0.0392156862745098 |  |
| `bg-body-sidebar` | 1 | color.neutral.25 #fafbfd | palette.gray.50 (via bg.body) #fafafa |  |
| `bg-body` | 1 | color.neutral.50 #f5f7fa | palette.gray.50 #fafafa |  |
| `bg-brand-solid` | 3 | color.primary.400 #3164fa | palette.aragon.400 #3164fa | = |
| `bg-brand-subtle` | 0 | color.primary.50 #f5f8ff | palette.aragon.50 #f5f8ff | = |
| `bg-critical-active` | 1 | color.neutral.0 #ffffff | palette.gray.0 #ffffff | = |
| `bg-critical-default` | 1 | color.critical.100 #fee4d6 | palette.red.50 #fef2f2 |  |
| `bg-critical-hover` | 1 | color.critical.100 #fee4d6 | palette.red.100 #ffe2e2 |  |
| `bg-critical-secondary` | 0 | color.critical.100 #fee4d6 | palette.red.50 #fef2f2 |  |
| `bg-critical-solid` | 2 | color.critical.500 #f93636 | palette.red.600 #e7000b |  |
| `bg-critical-subtle-tag` | 1 | color.critical.200 #fec3ae | palette.red.100 (via bg.critical.subtle) #ffe2e2 |  |
| `bg-critical-subtle` | 5 | color.critical.100 #fee4d6 | palette.red.100 #ffe2e2 |  |
| `bg-info-secondary` | 0 | color.info.100 #d1fdfa | palette.blue.50 #ecfeff |  |
| `bg-info-solid-tooltip` | 1 | color.info.300 #75e8f3 | palette.blue.300 #53eafd |  |
| `bg-info-solid` | 1 | color.info.500 #1eadd8 | palette.blue.600 #0092b8 |  |
| `bg-info-subtle-tag` | 1 | color.info.200 #a4f9fb | palette.blue.100 (via bg.info.subtle) #cefafe |  |
| `bg-info-subtle` | 3 | color.info.100 #d1fdfa | palette.blue.100 #cefafe |  |
| `bg-success-active` | 1 | color.neutral.0 #ffffff | palette.gray.0 #ffffff | = |
| `bg-success-default` | 1 | color.success.100 #f3fccc | palette.green.50 #f0fdf4 |  |
| `bg-success-hover` | 1 | color.success.100 #f3fccc | palette.green.100 #dcfce7 |  |
| `bg-success-secondary` | 0 | color.success.100 #f3fccc | palette.green.50 #f0fdf4 |  |
| `bg-success-solid-progress` | 1 | color.success.400 #b2e040 | palette.green.700 #008236 |  |
| `bg-success-solid-tooltip` | 1 | color.success.300 #ccef66 | palette.green.300 #7bf1a8 |  |
| `bg-success-solid` | 1 | color.success.500 #8ecc0a | palette.green.600 #00a63e |  |
| `bg-success-subtle-tag` | 1 | color.success.200 #e4f99a | palette.green.100 (via bg.success.subtle) #dcfce7 |  |
| `bg-success-subtle` | 1 | color.success.100 #f3fccc | palette.green.100 #dcfce7 |  |
| `bg-surface-active-control` | 5 | color.neutral.50 #f5f7fa | palette.gray.0 (via bg.surface.active) #ffffff |  |
| `bg-surface-active` | 5 | color.neutral.0 #ffffff | palette.gray.0 #ffffff | = |
| `bg-surface-default` | 28 | color.neutral.0 #ffffff | palette.gray.0 #ffffff | = |
| `bg-surface-disabled-inverse` | 0 | color.neutral.0 #ffffff | palette.gray.0 #ffffff | = |
| `bg-surface-disabled` | 11 | color.neutral.100 #e4e7eb | palette.gray.100 #f5f5f5 |  |
| `bg-surface-ghost-hover` | 1 | color.neutral.0 #ffffff | palette.gray.0 #ffffff | = |
| `bg-surface-hover-icon-button` | 1 | color.neutral.100 #e4e7eb | palette.gray.100 (via bg.surface.hover) #f5f5f5 |  |
| `bg-surface-hover-inverse` | 0 | color.neutral.0 #ffffff | palette.gray.0 #ffffff | = |
| `bg-surface-hover-lift` | 4 | color.neutral.0 #ffffff | palette.gray.100 (via bg.surface.hover) #f5f5f5 |  |
| `bg-surface-hover` | 11 | color.neutral.50 #f5f7fa | palette.gray.100 #f5f5f5 |  |
| `bg-surface-primary-inverse` | 2 | color.neutral.400 #7b8794 | palette.gray.500 #737373 |  |
| `bg-surface-primary` | 63 | color.neutral.0 #ffffff | palette.gray.0 #ffffff | = |
| `bg-surface-secondary-inverse` | 0 | color.neutral.500 #616e7c | palette.gray.600 #525252 |  |
| `bg-surface-secondary-skeleton` | 9 | color.neutral.200 #cbd2d9 | palette.gray.100 (via bg.surface.secondary) #f5f5f5 |  |
| `bg-surface-secondary` | 34 | color.neutral.50 #f5f7fa | palette.gray.100 #f5f5f5 |  |
| `bg-surface-selected` | 2 | color.neutral.50 #f5f7fa | palette.gray.100 #f5f5f5 |  |
| `bg-surface-tertiary-avatar` | 3 | color.neutral.200 #cbd2d9 | palette.gray.200 (via bg.surface.tertiary) #e5e5e5 |  |
| `bg-surface-tertiary-inverse` | 1 | color.neutral.800 #323f4b | palette.gray.800 #262626 |  |
| `bg-surface-tertiary` | 22 | color.neutral.100 #e4e7eb | palette.gray.200 #e5e5e5 |  |
| `bg-surface-transparent-active-item` | 1 |  #7b8794 α0.08 | palette.gray.800a8 (via bg.surface.transparent-active) #262626 α0.0784313725490196 |  |
| `bg-surface-transparent-active` | 1 |  #323f4b α0.08 | palette.gray.800a8 #262626 α0.0784313725490196 |  |
| `bg-surface-transparent-default` | 0 |  #ffffff α0.01 | palette.gray.0a1 #ffffff α0.011764705882352941 |  |
| `bg-surface-transparent-hover` | 3 |  #323f4b α0.04 | palette.gray.800a4 #262626 α0.0392156862745098 |  |
| `bg-surface-transparent-selected` | 0 | color.neutral.0 #ffffff | palette.gray.0 #ffffff | = |
| `bg-surface-transparent` | 0 |  #ffffff α0 | palette.gray.0a0 #ffffff α0 | = |
| `bg-warning-active` | 1 | color.neutral.0 #ffffff | palette.gray.0 #ffffff | = |
| `bg-warning-default` | 1 | color.warning.100 #fff3d6 | palette.orange.50 #fff7ed |  |
| `bg-warning-hover` | 1 | color.warning.100 #fff3d6 | palette.orange.100 #ffedd4 |  |
| `bg-warning-secondary` | 0 | color.warning.100 #fff3d6 | palette.orange.50 #fff7ed |  |
| `bg-warning-solid-tooltip` | 1 | color.warning.300 #ffd083 | palette.orange.300 #ffb86a |  |
| `bg-warning-solid` | 1 | color.warning.500 #ff9f32 | palette.orange.600 #f54900 |  |
| `bg-warning-subtle-tag` | 2 | color.warning.200 #ffe4ad | palette.orange.100 (via bg.warning.subtle) #ffedd4 |  |
| `bg-warning-subtle` | 5 | color.warning.100 #fff3d6 | palette.orange.100 #ffedd4 |  |

## Borders (63)

| Role (class) | Uses | Today | Next v3 sio | |
|---|---|---|---|---|
| `border-accent-active` | 10 | color.primary.400 #3164fa | palette.aragon.300 #628cfe |  |
| `border-accent-default` | 3 | color.primary.100 #c4d7ff | palette.aragon.100 #c4d7ff | = |
| `border-accent-fill-active` | 1 | color.primary.800 (via bg.accent.active) #002985 | palette.aragon.600 (via bg.accent.active) #0037d2 |  |
| `border-accent-fill-hover` | 1 | color.primary.500 (via bg.accent.hover) #003bf5 | palette.aragon.500 (via bg.accent.hover) #003bf5 | = |
| `border-accent-fill` | 1 | color.primary.400 (via bg.accent.default) #3164fa | palette.aragon.400 (via bg.accent.default) #3164fa | = |
| `border-accent-hover` | 2 | color.primary.200 #93b2ff | palette.aragon.200 #93b2ff | = |
| `border-accent-primary-cta` | 1 | color.primary.200 #93b2ff | palette.aragon.300 (via border.accent.primary) #628cfe |  |
| `border-accent-primary-inverse` | 1 | color.primary.300 #628cfe | palette.aragon.300 #628cfe | = |
| `border-accent-primary-terminal` | 1 | color.primary.100 #c4d7ff | palette.aragon.300 (via border.accent.primary) #628cfe |  |
| `border-accent-primary` | 0 | color.primary.300 #628cfe | palette.aragon.300 #628cfe | = |
| `border-accent-secondary-inverse` | 0 | color.neutral.0 #ffffff | palette.gray.0 #ffffff | = |
| `border-accent-secondary` | 1 | color.primary.400 #3164fa | palette.aragon.400 #3164fa | = |
| `border-critical-active-control` | 2 | color.critical.500 #f93636 | palette.red.700 (via border.critical.active) #c10007 |  |
| `border-critical-active` | 2 | color.critical.600 #d62736 | palette.red.700 #c10007 |  |
| `border-critical-default-input` | 2 | color.critical.500 #f93636 | palette.red.600 #e7000b |  |
| `border-critical-default` | 1 | color.critical.300 #fd9a86 | palette.red.400 #ff6467 |  |
| `border-critical-hover-input` | 2 | color.critical.600 #d62736 | palette.red.700 #c10007 |  |
| `border-critical-hover` | 1 | color.critical.500 #f93636 | palette.red.500 #fb2c36 |  |
| `border-critical-primary-chat-error` | 1 | color.critical.300 #fd9a86 | palette.red.400 (via border.critical.primary) #ff6467 |  |
| `border-critical-primary-dispatch` | 1 | color.critical.200 #fec3ae | palette.red.400 (via border.critical.primary) #ff6467 |  |
| `border-critical-primary-input` | 1 | color.critical.600 #d62736 | palette.red.400 (via border.critical.primary) #ff6467 |  |
| `border-critical-primary-spinner` | 1 | color.critical.300 #fd9a86 | palette.red.400 (via border.critical.primary) #ff6467 |  |
| `border-critical-primary` | 3 | color.critical.400 #fb7467 | palette.red.400 #ff6467 |  |
| `border-critical-secondary` | 0 | color.critical.800 #901132 | palette.red.900 #82181a |  |
| `border-info-primary` | 1 | color.info.400 #52cfe7 | palette.blue.400 #00d3f2 |  |
| `border-success-active-control` | 1 | color.success.500 #8ecc0a | palette.green.700 (via border.success.active) #008236 |  |
| `border-success-active` | 1 | color.success.600 #74af07 | palette.green.700 #008236 |  |
| `border-success-default` | 2 | color.success.300 #ccef66 | palette.green.400 #05df72 |  |
| `border-success-hover` | 1 | color.success.500 #8ecc0a | palette.green.500 #00c950 |  |
| `border-success-primary` | 1 | color.success.400 #b2e040 | palette.green.400 #05df72 |  |
| `border-success-secondary` | 0 | color.success.800 #467603 | palette.green.900 #0d542b |  |
| `border-surface-active-accordion` | 1 | color.neutral.200 #cbd2d9 | palette.gray.400 (via border.surface.active) #a1a1a1 |  |
| `border-surface-active-card` | 2 | color.neutral.300 #9aa5b1 | palette.gray.400 (via border.surface.active) #a1a1a1 |  |
| `border-surface-active-control` | 2 | color.neutral.200 #cbd2d9 | palette.gray.400 (via border.surface.active) #a1a1a1 |  |
| `border-surface-active` | 4 | color.neutral.400 #7b8794 | palette.gray.400 #a1a1a1 |  |
| `border-surface-default-composer` | 1 | color.neutral.200 #cbd2d9 | palette.gray.200 (via border.surface.default) #e5e5e5 |  |
| `border-surface-default-graph-node` | 1 | color.neutral.300 #9aa5b1 | palette.gray.200 (via border.surface.default) #e5e5e5 |  |
| `border-surface-default-switch` | 1 | color.neutral.200 #cbd2d9 | palette.gray.200 (via border.surface.default) #e5e5e5 |  |
| `border-surface-default` | 25 | color.neutral.100 #e4e7eb | palette.gray.200 #e5e5e5 |  |
| `border-surface-disabled-card` | 2 | color.neutral.300 #9aa5b1 | palette.gray.300 (via border.surface.disabled) #d4d4d4 |  |
| `border-surface-disabled-item` | 2 | color.neutral.100 #e4e7eb | palette.gray.300 (via border.surface.disabled) #d4d4d4 |  |
| `border-surface-disabled-toggle` | 2 | color.neutral.100 #e4e7eb | palette.gray.300 (via border.surface.disabled) #d4d4d4 |  |
| `border-surface-disabled` | 7 | color.neutral.200 #cbd2d9 | palette.gray.300 #d4d4d4 |  |
| `border-surface-fill-disabled` | 1 | color.neutral.100 (via bg.surface.disabled) #e4e7eb | palette.gray.100 (via bg.surface.disabled) #f5f5f5 |  |
| `border-surface-hover-graph-node` | 1 | color.primary.300 #628cfe | palette.gray.300 (via border.surface.hover) #d4d4d4 |  |
| `border-surface-hover-tab` | 0 | color.neutral.800 #323f4b | palette.gray.300 (via border.surface.hover) #d4d4d4 |  |
| `border-surface-hover` | 19 | color.neutral.200 #cbd2d9 | palette.gray.300 #d4d4d4 |  |
| `border-surface-open` | 2 | color.neutral.300 #9aa5b1 | palette.gray.300 #d4d4d4 |  |
| `border-surface-primary` | 4 | color.neutral.100 #e4e7eb | palette.gray.200 #e5e5e5 |  |
| `border-surface-secondary-panel` | 5 | color.neutral.200 #cbd2d9 | palette.gray.200 (via border.surface.secondary) #e5e5e5 |  |
| `border-surface-secondary` | 98 | color.neutral.100 #e4e7eb | palette.gray.200 #e5e5e5 |  |
| `border-surface-selected` | 20 | color.primary.400 #3164fa | palette.aragon.400 #3164fa | = |
| `border-warning-active-control` | 1 | color.warning.500 #ff9f32 | palette.orange.700 (via border.warning.active) #ca3500 |  |
| `border-warning-active` | 2 | color.warning.600 #db7d24 | palette.orange.700 #ca3500 |  |
| `border-warning-default-input` | 1 | color.warning.500 #ff9f32 | palette.orange.600 #f54900 |  |
| `border-warning-default` | 2 | color.warning.300 #ffd083 | palette.orange.400 #ff8904 |  |
| `border-warning-hover-file-avatar` | 1 | color.warning.400 #ffbe65 | palette.orange.500 (via border.warning.hover) #ff6900 |  |
| `border-warning-hover-input` | 1 | color.warning.600 #db7d24 | palette.orange.700 #ca3500 |  |
| `border-warning-hover` | 1 | color.warning.500 #ff9f32 | palette.orange.500 #ff6900 |  |
| `border-warning-primary-input` | 1 | color.warning.600 #db7d24 | palette.orange.400 (via border.warning.primary) #ff8904 |  |
| `border-warning-primary-spinner` | 1 | color.warning.300 #ffd083 | palette.orange.400 (via border.warning.primary) #ff8904 |  |
| `border-warning-primary` | 1 | color.warning.400 #ffbe65 | palette.orange.400 #ff8904 |  |
| `border-warning-secondary` | 0 | color.warning.800 #93430f | palette.orange.900 #7e2a0c |  |

## Rings (4)

| Role (class) | Uses | Today | Next v3 sio | |
|---|---|---|---|---|
| `ring-accent-focus` | 36 | color.primary.200 #93b2ff | palette.aragon.400 #3164fa |  |
| `ring-critical-focus` | 2 | color.critical.200 #fec3ae | palette.red.600 #e7000b |  |
| `ring-success-focus` | 1 | color.success.200 #e4f99a | palette.green.600 #00a63e |  |
| `ring-warning-focus` | 3 | color.warning.200 #ffe4ad | palette.orange.600 #f54900 |  |

## Primitives

**Today: `color.*`**

| Scale | Steps |
|---|---|
| primary | 50 #f5f8ff · 100 #c4d7ff · 200 #93b2ff · 300 #628cfe · 400 #3164fa · 500 #003bf5 · 600 #0037d2 · 700 #0031ad · 800 #002985 · 900 #001f5c |
| neutral | 0 #ffffff · 25 #fafbfd · 50 #f5f7fa · 100 #e4e7eb · 200 #cbd2d9 · 300 #9aa5b1 · 400 #7b8794 · 500 #616e7c · 600 #52606d · 700 #3e4c59 · 800 #323f4b · 900 #1f2933 |
| info | 100 #d1fdfa · 200 #a4f9fb · 300 #75e8f3 · 400 #52cfe7 · 500 #1eadd8 · 600 #1588b9 · 700 #0f669b · 800 #09497d · 900 #053467 |
| success | 100 #f3fccc · 200 #e4f99a · 300 #ccef66 · 400 #b2e040 · 500 #8ecc0a · 600 #74af07 · 700 #5c9205 · 800 #467603 · 900 #366101 |
| warning | 100 #fff3d6 · 200 #ffe4ad · 300 #ffd083 · 400 #ffbe65 · 500 #ff9f32 · 600 #db7d24 · 700 #b75e19 · 800 #93430f · 900 #7a3009 |
| critical | 100 #fee4d6 · 200 #fec3ae · 300 #fd9a86 · 400 #fb7467 · 500 #f93636 · 600 #d62736 · 700 #b31b35 · 800 #901132 · 900 #770a30 |
| transparent | undefined #000000 α0 |

**Next v3 sio: `palette.*`**

| Scale | Steps |
|---|---|
| gray | 0 #ffffff · 50 #fafafa · 100 #f5f5f5 · 200 #e5e5e5 · 300 #d4d4d4 · 400 #a1a1a1 · 500 #737373 · 600 #525252 · 700 #404040 · 800 #262626 · 900 #171717 · 950 #0a0a0a |
| aragon | 50 #f5f8ff · 100 #c4d7ff · 200 #93b2ff · 300 #628cfe · 400 #3164fa · 500 #003bf5 · 600 #0037d2 · 700 #0031ad · 800 #002985 · 900 #001f5c |
| green | 50 #f0fdf4 · 100 #dcfce7 · 200 #b9f8cf · 300 #7bf1a8 · 400 #05df72 · 500 #00c950 · 600 #00a63e · 700 #008236 · 800 #016630 · 900 #0d542b · 950 #032e15 |
| orange | 50 #fff7ed · 100 #ffedd4 · 200 #ffd6a7 · 300 #ffb86a · 400 #ff8904 · 500 #ff6900 · 600 #f54900 · 700 #ca3500 · 800 #9f2d00 · 900 #7e2a0c · 950 #441306 |
| red | 50 #fef2f2 · 100 #ffe2e2 · 200 #ffc9c9 · 300 #ffa2a2 · 400 #ff6467 · 500 #fb2c36 · 600 #e7000b · 700 #c10007 · 800 #9f0712 · 900 #82181a · 950 #460809 |
| blue | 50 #ecfeff · 100 #cefafe · 200 #a2f4fd · 300 #53eafd · 400 #00d3f2 · 500 #00b8db · 600 #0092b8 · 700 #007595 · 800 #005f78 · 900 #104e64 · 950 #053345 |

