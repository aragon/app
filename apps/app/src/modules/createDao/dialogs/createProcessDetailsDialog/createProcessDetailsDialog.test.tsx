import { render } from '@testing-library/react';
import type { Hex } from 'viem';
import { Network } from '@/shared/api/daoService';
import * as wizardDetailsDialogModule from '@/shared/components/wizardDetailsDialog';
import { type DaoRoute, DaoRouteContext } from '@/shared/hooks/useDaoRoute';
import * as useHelpCenterLinkModule from '@/shared/hooks/useHelpCenterLink';
import {
    CreateProcessDetailsDialog,
    type ICreateProcessDetailsDialogParams,
    type ICreateProcessDetailsDialogProps,
} from './createProcessDetailsDialog';

describe('<CreateProcessDetailsDialog /> component', () => {
    const wizardDetailsDialogSpy = jest.spyOn(
        wizardDetailsDialogModule,
        'WizardDetailsDialog',
    );
    const useHelpCenterLinkSpy = jest.spyOn(
        useHelpCenterLinkModule,
        'useHelpCenterLink',
    );

    const daoAddress = '0xA941b1C1D9aDC88C9241aA3ACA59E8B8f0386419';
    const network = Network.ETHEREUM_MAINNET;
    const pluginAddress: Hex = '0x0000000000000000000000000000000000000001';
    const dao = { network, address: daoAddress.toLowerCase() };

    beforeEach(() => {
        wizardDetailsDialogSpy.mockReturnValue(
            <div>wizard-details-dialog</div>,
        );
        useHelpCenterLinkSpy.mockReturnValue('https://help.example');
    });

    afterEach(() => {
        wizardDetailsDialogSpy.mockReset();
        useHelpCenterLinkSpy.mockReset();
    });

    const createTestComponent = (
        params: ICreateProcessDetailsDialogParams,
        route: DaoRoute = { kind: 'dao' },
    ) => {
        const props: ICreateProcessDetailsDialogProps = {
            location: { id: 'create-process-details', params },
        };

        return (
            <DaoRouteContext.Provider value={route}>
                <CreateProcessDetailsDialog {...props} />
            </DaoRouteContext.Provider>
        );
    };

    const getWizardLink = () =>
        wizardDetailsDialogSpy.mock.calls.at(-1)?.[0].wizardLink;

    it('links the wizard of the DAO on a DAO route', () => {
        render(createTestComponent({ dao, pluginAddress }));

        expect(getWizardLink()).toEqual(
            `/dao/${network}/${daoAddress.toLowerCase()}/create/${pluginAddress}/process`,
        );
    });

    it('links the wizard of the workspace account when opened inside a workspace', () => {
        render(
            createTestComponent(
                { dao, pluginAddress },
                { kind: 'workspace', ws: 'abc', scope: 'scope-id' },
            ),
        );

        expect(getWizardLink()).toEqual(
            `/account/${network}/${daoAddress}/create/${pluginAddress}/process?ws=abc&scope=scope-id`,
        );
    });

    it('links no wizard without a DAO or a plugin address', () => {
        render(createTestComponent({ pluginAddress }));
        expect(getWizardLink()).toBeUndefined();

        render(createTestComponent({ dao }));
        expect(getWizardLink()).toBeUndefined();
    });
});
