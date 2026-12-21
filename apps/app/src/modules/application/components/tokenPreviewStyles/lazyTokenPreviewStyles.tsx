'use client';

import dynamic from 'next/dynamic';

/**
 * The stylesheet of the token preview modes in a chunk of its own, rendered only on the pages that need it: those
 * whose document root carries a mode (a Sio feature flag is on) and those with the debug panel, which switches modes
 * at runtime. Rendered on the server, it puts the stylesheet's link in the document head, so a flagged mode applies
 * from the first paint.
 */
export const TokenPreviewStylesLazy = dynamic(() =>
    import('./tokenPreviewStyles').then((mod) => ({
        default: mod.TokenPreviewStyles,
    })),
);
