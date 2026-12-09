const createAppKit = jest.fn();
const modal = {
    open: jest.fn(),
    close: jest.fn(),
    isOpen: jest.fn(() => false),
    switchNetwork: jest.fn(),
};
const useAppKitState = jest.fn();
const useAppKitAccount = jest.fn(() => ({ isConnected: false }));
const useDisconnect = jest.fn(() => ({ disconnect: jest.fn() }));

export { createAppKit, modal, useAppKitAccount, useAppKitState, useDisconnect };
