'use client';

import dynamic from 'next/dynamic';

// Loaded when "Show roles" is first switched on: the token vocabulary it reads never reaches anyone else.
export const RoleInspectorLazy = dynamic(
    () =>
        import('./roleInspector').then((mod) => ({
            default: mod.RoleInspector,
        })),
    { ssr: false },
);
