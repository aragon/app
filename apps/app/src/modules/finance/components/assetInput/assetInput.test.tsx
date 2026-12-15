import { GukModulesProvider } from '@aragon/gov-ui-kit';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FormProvider, type UseFormReturn, useForm } from 'react-hook-form';
import { parseUnits } from 'viem';
import { FinanceDialogId } from '@/modules/finance/constants/financeDialogId';
import { generateAsset, generateToken } from '@/modules/finance/testUtils';
import * as DialogProvider from '@/shared/components/dialogProvider';
import { FormWrapper, generateDialogContext } from '@/shared/testUtils';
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

    const createTestComponent = (
        props?: Partial<IAssetInputProps>,
        defaultValues?: Record<string, unknown>,
    ) => (
        <GukModulesProvider>
            <FormWrapper defaultValues={defaultValues}>
                <AssetInput {...props} />
            </FormWrapper>
        </GukModulesProvider>
    );

    // An amount with more decimal places than the token has would be sent rounded: the field refuses it.
    it.each([
        ['refuses', '1.9999999', true],
        ['accepts', '1.999999', false],
    ])('%s %s for a token with 6 decimals', async (_, amount, isInvalid) => {
        const user = userEvent.setup();
        // Checked on blur, as the actions forms do.
        const TouchedForm: React.FC = () => {
            const methods = useForm<IAssetInputFormData>({
                mode: 'onTouched',
                defaultValues: {
                    asset: generateAsset({
                        token: generateToken({ decimals: 6 }),
                        amount: '10',
                    }),
                },
            });

            return (
                <GukModulesProvider>
                    <FormProvider {...methods}>
                        <AssetInput />
                    </FormProvider>
                </GukModulesProvider>
            );
        };
        render(<TouchedForm />);

        await user.type(screen.getByRole('spinbutton'), amount);
        await user.tab();

        const errors = document.querySelectorAll(
            '[role="alert"][data-variant="critical"]',
        );
        expect(errors).toHaveLength(isInvalid ? 1 : 0);
    });

    it('says a token must be picked first while none is, its amount read-only', () => {
        render(createTestComponent());

        const amount = screen.getByPlaceholderText(
            'app.finance.assetInput.selectTokenFirst',
        );
        expect(amount).toHaveAttribute('readonly');
    });

    it('shows no amount while no token is picked, so the hint is not hidden by a value such as 0', () => {
        render(createTestComponent(undefined, { amount: '0' }));

        expect(
            screen.getByPlaceholderText(
                'app.finance.assetInput.selectTokenFirst',
            ),
        ).toHaveValue(null);
    });

    it('keeps the plain placeholder when the token is locked', () => {
        render(createTestComponent({ disableAssetField: true }));

        expect(screen.getByPlaceholderText('0')).toBeDisabled();
        expect(
            screen.queryByPlaceholderText(
                'app.finance.assetInput.selectTokenFirst',
            ),
        ).not.toBeInTheDocument();
    });

    describe('with a percentage selection', () => {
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

        it('keeps the amount the user types, once the form re-renders', async () => {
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

    it('opens the token list on a click on the amount while no token is picked', async () => {
        const user = userEvent.setup();
        const open = jest.fn();
        useDialogContextSpy.mockReturnValue(generateDialogContext({ open }));
        render(
            createTestComponent({
                fetchAssetsParams: {
                    queryParams: { daoId: 'ethereum-mainnet-0x1' },
                },
            }),
        );

        await user.click(screen.getByRole('spinbutton'));
        expect(open).toHaveBeenCalledWith(
            FinanceDialogId.ASSET_SELECTION,
            expect.anything(),
        );
    });

    it('shows 0 as a placeholder only while no token is picked, and keeps the amount empty', async () => {
        const user = userEvent.setup();
        render(<Host withoutAsset={true} />);
        const amount = screen.getByRole('spinbutton');

        expect(amount).toHaveAttribute('placeholder', '0');
        expect(amount).toHaveValue(null);

        await user.click(amount);
        expect(amount).toHaveValue(null);
        expect(form.getValues('amount')).toBeUndefined();
    });

    it('says to pick the token first in the help text, until a token is picked', () => {
        render(<Host withoutAsset={true} />);
        expect(
            screen.getByText('app.finance.assetInput.selectTokenFirst'),
        ).toBeInTheDocument();
    });

    it('has no help text about the token once one is picked', () => {
        render(<Host />);
        expect(
            screen.queryByText('app.finance.assetInput.selectTokenFirst'),
        ).not.toBeInTheDocument();
        expect(screen.getByRole('spinbutton')).toHaveAttribute(
            'placeholder',
            '0',
        );
    });

    it('never submits the placeholder 0 as an amount: an untyped amount stays empty and stops the submit', async () => {
        const onValid = jest.fn();
        render(<Host />);

        await act(() => form.handleSubmit(onValid)());

        expect(onValid).not.toHaveBeenCalled();
        expect(form.getValues('amount')).toBeUndefined();
        expect(form.getFieldState('amount').error?.type).toBe('required');
    });
});
