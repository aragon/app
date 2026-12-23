import { GukModulesProvider } from '@aragon/gov-ui-kit';
import { render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { FormProvider, useForm } from 'react-hook-form';
import { keccak256, toBytes, toFunctionSelector } from 'viem';
import { initGaugeVoterActionViews } from '@/actions/gaugeVoter';
import { ImportedContractAbisProvider } from '@/modules/governance/components/importedContractAbisProvider';
import { initialiseMultisigPlugin } from '@/plugins/multisigPlugin';
import { generateMultisigPluginSettings } from '@/plugins/multisigPlugin/testUtils';
import * as daoService from '@/shared/api/daoService';
import {
    type IDaoPermission,
    Network,
    PluginInterfaceType,
} from '@/shared/api/daoService';
import { DialogProvider } from '@/shared/components/dialogProvider';
import {
    generateDao,
    generateDaoPermission,
    generateDaoPlugin,
    generateReactQueryResultError,
    generateReactQueryResultSuccess,
} from '@/shared/testUtils';
import {
    type ICreateProcessFormData,
    ProcessPermission,
} from '../createProcessFormDefinitions';
import { CreateProcessFormPermissions } from './createProcessFormPermissions';

describe('<CreateProcessFormPermissions /> component', () => {
    const useDaoSpy = jest.spyOn(daoService, 'useDao');
    const useAllDaoPermissionsSpy = jest.spyOn(
        daoService,
        'useAllDaoPermissions',
    );

    const daoAddress = '0x1111111111111111111111111111111111111111';
    const pluginAddress = '0x2222222222222222222222222222222222222222';
    const gaugeVoterAddress = '0x3333333333333333333333333333333333333333';
    const network = Network.ETHEREUM_SEPOLIA;

    const multisigSettingsPermission = generateDaoPermission({
        permissionId: keccak256(toBytes('UPDATE_MULTISIG_SETTINGS_PERMISSION')),
        whoAddress: daoAddress,
        whereAddress: pluginAddress,
    });
    const gaugeAdminPermission = generateDaoPermission({
        permissionId: keccak256(toBytes('GAUGE_ADMIN')),
        whoAddress: daoAddress,
        whereAddress: gaugeVoterAddress,
    });

    beforeAll(() => {
        initialiseMultisigPlugin();
        initGaugeVoterActionViews();
    });

    beforeEach(() => {
        Element.prototype.scrollIntoView = jest.fn();
        const plugin = generateDaoPlugin({
            address: pluginAddress,
            interfaceType: PluginInterfaceType.MULTISIG,
            settings: generateMultisigPluginSettings(),
        });
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({
                data: generateDao({
                    address: daoAddress,
                    network,
                    plugins: [plugin],
                }),
            }),
        );
    });

    afterEach(() => {
        useDaoSpy.mockReset();
        useAllDaoPermissionsSpy.mockReset();
    });

    const mockPermissions = (data?: IDaoPermission[]) =>
        useAllDaoPermissionsSpy.mockReturnValue({
            data,
        } as ReturnType<typeof daoService.useAllDaoPermissions>);

    const TestComponent: React.FC = () => {
        const formMethods = useForm<Partial<ICreateProcessFormData>>({
            defaultValues: {
                permissions: ProcessPermission.SELECTED,
                permissionSelectors: [],
            },
        });

        return (
            <GukModulesProvider>
                <DialogProvider>
                    <ImportedContractAbisProvider>
                        <FormProvider {...formMethods}>
                            <CreateProcessFormPermissions
                                daoId={`${network}-${daoAddress}`}
                            />
                        </FormProvider>
                    </ImportedContractAbisProvider>
                </DialogProvider>
            </GukModulesProvider>
        );
    };

    const openSearch = () =>
        userEvent.click(
            screen.getByRole('button', {
                name: 'app.governance.actionComposer.addAction',
            }),
        );

    const addMembers = /multisigActions.MultisigAddMembers/;
    const createGauge = /gaugeVoter.composer.createGaugeActionName/;

    it('loads the permissions of the DAO', () => {
        mockPermissions([]);
        render(<TestComponent />);
        expect(useAllDaoPermissionsSpy).toHaveBeenCalledWith(
            { urlParams: { network, daoAddress } },
            { enabled: true },
        );
    });

    it('shows an error in place of the composer when the DAO could not be loaded', () => {
        mockPermissions([]);
        const loadErrorText =
            'app.governance.createProposalForm.actions.loadError';
        const { rerender } = render(<TestComponent />);
        expect(screen.queryByText(loadErrorText)).not.toBeInTheDocument();

        useDaoSpy.mockReturnValue(
            generateReactQueryResultError({ error: new Error('failed') }),
        );
        rerender(<TestComponent />);
        expect(screen.getByText(loadErrorText)).toBeInTheDocument();
        expect(
            screen.queryByRole('button', {
                name: 'app.governance.actionComposer.addAction',
            }),
        ).not.toBeInTheDocument();
    });

    // The selector picked ends up in the on-chain condition of the process, so it must be the one of the real function.
    it.each([
        {
            option: addMembers,
            signature: 'function addAddresses(address[] _members)',
        },
        {
            option: /multisigActions.MultisigRemoveMembers/,
            signature: 'function removeAddresses(address[] _members)',
        },
        {
            option: /multisigActions.UpdateMultiSigSettings/,
            signature:
                'function updateMultisigSettings((bool onlyListed, uint16 minApprovals) _multisigSettings)',
        },
        {
            option: createGauge,
            signature:
                'function createGauge(address _gauge, string _metadataURI)',
        },
    ])(
        'offers the action the DAO is allowed to execute: $signature',
        async ({ option, signature }) => {
            mockPermissions([multisigSettingsPermission, gaugeAdminPermission]);
            const { container } = render(<TestComponent />);

            await openSearch();
            await userEvent.click(screen.getByRole('option', { name: option }));

            // The list of the actions picked: the menu, still open, shows the selector too.
            const pickedActions = container.querySelector<HTMLElement>(
                'fieldset[name="permissionSelectors"]',
            )!;
            expect(
                within(pickedActions).getByText(
                    new RegExp(toFunctionSelector(signature)),
                ),
            ).toBeInTheDocument();
        },
    );

    it('does not offer the actions the DAO has no permission for', async () => {
        mockPermissions([]);
        render(<TestComponent />);

        await openSearch();
        expect(screen.getAllByRole('option').length).toBeGreaterThan(0);
        expect(
            screen.queryByRole('option', { name: addMembers }),
        ).not.toBeInTheDocument();
        expect(
            screen.queryByRole('option', { name: createGauge }),
        ).not.toBeInTheDocument();
    });

    it('still offers no transfer', async () => {
        mockPermissions([multisigSettingsPermission]);
        render(<TestComponent />);

        await openSearch();
        expect(
            screen.queryByRole('option', { name: /nativeItem.Transfer/ }),
        ).not.toBeInTheDocument();
    });
});
