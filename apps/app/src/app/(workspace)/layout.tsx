import type { Metadata } from 'next';
import { LayoutWorkspace } from '@/modules/application/components/layouts/layoutWorkspace';

// The workspace pages render once the client has resolved the workspace from local storage, so a page that does not
// exist (an unknown account, a mistyped path) shows "Page not found" only after hydration and answers 200. Kept out
// of search indexes, which would otherwise keep those, and which have nothing to find in a per-browser workspace.
export const metadata: Metadata = { robots: { index: false } };

export default LayoutWorkspace;
