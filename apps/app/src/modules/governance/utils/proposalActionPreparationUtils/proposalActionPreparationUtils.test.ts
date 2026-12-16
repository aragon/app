import type { IProposalCreateAction } from '../../dialogs/publishProposalDialog';
import { proposalActionPreparationUtils } from './proposalActionPreparationUtils';

describe('proposalActionPreparationUtils', () => {
    describe('prepareActions', () => {
        it('keeps the data of the actions without a prepare function', async () => {
            const actions: IProposalCreateAction[] = [
                { to: '0x01', data: '0xaa', value: '0', type: 'Plain' },
                { to: '0x02', data: '0xbb', value: '0' },
            ];

            const result = await proposalActionPreparationUtils.prepareActions({
                actions,
                prepareActions: {},
            });

            expect(result).toEqual(actions);
        });

        it('sets the data the prepare function of the action type returns', async () => {
            const actions: IProposalCreateAction[] = [
                { to: '0x01', data: '', value: '0', type: 'Prepared' },
            ];
            const prepareActions = {
                Prepared: jest.fn().mockResolvedValue('0xcc'),
            };

            const result = await proposalActionPreparationUtils.prepareActions({
                actions,
                prepareActions,
            });

            expect(result).toEqual([{ ...actions[0], data: '0xcc' }]);
        });

        it('passes all the actions and the index of the action to its prepare function', async () => {
            const actions: IProposalCreateAction[] = [
                { to: '0x01', data: '', value: '0', type: 'Prepared' },
                { to: '0x02', data: '0xbb', value: '0', type: 'Plain' },
                { to: '0x03', data: '', value: '0', type: 'Prepared' },
            ];
            const prepare = jest.fn().mockResolvedValue('0xcc');

            await proposalActionPreparationUtils.prepareActions({
                actions,
                prepareActions: { Prepared: prepare },
            });

            expect(prepare).toHaveBeenCalledTimes(2);
            expect(prepare).toHaveBeenCalledWith(actions[0], {
                actions,
                index: 0,
            });
            expect(prepare).toHaveBeenCalledWith(actions[2], {
                actions,
                index: 2,
            });
        });
    });
});
