import { applicationMetadataUtils } from '@/modules/application/utils/applicationMetadataUtils';
import { governanceMetadataUtils } from '@/modules/governance/utils/governanceMetadataUtils';
import { Network } from '@/shared/api/daoService';
import { featureFlags } from '@/shared/featureFlags';
import {
    readSource,
    stripComments,
} from '@/shared/testUtils/sourceScanTestUtils';
import { WorkspaceAccountType } from '../../api/workspaceService';
import { WorkspaceAccountState } from '../../constants/workspaceAccountState';
import { workspaceAccountInfoUtils } from '../workspaceAccountInfoUtils';
import { workspaceUtils } from '../workspaceUtils';
import { workspaceMetadataUtils } from './workspaceMetadataUtils';

describe('workspaceMetadataUtils', () => {
    const address = '0xE8fd9Fe445A037ee07fb98FDD4b146d939140De5';
    const proposalSlug = 'MUL-4';

    const isEnabledSpy = jest.spyOn(featureFlags, 'isEnabled');
    const generateProposalMetadataSpy = jest.spyOn(
        governanceMetadataUtils,
        'generateProposalMetadata',
    );

    beforeEach(() => {
        isEnabledSpy.mockResolvedValue(true);
        generateProposalMetadataSpy.mockResolvedValue({
            title: 'MUL-4: Fund the grants program',
        });
    });

    afterEach(() => {
        isEnabledSpy.mockReset();
        generateProposalMetadataSpy.mockReset();
    });

    const buildParams = (params?: { address?: string }) => ({
        params: Promise.resolve({
            network: Network.ETHEREUM_SEPOLIA,
            address: params?.address ?? address,
            proposalSlug,
        }),
    });

    it('generates the metadata of the proposal from the account on the path', async () => {
        const metadata = await workspaceMetadataUtils.generateProposalMetadata(
            buildParams(),
        );

        expect(metadata).toEqual({ title: 'MUL-4: Fund the grants program' });

        const generateParams =
            generateProposalMetadataSpy.mock.calls.at(-1)?.[0].params;

        await expect(generateParams).resolves.toEqual({
            network: Network.ETHEREUM_SEPOLIA,
            addressOrEns: address,
            proposalSlug,
        });
    });

    it('passes a mis-cased account through unchanged', async () => {
        await workspaceMetadataUtils.generateProposalMetadata(
            buildParams({ address: address.toLowerCase() }),
        );

        const generateParams =
            generateProposalMetadataSpy.mock.calls.at(-1)?.[0].params;

        await expect(generateParams).resolves.toEqual({
            network: Network.ETHEREUM_SEPOLIA,
            addressOrEns: address.toLowerCase(),
            proposalSlug,
        });
    });

    it('reads nothing when the workspaces feature is disabled', async () => {
        isEnabledSpy.mockResolvedValue(false);

        const metadata = await workspaceMetadataUtils.generateProposalMetadata(
            buildParams(),
        );

        expect(metadata).toEqual({});
        expect(generateProposalMetadataSpy).not.toHaveBeenCalled();
    });
});

