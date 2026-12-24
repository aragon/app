/**
 * Width of the menus opened from the navigation (the workspace and account selectors, the user menu), passed as the
 * `contentClassNames` of a `Dropdown.Container` with `constrainContentWidth={false}`: 320px, never wider than the
 * screen minus 32px.
 */
export const navigationMenuClassNames = 'w-80 max-w-[calc(100vw-32px)]';

/**
 * Frame of the buttons opening those menus (the workspace and account selectors, the account button): border, radius,
 * 8px inset, focus ring, and the hover and active treatment. Hover changes the fill only, with no shadow, so the account
 * button matches the selectors in their group. A `group`, so the chevron can rotate on `data-state=open`.
 */
export const navigationMenuTriggerClassNames =
    'group flex w-full cursor-pointer items-center gap-nav-related--fixed-12 rounded-control border border-surface-default bg-surface-default p-inset-tight--fixed-8 text-surface-default ring-accent-focus focus-ring transition-state hover:border-surface-hover hover:bg-surface-hover active:border-surface-active active:bg-surface-active active:text-surface-active';
