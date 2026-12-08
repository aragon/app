import { Network } from '@/shared/api/daoService';
import { generateDao } from '@/shared/testUtils';
import { generateProposal } from '../../testUtils';
import { proposalUrlUtils } from './proposalUrlUtils';

describe('proposal URL utilities', () => {
    const network = Network.ETHEREUM_MAINNET;
    const address = '0x1234567890123456789012345678901234567890';
    const linkedAddress = '0xE8fd9Fe445A037ee07fb98FDD4b146d939140De5';
    const dao = generateDao({ network, address, ens: 'example.eth' });
    const proposal = generateProposal({ network, daoAddress: linkedAddress });

    describe('getProposalUrl', () => {
        it('uses a workspace account URL when the selection is absent', () => {
            expect(
                proposalUrlUtils.getProposalUrl(
                    { kind: 'workspace' },
                    proposal,
                    dao,
                    'SPP-1',
                ),
            ).toBe(`/account/${network}/${linkedAddress}/proposals/SPP-1`);
        });

        it('links a proposal of the DAO under its ENS name on a DAO route', () => {
            const daoProposal = generateProposal({
                network,
                daoAddress: address,
            });

            expect(
                proposalUrlUtils.getProposalUrl(
                    { kind: 'dao' },
                    daoProposal,
                    dao,
                    'SPP-1',
                ),
            ).toBe(`/dao/${network}/example.eth/proposals/SPP-1`);
        });

        it('links a proposal of a linked account under that account on a DAO route', () => {
            expect(
                proposalUrlUtils.getProposalUrl(
                    { kind: 'dao' },
                    proposal,
                    dao,
                    'SPP-1',
                ),
            ).toBe(`/dao/${network}/${linkedAddress}/proposals/SPP-1`);
        });

        it('treats the same address on another network as another account', () => {
            const otherNetworkProposal = generateProposal({
                network: Network.ETHEREUM_SEPOLIA,
                daoAddress: address,
            });

            expect(
                proposalUrlUtils.getProposalUrl(
                    { kind: 'dao' },
                    otherNetworkProposal,
                    dao,
                    'SPP-1',
                ),
            ).toBe(
                `/dao/${Network.ETHEREUM_SEPOLIA}/${address}/proposals/SPP-1`,
            );
        });

        it('returns no workspace link when the proposal slug is unknown', () => {
            expect(
                proposalUrlUtils.getProposalUrl(
                    { kind: 'workspace' },
                    proposal,
                    dao,
                ),
            ).toBeUndefined();
        });
    });

    describe('getPublisherUrl', () => {
        it('keeps the legacy ENS URL for a publisher link', () => {
            expect(
                proposalUrlUtils.getPublisherUrl(
                    { kind: 'dao' },
                    proposal,
                    dao,
                    address,
                ),
            ).toBe(`/dao/${network}/example.eth/members/${address}`);
        });
    });

    describe('getProposalsUrl', () => {
        it('keeps the selection when returning to the workspace list', () => {
            expect(
                proposalUrlUtils.getProposalsUrl(
                    { kind: 'workspace', ws: 'demo' },
                    dao,
                ),
            ).toBe('/proposals?ws=demo');
        });
    });

    describe('getCreateProposalUrl', () => {
        it('uses the legacy ENS URL for a DAO wizard', () => {
            expect(
                proposalUrlUtils.getCreateProposalUrl(
                    { kind: 'dao' },
                    dao,
                    address,
                    { returnTo: '/overview' },
                ),
            ).toBe(`/dao/${network}/example.eth/create/${address}/proposal`);
        });
    });

    describe('getPublishedProposalUrl', () => {
        it('uses the linked account when publishing from a legacy wizard', () => {
            expect(
                proposalUrlUtils.getPublishedProposalUrl(
                    { kind: 'dao' },
                    dao,
                    { daoAddress: linkedAddress },
                    'spp-1',
                    undefined,
                ),
            ).toBe(`/dao/${network}/${linkedAddress}/proposals/SPP-1`);
        });
    });
});
