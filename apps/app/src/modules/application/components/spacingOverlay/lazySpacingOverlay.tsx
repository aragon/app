'use client';

import dynamic from 'next/dynamic';

// Loaded when "Show spacing" is first switched on: it never reaches anyone without the debug panel.
export const SpacingOverlayLazy = dynamic(
    () =>
        import('./spacingOverlay').then((mod) => ({
            default: mod.SpacingOverlay,
        })),
    { ssr: false },
);
