// The `next/navigation` alias points to the client-hooks wrapper, which cannot re-export server functions.
import { notFound } from 'next/navigation-original';

/**
 * Any path below an account that has no page — a typo, a page not built yet, or `create` alone, the parent of the
 * wizards.
 *
 * Matching the URL here rather than letting it match no route at all is what keeps the 404 inside the workspace:
 * an unmatched URL is handled by the root not-found boundary, which renders under the root layout alone and
 * therefore without the workspace navigation. Raised from here it reaches `(workspace)/not-found.tsx`, which renders
 * inside the workspace layout. A real page wins over this catch-all, being more specific, the wizards of the other
 * route group included.
 */
export const WorkspaceSectionNotFoundPage = () => notFound();
