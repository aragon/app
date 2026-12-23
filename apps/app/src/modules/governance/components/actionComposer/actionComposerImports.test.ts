import path from 'node:path';
import {
    listSourceFiles,
    readSource,
    sourceRoot,
    stripComments,
} from '@/shared/testUtils/sourceScanTestUtils';

// The generic composer, relative to the governance module: it only knows the account it is given.
const composerFolders = [
    'components/actionComposer',
    'components/proposalActionsEditList',
    'components/proposalActionsEditor',
    'hooks/useProposalActionsEditor',
];

// Modules that are specific to one kind of account, by any path to them.
const accountModules =
    /^(@|\.\.(\/\.\.)*)\/(plugins|actions|(modules\/)?safe)(\/|$)|\/(safeService|useIsSafeContract|daoUtils|daoActionComposerUtils|pluginMetadataActionUtils|pluginRegistryUtils|useDao\w*|useSafe\w*)(\/|$)/;

const daoServiceModule = /\/shared\/api\/daoService(\/|$)/;

const importStatement =
    /(?:\b(?:import|export)\s+([^'";]*?)\s*\bfrom\s*|\bimport\s*\(?\s*|\brequire\s*\(\s*)['"]([^'"]+)['"]/g;

/**
 * Imports of the source that tie it to one kind of account. The network is the only thing taken from the DAO service.
 */
const findAccountImports = (source: string): string[] =>
    [...stripComments(source).matchAll(importStatement)]
        .filter(([, names = '', module]) =>
            daoServiceModule.test(module)
                ? !/^(type\s*)?\{\s*(type\s+)?Network\s*,?\s*\}$/.test(names)
                : accountModules.test(module),
        )
        .map(([, , module]) => module);

describe('action composer imports', () => {
    it.each(composerFolders)('keeps %s free of DAO and Safe code', (folder) => {
        const files = listSourceFiles(
            path.join(sourceRoot, 'modules/governance', folder),
        );
        expect(files.length).toBeGreaterThan(0);

        const offending = files.flatMap((file) =>
            findAccountImports(readSource(file)).map(
                (module) => `${file} (${module})`,
            ),
        );

        if (offending.length > 0) {
            throw new Error(
                `The action composer is generic and must not import code of a DAO, a plugin or a Safe. Pass what it needs through the account (IActionComposerAccount) instead: ${offending.join(', ')}`,
            );
        }
    });

    it.each([
        "import { useDao } from '@/shared/api/daoService';",
        "import {\n    Network,\n    useAllDaoPermissions,\n} from '@/shared/api/daoService';",
        "import type { IDao } from '@/shared/api/daoService';",
        "import * as daoService from '@/shared/api/daoService';",
        "import { daoUtils } from '@/shared/utils/daoUtils';",
        "import { useDaoPlugins } from '@/shared/hooks/useDaoPlugins';",
        "import { useDaoComposerAccount } from '../../hooks/useDaoComposerAccount';",
        "import { daoActionComposerUtils } from '../../utils/daoActionComposerUtils';",
        "import type { ITokenPlugin } from '@/plugins/tokenPlugin/types';",
        "const load = () => import('@/plugins/tokenPlugin');",
        "export { useSafeComposerAccount } from '@/actions/safe/hooks/useSafeComposerAccount';",
        "import { safeService } from '@/shared/api/safeService';",
        "import { useIsSafeContract } from '@/shared/hooks/useIsSafeContract';",
        "import { tokenPlugin } from '../../../../plugins/tokenPlugin';",
        "import { safeUtils } from '../../../safe/utils/safeUtils';",
        "import { useDao } from '../../../../shared/api/daoService';",
    ])('detects %s', (source) => {
        expect(findAccountImports(source)).toHaveLength(1);
    });

    it.each([
        "import type { Network } from '@/shared/api/daoService';",
        "import { type Network } from '@/shared/api/daoService';",
        "import { ActionComposer } from '../actionComposer';",
        "// import { useDao } from '@/shared/api/daoService';",
    ])('allows %s', (source) => {
        expect(findAccountImports(source)).toEqual([]);
    });
});
