import { render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import type { ILayoutWizardProps } from '@/modules/application/components/layouts/layoutWizard';
import { Network } from '@/shared/api/daoService';
import {
    type ILayoutWizardCreateProcessProps,
    LayoutWizardCreateProcess,
} from './layoutWizardCreateProcess';

jest.mock('@/modules/application/components/layouts/layoutWizard', () => ({
    LayoutWizard: (props: ILayoutWizardProps) => (
        <div data-testid="layout-wizard-mock">{props.name as string}</div>
    ),
}));

describe('<LayoutWizardCreateProcess /> component', () => {
    const createTestComponent = async (
        props?: Partial<ILayoutWizardCreateProcessProps>,
    ) => {
        const completeProps: ILayoutWizardCreateProcessProps = {
            params: Promise.resolve({
                addressOrEns: 'test-dao-address',
                network: Network.ETHEREUM_SEPOLIA,
            }),
            ...props,
        };

        const Component = await LayoutWizardCreateProcess(completeProps);

        return Component;
    };

    it('renders and passes the create-process wizard name prop to children', async () => {
        render(await createTestComponent());
        expect(screen.getByTestId('layout-wizard-mock')).toBeInTheDocument();
        expect(
            screen.getByText(/layoutWizardCreateProcess.name/),
        ).toBeInTheDocument();
    });

    // The layout is an async server component, so its element is inspected for the props it hands the wizard layout.
    const getWizardProps = async (
        props?: Partial<ILayoutWizardCreateProcessProps>,
    ) =>
        ((await createTestComponent(props)) as ReactElement<ILayoutWizardProps>)
            .props;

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
});
