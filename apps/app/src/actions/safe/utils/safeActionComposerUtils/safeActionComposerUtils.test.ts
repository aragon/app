import { toFunctionSelector } from 'viem';
import { proposalActionUtils } from '@/modules/governance/utils/proposalActionUtils';
import { SafeAddOwnerActionCreate } from '../../components/safeAddOwnerActionCreate';
import { SafeRemoveOwnerActionCreate } from '../../components/safeRemoveOwnerActionCreate';
import { SafeSwapOwnerActionCreate } from '../../components/safeSwapOwnerActionCreate';
import { safeActionTypeAbi } from '../../constants/safeActionTypeAbi';
import { SafeActionType } from '../../types/enum/safeActionType';
import { safeActionComposerUtils } from './safeActionComposerUtils';

describe('safeActionComposerUtils', () => {
    describe('getActions', () => {
        const safeAddress = '0x00000000000000000000000000000000000000f1';
        const t = (key: string) => key;

        it('returns one group named after the Safe', () => {
            const { groups } = safeActionComposerUtils.getActions({
                safeAddress,
                t,
            });

            expect(groups).toEqual([
                {
                    id: safeAddress,
                    name: 'app.actions.safe.composer.groupName',
                    address: safeAddress,
                    indexData: [safeAddress],
                },
            ]);
        });

        it('names the group after the Safe when its name is known', () => {
            const { groups } = safeActionComposerUtils.getActions({
                safeAddress,
                safeName: 'Treasury',
                t,
            });

            expect(groups[0].name).toEqual('Treasury');
        });

        it('returns the owner actions in the Safe group, sent from and to the Safe', () => {
            const { items } = safeActionComposerUtils.getActions({
                safeAddress,
                t,
            });

            expect(items.map((item) => item.defaultValue?.type)).toEqual([
                SafeActionType.ADD_OWNER,
                SafeActionType.REMOVE_OWNER,
                SafeActionType.SWAP_OWNER,
            ]);
            for (const item of items) {
                expect(item.groupId).toEqual(safeAddress);
                expect(item.defaultValue).toEqual(
                    expect.objectContaining({
                        from: safeAddress,
                        to: safeAddress,
                        data: '',
                        value: '0',
                    }),
                );
            }
        });

        it('builds the inputData of each action from the function of the Safe it calls, with empty values', () => {
            const { items } = safeActionComposerUtils.getActions({
                safeAddress,
                t,
            });

            for (const item of items) {
                const type = item.defaultValue?.type as SafeActionType;
                const abi = safeActionTypeAbi[type];

                expect(
                    proposalActionUtils.actionToFunctionSelector(
                        item.defaultValue!,
                    ),
                ).toEqual(toFunctionSelector(abi));
                expect(
                    item.defaultValue?.inputData?.parameters.map(
                        ({ name, value }) => ({ name, value }),
                    ),
                ).toEqual(abi.inputs.map(({ name }) => ({ name, value: '' })));
            }
        });

        it('returns the create component of each action', () => {
            const { components } = safeActionComposerUtils.getActions({
                safeAddress,
                t,
            });

            expect(components).toEqual({
                [SafeActionType.ADD_OWNER]: SafeAddOwnerActionCreate,
                [SafeActionType.REMOVE_OWNER]: SafeRemoveOwnerActionCreate,
                [SafeActionType.SWAP_OWNER]: SafeSwapOwnerActionCreate,
            });
        });
    });
});
