import { GukModulesProvider } from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FormProvider, type UseFormReturn, useForm } from 'react-hook-form';
import { parseUnits } from 'viem';
import { generateAsset, generateToken } from '@/modules/finance/testUtils';
import * as DialogProvider from '@/shared/components/dialogProvider';
import { generateDialogContext } from '@/shared/testUtils';
import {
    AssetInput,
    type IAssetInputFormData,
    type IAssetInputProps,
} from './assetInput';

describe('<AssetInput /> component', () => {
    const useDialogContextSpy = jest.spyOn(DialogProvider, 'useDialogContext');

    beforeEach(() => {
        useDialogContextSpy.mockReturnValue(generateDialogContext());
    });

    afterEach(() => {
        useDialogContextSpy.mockReset();
    });

    let form: UseFormReturn<IAssetInputFormData>;

    const Host: React.FC<IAssetInputProps> = (props) => {
        form = useForm<IAssetInputFormData>({
            defaultValues: {
                asset: generateAsset({
                    token: generateToken({ decimals: 18 }),
                    amount: '10',
                }),
            },
        });

        return (
            <GukModulesProvider>
                <FormProvider {...form}>
                    <AssetInput {...props} />
                </FormProvider>
            </GukModulesProvider>
        );
    };

    it('keeps the amount the user types with a percentage selection, once the form re-renders', async () => {
        const user = userEvent.setup();
        render(
            <Host
                disableAssetField={true}
                hideMax={true}
                percentageSelection={{
                    totalBalance: parseUnits('10', 18),
                    tokenDecimals: 18,
                }}
            />,
        );
        const amount = screen.getByRole('spinbutton');
        expect(amount).toHaveValue(10);

        await user.clear(amount);
        await user.type(amount, '5');

        expect(amount).toHaveValue(5);
        expect(form.getValues('amount')).toEqual('5');
    });
});
