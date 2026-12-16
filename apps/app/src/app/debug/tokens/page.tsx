import { notFound } from 'next/navigation-original';
import { TokenAliasComparePage } from '@/modules/application/pages/tokenAliasComparePage';
import { featureFlags } from '@/shared/featureFlags';

// Reads the token source on every request, so a `pnpm tokens:generate` shows on reload.
export const dynamic = 'force-dynamic';

const DebugTokensPage = async () => {
    if (!(await featureFlags.isEnabled('debugPanel'))) {
        notFound();
    }

    return <TokenAliasComparePage />;
};

export default DebugTokensPage;
