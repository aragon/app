import { generateDao } from '@/shared/testUtils';
import { ProposalActionType } from '../../api/governanceService';
import { proposalActionsImportExportUtils } from '../proposalActionsImportExportUtils';
import { daoActionComposerUtils } from './daoActionComposerUtils';

describe('daoActionComposerUtils', () => {
    describe('getAccount', () => {
        const t = (key: string) => key;

        it('returns the network and address of the DAO and sets its id on every action', () => {
            const dao = generateDao({ address: '0xdao', id: 'dao-id' });

            const account = daoActionComposerUtils.getAccount({
                daoId: 'dao-id',
                dao,
                t,
            });

            expect(account.network).toEqual(dao.network);
            expect(account.address).toEqual(dao.address);
            expect(account.actionDefaults).toEqual({ daoId: 'dao-id' });
        });

        it('offers the transfer and metadata actions in the group of the DAO', () => {
            const dao = generateDao({ address: '0xdao' });

            const { actions } = daoActionComposerUtils.getAccount({
                daoId: dao.id,
                dao,
                t,
            });

            expect(actions.items[1].id).toEqual(
                ProposalActionType.METADATA_UPDATE,
            );
            expect(actions.items[1].groupId).toEqual(dao.address);
            expect(actions.groups[0].id).toEqual(dao.address);
            expect(actions.components).toHaveProperty(
                ProposalActionType.METADATA_UPDATE,
            );
            expect(actions.components).toHaveProperty(
                ProposalActionType.METADATA_PLUGIN_UPDATE,
            );
        });

        it('normalizes the decoded actions for the DAO', () => {
            const dao = generateDao();
            const decoded = [{ type: 'Unknown' }] as never[];
            const spy = jest
                .spyOn(proposalActionsImportExportUtils, 'normalizeDecodedActions')
                .mockReturnValue([]);

            const { normalizeDecodedActions } =
                daoActionComposerUtils.getAccount({
                    daoId: dao.id,
                    dao,
                    t,
                });
            normalizeDecodedActions?.(decoded);

            expect(spy).toHaveBeenCalledWith(decoded, dao);
            spy.mockRestore();
        });
    });
});
