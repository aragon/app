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

describe('workspaceMetadataUtils pages', () => {
    const isEnabledSpy = jest.spyOn(featureFlags, 'isEnabled');

    beforeEach(() => {
        isEnabledSpy.mockResolvedValue(true);
    });

    afterEach(() => {
        isEnabledSpy.mockReset();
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
        'titles the %s page "%s" and describes the workspace product',
        async (page, title) => {
            const metadata =
                await workspaceMetadataUtils.generatePageMetadata(page);

            expect(metadata.title).toBe(title);
            expect(metadata.description).toBe(
                "See your balances, transactions, and what's waiting on your signature across your Safes and Aragon DAOs.",
            );
            expect(metadata.openGraph).toEqual(
                expect.objectContaining({ title, siteName: 'Aragon' }),
            );
        },
    );

    it('builds no card when the workspaces feature is disabled', async () => {
        isEnabledSpy.mockResolvedValue(false);

        expect(
            await workspaceMetadataUtils.generatePageMetadata('overview'),
        ).toEqual({});
    });
});

describe('workspaceMetadataUtils accounts', () => {
    const address = '0xE8fd9Fe445A037ee07fb98FDD4b146d939140De5';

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

    const generate = () =>
        workspaceMetadataUtils.generateAccountMetadata({
            params: Promise.resolve({
                network: Network.ETHEREUM_MAINNET,
                address,
            }),
        });

    beforeEach(() => {
        isEnabledSpy.mockResolvedValue(true);
        generateDaoMetadataSpy.mockResolvedValue({ title: 'Lido DAO' });
    });

    afterEach(() => {
        isEnabledSpy.mockReset();
        resolveAccountSpy.mockReset();
        getAccountTypeSpy.mockReset();
        generateDaoMetadataSpy.mockReset();
    });

    it('gives a DAO the DAO card of its /dao pages', async () => {
        mockAccount(WorkspaceAccountState.DAO, WorkspaceAccountType.DAO);

        expect(await generate()).toEqual({ title: 'Lido DAO' });
        await expect(
            generateDaoMetadataSpy.mock.calls.at(-1)?.[0].params,
        ).resolves.toEqual({
            network: Network.ETHEREUM_MAINNET,
            addressOrEns: address,
        });
    });

    it('gives a Safe a card about Aragon, named by its short address and network', async () => {
        mockAccount(WorkspaceAccountState.SAFE, WorkspaceAccountType.SAFE);

        const metadata = await generate();

        expect(metadata.title).toBe('Aragon | Safe 0xE8fd…0De5 on Ethereum');
        expect(metadata.description).toBe(
            "View this Safe's balances, transactions and pending signatures in Aragon, alongside your team's other accounts.",
        );
        expect(metadata.openGraph).toEqual(
            expect.objectContaining({ siteName: 'Aragon' }),
        );
        expect(generateDaoMetadataSpy).not.toHaveBeenCalled();
    });

    it('says the account was not found for an address that is neither a DAO nor a Safe', async () => {
        mockAccount(WorkspaceAccountState.NOT_FOUND);

        const metadata = await generate();

        expect(metadata.title).toBe('Account not found');
        expect(metadata.description).toBe(
            'The requested account could not be found.',
        );
    });

    it('falls back to the product card when the lookup cannot place the account', async () => {
        mockAccount(WorkspaceAccountState.UNAVAILABLE);

        const metadata = await generate();

        expect(metadata.title).toBe('Powered by Aragon');
    });

    it('reads nothing when the workspaces feature is disabled', async () => {
        isEnabledSpy.mockResolvedValue(false);

        expect(await generate()).toEqual({});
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
