import { GukModulesProvider } from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import * as useDaoPlugins from '@/shared/hooks/useDaoPlugins';
import {
    generateDao,
    generateDaoPlugin,
    generateFilterComponentPlugin,
} from '@/shared/testUtils';
import { AddressBookWrapper } from '@/shared/testUtils/addressBookTestUtils';
import { DaoVersionInfo, type IDaoVersionInfoProps } from './daoVersionInfo';

describe('<DaoVersionInfo /> component', () => {
    const useDaoPluginsSpy = jest.spyOn(useDaoPlugins, 'useDaoPlugins');

    beforeEach(() => {
        useDaoPluginsSpy.mockReturnValue([]);
    });

    afterEach(() => {
        useDaoPluginsSpy.mockReset();
    });

    const createTestComponent = (props?: Partial<IDaoVersionInfoProps>) => {
        const completeProps: IDaoVersionInfoProps = {
            dao: generateDao(),
            ...props,
        };

        return (
            <GukModulesProvider>
                <DaoVersionInfo {...completeProps} />
            </GukModulesProvider>
        );
    };

    it('renders the correct terms', () => {
        const dao = generateDao();

        render(createTestComponent({ dao }));

        expect(screen.getByText(/daoVersionInfo.osLabel/)).toBeInTheDocument();
    });

    it('shows the custom name as the term and the contract name beside the version', () => {
        const plugin = generateDaoPlugin({
            name: 'Test',
            release: '1',
            build: '3',
            subdomain: 'multisig',
        });
        const dao = generateDao({ plugins: [plugin], version: '1.3.0' });

        useDaoPluginsSpy.mockReturnValue([
            generateFilterComponentPlugin({ meta: plugin }),
        ]);

        render(createTestComponent({ dao }));

        expect(screen.getByText('Test')).toBeInTheDocument();
        expect(
            screen.getByText(/daoVersionInfo.osValue \(version=1.3.0\)/),
        ).toBeInTheDocument();
        expect(
            screen.getByText(
                /daoVersionInfo.governanceValue \(name=Multisig,release=1,build=3\)/,
            ),
        ).toBeInTheDocument();
    });

    it('shows a plugin row as its short address: the term already names the plugin, so its name shows once', () => {
        const address = '0x899d49F22E105C2Be505FC6c19C36ABa285D437c';
        const plugin = generateDaoPlugin({ address, name: 'Boundless' });
        const dao = generateDao({ plugins: [plugin] });
        useDaoPluginsSpy.mockReturnValue([
            generateFilterComponentPlugin({ meta: plugin }),
        ]);

        render(
            <AddressBookWrapper names={{ [address]: 'Boundless' }}>
                {createTestComponent({ dao })}
            </AddressBookWrapper>,
        );

        expect(screen.getAllByText('Boundless')).toHaveLength(1);
        expect(screen.getByText('0x899d…437c')).toBeInTheDocument();
    });

    it('renders the correct governance link', () => {
        const plugin = generateDaoPlugin({
            address: '0x899d49F22E105C2Be505FC6c19C36ABa285D437c',
        });
        const dao = generateDao({ plugins: [plugin] });

        useDaoPluginsSpy.mockReturnValue([
            generateFilterComponentPlugin({ meta: plugin }),
        ]);
        render(createTestComponent({ dao }));

        const linkElement = screen.getByRole('link', { name: '0x899d…437c' });
        expect(linkElement).toHaveAttribute(
            'href',
            'https://etherscan.io/address/0x899d49F22E105C2Be505FC6c19C36ABa285D437c',
        );
    });
});
