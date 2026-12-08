import { Network } from '@/shared/api/daoService';
import { generateDao } from '@/shared/testUtils';
import type { IDaoHeaderAction } from '@/shared/utils/daoUtils';
import { getActions } from './actions';

describe('cryptex header actions', () => {
    const dao = generateDao({
        network: Network.ETHEREUM_MAINNET,
        address: '0xA941b1C1D9aDC88C9241aA3ACA59E8B8f0386419',
        ens: 'cryptex.dao.eth',
    });
    const externalTitles = [
        'app.daos.cryptex.cryptexPageHeader.actions.getCtx.title',
    ];

    const getHref = (actions: IDaoHeaderAction[], title: string) =>
        actions.find((action) => action.title === title)?.href;

    it('links the internal actions to the pages of the DAO on a DAO route', () => {
        const actions = getActions(dao, { kind: 'dao' });

        expect(
            getHref(
                actions,
                'app.daos.cryptex.cryptexPageHeader.actions.stake.title',
            ),
        ).toEqual(`/dao/${Network.ETHEREUM_MAINNET}/cryptex.dao.eth/members`);
        expect(
            getHref(
                actions,
                'app.daos.cryptex.cryptexPageHeader.actions.govern.title',
            ),
        ).toEqual(`/dao/${Network.ETHEREUM_MAINNET}/cryptex.dao.eth/proposals`);
    });

    it('links the internal actions to the sections of the workspace selection inside a workspace', () => {
        const actions = getActions(dao, {
            kind: 'workspace',
            ws: 'abc',
            scope: 'scope-id',
        });

        expect(
            getHref(
                actions,
                'app.daos.cryptex.cryptexPageHeader.actions.stake.title',
            ),
        ).toEqual('/members?ws=abc&scope=scope-id');
        expect(
            getHref(
                actions,
                'app.daos.cryptex.cryptexPageHeader.actions.govern.title',
            ),
        ).toEqual('/proposals?ws=abc&scope=scope-id');
    });

    it('leaves the external actions unchanged inside a workspace', () => {
        const daoActions = getActions(dao, { kind: 'dao' });
        const workspaceActions = getActions(dao, {
            kind: 'workspace',
            ws: 'abc',
        });

        for (const title of externalTitles) {
            const href = getHref(workspaceActions, title);
            expect(href).toMatch(/^https:\/\//);
            expect(href).toEqual(getHref(daoActions, title));
        }
    });
});
