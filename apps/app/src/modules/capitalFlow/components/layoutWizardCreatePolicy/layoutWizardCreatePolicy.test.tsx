import { QueryClient } from '@tanstack/react-query';
import type { ReactElement } from 'react';
import type { ILayoutWizardProps } from '@/modules/application/components/layouts/layoutWizard';
import { Network } from '@/shared/api/daoService';
import { generateDao, generateDaoPlugin } from '@/shared/testUtils';
import { daoUtils } from '@/shared/utils/daoUtils';
import {
    type ILayoutWizardCreatePolicyProps,
    LayoutWizardCreatePolicy,
} from './layoutWizardCreatePolicy';

describe('<LayoutWizardCreatePolicy /> component', () => {
    const resolveDaoIdSpy = jest.spyOn(daoUtils, 'resolveDaoId');
    const fetchQuerySpy = jest.spyOn(QueryClient.prototype, 'fetchQuery');

    const pluginAddress = '0x9fc3dc011b461664c835f2527fffb1169b3c213e';
    const daoAddress = '0x1111111111111111111111111111111111111111';

    beforeEach(() => {
        resolveDaoIdSpy.mockResolvedValue('dao-id');
        fetchQuerySpy.mockResolvedValue(
            generateDao({
                address: daoAddress,
                plugins: [
                    generateDaoPlugin({
                        address: pluginAddress,
                        isProcess: true,
                    }),
                ],
            }),
        );
    });

    afterEach(() => {
        resolveDaoIdSpy.mockReset();
        fetchQuerySpy.mockReset();
    });

    // The layout is an async server component, so its element is inspected for the props it hands the wizard layout.
    const getWizardProps = async (
        props?: Partial<ILayoutWizardCreatePolicyProps>,
    ) => {
        const completeProps: ILayoutWizardCreatePolicyProps = {
            params: Promise.resolve({
                addressOrEns: 'test-dao-address',
                network: Network.ETHEREUM_SEPOLIA,
                pluginAddress,
            }),
            ...props,
        };

        const element = (await LayoutWizardCreatePolicy(
            completeProps,
        )) as ReactElement<ILayoutWizardProps>;

        return element.props;
    };

    it('renders the wizard layout with the create-policy name, targeting the DAO of the plugin', async () => {
        const wizardProps = await getWizardProps();

        expect(wizardProps.name).toEqual(
            'app.capitalFlow.layoutWizardCreatePolicy.name',
        );
        expect(wizardProps.targetDaoAddress).toEqual(daoAddress);
    });

    it('exits the wizard to the settings of the DAO by default', async () => {
        const wizardProps = await getWizardProps();

        expect(wizardProps.exitPath).toEqual(
            `/dao/${Network.ETHEREUM_SEPOLIA}/test-dao-address/settings`,
        );
    });

    it('exits the wizard to the given exit path, e.g. the settings of a workspace account', async () => {
        const exitPath = '/account/ethereum-sepolia/0x123/settings?scope=x';
        const wizardProps = await getWizardProps({ exitPath });

        expect(wizardProps.exitPath).toEqual(exitPath);
    });

    it('renders the page inside the wizard layout', async () => {
        const children = <div data-testid="page-mock" />;
        const wizardProps = await getWizardProps({ children });

        expect(wizardProps.children).toBe(children);
    });

    it('falls back to the main DAO when the DAO read fails', async () => {
        fetchQuerySpy.mockRejectedValue(new Error('read failed'));
        const wizardProps = await getWizardProps();

        expect(wizardProps.targetDaoAddress).toBeUndefined();
        expect(wizardProps.exitPath).toEqual(
            `/dao/${Network.ETHEREUM_SEPOLIA}/test-dao-address/settings`,
        );
    });
});
