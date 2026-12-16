import { render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import * as UseWizardReturnTo from '@/modules/application/hooks/useWizardReturnTo';
import * as executePermissionGuard from '@/modules/governance/hooks/useExecutePermissionCheckGuard';
import * as DialogProvider from '@/shared/components/dialogProvider';
import { WizardPage } from '@/shared/components/wizards/wizardPage';
import { generateDialogContext } from '@/shared/testUtils';
import { plausibleAnalyticsUtils } from '@/shared/utils/plausibleAnalyticsUtils';
import { GovernanceDialogId } from '../../constants/governanceDialogId';
import * as useProposalActionsPreset from '../../hooks/useProposalActionsPreset';
import { generateProposalAction } from '../../testUtils';
import { CreateExecuteActionsPageClient } from './createExecuteActionsPageClient';

const executeFormValues = {
    actions: [
        {
            type: 'withdraw',
            from: '0x0',
            to: '0x1',
            data: '0x',
            value: '0',
        },
    ],
};

jest.mock('@/shared/components/wizards/wizardPage', () => {
    const { plausibleAnalyticsUtils } = jest.requireActual(
        '@/shared/utils/plausibleAnalyticsUtils',
    );

    return {
        WizardPage: {
            Container: ({
                analytics,
                children,
                onSubmit,
            }: {
                analytics?: {
                    flow: string;
                    props?: Record<string, string | number | boolean>;
                    privateProps?: Record<string, string>;
                };
                children: React.ReactNode;
                onSubmit: (values: typeof executeFormValues) => void;
            }) => {
                if (analytics != null) {
                    plausibleAnalyticsUtils.track(
                        'wizard_start',
                        { ...analytics.props, flow: analytics.flow },
                        analytics.privateProps,
                    );
                }

                return (
                    <form
                        onSubmit={(event) => {
                            event.preventDefault();
                            onSubmit(executeFormValues);
                        }}
                    >
                        {children}
                        <button data-testid="submit" type="submit" />
                    </form>
                );
            },
            Step: ({ children }: { children: React.ReactNode }) => (
                <div>{children}</div>
            ),
        },
    };
});

jest.mock('./createExecuteActionsPageClientSteps', () => ({
    CreateExecuteActionsPageClientSteps: () => null,
}));

describe('<CreateExecuteActionsPageClient /> component', () => {
    const useDialogContextSpy = jest.spyOn(DialogProvider, 'useDialogContext');
    const useExecutePermissionCheckGuardSpy = jest.spyOn(
        executePermissionGuard,
        'useExecutePermissionCheckGuard',
    );
    const trackAnalyticsSpy = jest.spyOn(plausibleAnalyticsUtils, 'track');
    const useWizardReturnToSpy = jest.spyOn(
        UseWizardReturnTo,
        'useWizardReturnTo',
    );
    const useProposalActionsPresetSpy = jest.spyOn(
        useProposalActionsPreset,
        'useProposalActionsPreset',
    );
    // Calls through to the mock above, recording the props it gets.
    const containerSpy = jest.spyOn(WizardPage, 'Container');

    beforeEach(() => {
        useWizardReturnToSpy.mockReturnValue(undefined);
        useProposalActionsPresetSpy.mockReturnValue([]);
        useDialogContextSpy.mockReturnValue(generateDialogContext());
        useExecutePermissionCheckGuardSpy.mockImplementation(() => undefined);
        trackAnalyticsSpy.mockImplementation(() => undefined);
    });

    afterEach(() => {
        useDialogContextSpy.mockReset();
        useExecutePermissionCheckGuardSpy.mockReset();
        trackAnalyticsSpy.mockReset();
        useWizardReturnToSpy.mockReset();
        useProposalActionsPresetSpy.mockReset();
        // Cleared, not reset: a reset would drop the call through to the mock.
        containerSpy.mockClear();
    });

    const daoAddress = '0x0000000000000000000000000000000000000001';
    const daoId = `ethereum-mainnet-${daoAddress}`;
    const daoPrivateProps = {
        targetNetwork: 'ethereum-mainnet',
        targetAddress: daoAddress,
    };

    it('tracks direct-execute wizard start on render, with the DAO as private props', async () => {
        render(<CreateExecuteActionsPageClient daoId={daoId} />);

        await waitFor(() =>
            expect(trackAnalyticsSpy).toHaveBeenCalledWith(
                'wizard_start',
                { flow: 'direct_execute_actions' },
                daoPrivateProps,
            ),
        );
    });

    it('opens with the actions of the preset the URL names, for the DAO', () => {
        const presetActions = [
            { ...generateProposalAction({ from: '' }), daoId, meta: undefined },
        ];
        useProposalActionsPresetSpy.mockReturnValue(presetActions);
        render(<CreateExecuteActionsPageClient daoId={daoId} />);

        expect(useProposalActionsPresetSpy).toHaveBeenCalledWith({ daoId });
        expect(containerSpy).toHaveBeenLastCalledWith(
            expect.objectContaining({
                defaultValues: { actions: presetActions },
            }),
            undefined,
        );
    });

    it('passes the exit path to the permission guard', () => {
        render(
            <CreateExecuteActionsPageClient daoId="dao-id" exitPath="/exit" />,
        );

        expect(useExecutePermissionCheckGuardSpy).toHaveBeenCalledWith({
            daoId: 'dao-id',
            exitPath: '/exit',
        });
    });

    it('tracks direct-execute wizard submit with action count', async () => {
        const open = jest.fn();
        useDialogContextSpy.mockReturnValue(generateDialogContext({ open }));

        render(<CreateExecuteActionsPageClient daoId={daoId} />);
        await userEvent.click(screen.getByTestId('submit'));

        expect(trackAnalyticsSpy).toHaveBeenCalledWith(
            'wizard_submit',
            {
                flow: 'direct_execute_actions',
                actionCount: executeFormValues.actions.length,
            },
            daoPrivateProps,
        );
        expect(open).toHaveBeenCalledWith(GovernanceDialogId.EXECUTE_ACTIONS, {
            params: {
                daoId,
                actions: executeFormValues.actions,
                prepareActions: {},
            },
        });
    });

    it('passes the exit path as success URL of the execute actions dialog', async () => {
        const open = jest.fn();
        useDialogContextSpy.mockReturnValue(generateDialogContext({ open }));

        render(
            <CreateExecuteActionsPageClient daoId="dao-id" exitPath="/exit" />,
        );
        await userEvent.click(screen.getByTestId('submit'));

        expect(open).toHaveBeenCalledWith(GovernanceDialogId.EXECUTE_ACTIONS, {
            params: expect.objectContaining({ successUrl: '/exit' }),
        });
    });

    it('prefers the returnTo path over the exit path as success URL of the execute actions dialog', async () => {
        const returnTo = '/transactions?scope=ethereum-mainnet-0x123';
        useWizardReturnToSpy.mockReturnValue(returnTo);
        const open = jest.fn();
        useDialogContextSpy.mockReturnValue(generateDialogContext({ open }));

        render(
            <CreateExecuteActionsPageClient daoId="dao-id" exitPath="/exit" />,
        );
        await userEvent.click(screen.getByTestId('submit'));

        expect(open).toHaveBeenCalledWith(GovernanceDialogId.EXECUTE_ACTIONS, {
            params: expect.objectContaining({ successUrl: returnTo }),
        });
    });
});