describe('workspaceMetadataUtils pages and accounts', () => {
    const daoAddress = '0xE8fd9Fe445A037ee07fb98FDD4b146d939140De5';
    const safeAddress = '0xD31170518B6F2B19E0e6C29c245907ebE93043c8';
    const workspaceDescription =
        "See your balances, transactions, and what's waiting on your signature across your Safes and Aragon DAOs.";

    const isEnabledSpy = jest.spyOn(featureFlags, 'isEnabled');
    const resolveAccountSpy = jest.spyOn(
        workspaceAccountInfoUtils,
        'resolveAccount',
    );
    const getAccountTypeSpy = jest.spyOn(workspaceUtils, 'getAccountType');
    const generateDaoMetadataSpy = jest.spyOn(
        applicationMetadataUtils,
        'generateDaoMetadata',
    );

    const mockAccount = (
        accountState: WorkspaceAccountState,
        accountType?: WorkspaceAccountType,
    ) => {
        resolveAccountSpy.mockResolvedValue({ accountState });
        getAccountTypeSpy.mockReturnValue(accountType);
    };

    const scoped = (address: string) => ({
        searchParams: Promise.resolve({
            scope: `${Network.ETHEREUM_SEPOLIA}-${address}`,
        }),
    });

    const accountParams = (address: string) => ({
        params: Promise.resolve({ network: Network.ETHEREUM_SEPOLIA, address }),
    });

    beforeEach(() => {
        isEnabledSpy.mockResolvedValue(true);
        generateDaoMetadataSpy.mockResolvedValue({
            title: 'Lido DAO | Transactions',
        });
    });

    afterEach(() => {
        isEnabledSpy.mockReset();
        resolveAccountSpy.mockReset();
        getAccountTypeSpy.mockReset();
        generateDaoMetadataSpy.mockReset();
    });

    it.each([
        ['overview', 'Aragon | Overview'],
        ['todos', 'Aragon | To do'],
        ['proposals', 'Aragon | Proposals'],
        ['members', 'Aragon | Members'],
        ['assets', 'Aragon | Assets'],
        ['transactions', 'Aragon | Transactions'],
        ['settings', 'Aragon | Settings'],
    ] as const)(
        'titles the %s page "%s" for all accounts, without reading any account',
        async (page, title) => {
            const metadata = await workspaceMetadataUtils.createPageMetadata(
                page,
            )({ searchParams: Promise.resolve({}) });

            expect(metadata.title).toBe(title);
            expect(metadata.description).toBe(workspaceDescription);
            expect(metadata.openGraph).toEqual(
                expect.objectContaining({ title, siteName: 'Aragon' }),
            );
            expect(resolveAccountSpy).not.toHaveBeenCalled();
        },
    );

    it('gives a section scoped to a Safe the card of the page alone', async () => {
        mockAccount(WorkspaceAccountState.SAFE, WorkspaceAccountType.SAFE);

        const metadata = await workspaceMetadataUtils.createPageMetadata(
            'transactions',
        )(scoped(safeAddress));

        expect(metadata.title).toBe('Aragon | Transactions');
        expect(metadata.description).toBe(workspaceDescription);
        expect(JSON.stringify(metadata)).not.toMatch(/0xD311/i);
        expect(generateDaoMetadataSpy).not.toHaveBeenCalled();
    });

    it('gives a section scoped to a DAO the DAO card titled with the page', async () => {
        mockAccount(WorkspaceAccountState.DAO, WorkspaceAccountType.DAO);

        const metadata = await workspaceMetadataUtils.createPageMetadata(
            'transactions',
        )(scoped(daoAddress));

        expect(metadata.title).toBe('Lido DAO | Transactions');
        const call = generateDaoMetadataSpy.mock.calls.at(-1)?.[0];
        expect(call?.pageName).toBe('Transactions');
        await expect(call?.params).resolves.toEqual({
            network: Network.ETHEREUM_SEPOLIA,
            addressOrEns: daoAddress,
        });
    });

    it('ignores a scope that names no account', async () => {
        const metadata = await workspaceMetadataUtils.createPageMetadata(
            'assets',
        )({ searchParams: Promise.resolve({ scope: 'not-an-account' }) });

        expect(metadata.title).toBe('Aragon | Assets');
        expect(resolveAccountSpy).not.toHaveBeenCalled();
    });

    it.each([
        ['createTransaction', 'Aragon | Create transaction'],
        ['settings', 'Aragon | Settings'],
        ['permissions', 'Aragon | Permissions'],
    ] as const)('titles the %s page of a Safe "%s"', async (page, title) => {
        mockAccount(WorkspaceAccountState.SAFE, WorkspaceAccountType.SAFE);

        const metadata = await workspaceMetadataUtils.createAccountMetadata(
            page,
        )(accountParams(safeAddress));

        expect(metadata.title).toBe(title);
        expect(JSON.stringify(metadata)).not.toMatch(/0xD311/i);
    });

    it.each([
        ['createProposal', 'Create proposal'],
        ['createPolicy', 'Create policy'],
        ['createProcess', 'Create process'],
        ['executeTransaction', 'Execute transaction'],
    ] as const)(
        'passes the %s page name to the DAO card of a DAO',
        async (page, pageName) => {
            mockAccount(WorkspaceAccountState.DAO, WorkspaceAccountType.DAO);

            await workspaceMetadataUtils.createAccountMetadata(page)(
                accountParams(daoAddress),
            );

            expect(generateDaoMetadataSpy.mock.calls.at(-1)?.[0].pageName).toBe(
                pageName,
            );
        },
    );

    it('says the account was not found for an address that is neither a DAO nor a Safe', async () => {
        mockAccount(WorkspaceAccountState.NOT_FOUND);

        const metadata = await workspaceMetadataUtils.createAccountMetadata(
            'settings',
        )(accountParams(safeAddress));

        expect(metadata.title).toBe('Account not found');
    });

    it('falls back to the card of the page when the lookup cannot place the account', async () => {
        mockAccount(WorkspaceAccountState.UNAVAILABLE);

        const metadata = await workspaceMetadataUtils.createAccountMetadata(
            'settings',
        )(accountParams(daoAddress));

        expect(metadata.title).toBe('Aragon | Settings');
        expect(generateDaoMetadataSpy).not.toHaveBeenCalled();
    });

    it('builds no card when the workspaces feature is disabled', async () => {
        isEnabledSpy.mockResolvedValue(false);

        expect(
            await workspaceMetadataUtils.createPageMetadata('overview')(
                scoped(daoAddress),
            ),
        ).toEqual({});
        expect(
            await workspaceMetadataUtils.createAccountMetadata('overview')(
                accountParams(daoAddress),
            ),
        ).toEqual({});
        expect(resolveAccountSpy).not.toHaveBeenCalled();
    });
});

// Metadata runs in Server Components, where the `@aragon/gov-ui-kit` alias is a 'use client' shim: calling one of its
// utils there throws, which removes the page's whole head and fails it for link-preview bots. Jest does not apply that
// alias, so the tests above cannot catch it.
describe('metadata modules', () => {
    it.each([
        'modules/workspace/utils/workspaceMetadataUtils/workspaceMetadataUtils.ts',
        'shared/utils/metadataUtils/metadataUtils.ts',
    ])('%s imports nothing from @aragon/gov-ui-kit', (file) => {
        expect(stripComments(readSource(file))).not.toMatch(
            /from '@aragon\/gov-ui-kit'/,
        );
    });
});
