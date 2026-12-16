import { readDaoRoute, workspaceSections } from './daoRoute';

describe('readDaoRoute', () => {
    const search = (query = '') => new URLSearchParams(query);

    it('reads a DAO route with the account of its path, ignoring any selection', () => {
        expect(
            readDaoRoute(
                '/dao/ethereum-mainnet/dao.eth/proposals',
                search('ws=abc'),
            ),
        ).toEqual({
            kind: 'dao',
            account: { network: 'ethereum-mainnet', address: 'dao.eth' },
        });
    });

    it('reads any other non-workspace page as a DAO route', () => {
        expect(readDaoRoute('/', search())).toEqual({ kind: 'dao' });
        expect(readDaoRoute('/explore', search())).toEqual({ kind: 'dao' });
    });

    it.each(workspaceSections)(
        'reads the %s section as a workspace route, with the selection of the URL',
        (section) => {
            expect(
                readDaoRoute(`/${section}`, search('ws=abc&scope=scope-id')),
            ).toEqual({ kind: 'workspace', ws: 'abc', scope: 'scope-id' });
        },
    );

    it('reads an account page as a workspace route, with the account of its path', () => {
        expect(
            readDaoRoute(
                '/account/ethereum-mainnet/0x123/proposals/PROP-1',
                search('scope=scope-id'),
            ),
        ).toEqual({
            kind: 'workspace',
            ws: undefined,
            scope: 'scope-id',
            account: { network: 'ethereum-mainnet', address: '0x123' },
        });
    });

    it('leaves the selection out when the URL carries none', () => {
        expect(readDaoRoute('/overview', search())).toEqual({
            kind: 'workspace',
            ws: undefined,
            scope: undefined,
        });
    });

    it('reads the workspace of a workspace page from its path, over the ws parameter', () => {
        expect(
            readDaoRoute(
                '/workspace/path-id/settings',
                search('ws=abc&scope=scope-id'),
            ),
        ).toEqual({ kind: 'workspace', ws: 'path-id', scope: 'scope-id' });
    });

    it('keeps an empty selection value as the URL has it, like the server pages do', () => {
        expect(readDaoRoute('/overview', search('ws=&scope='))).toEqual({
            kind: 'workspace',
            ws: '',
            scope: '',
        });
    });
});
