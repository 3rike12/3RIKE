import { Web3Auth } from '@web3auth/modal';
import { CHAIN_NAMESPACES, WEB3AUTH_NETWORK } from '@web3auth/base';
import { EthereumPrivateKeyProvider } from '@web3auth/ethereum-provider';
import { type IProvider } from '@web3auth/base';

const WEB3AUTH_CLIENT_ID = import.meta.env.VITE_WEB3AUTH_CLIENT_ID || 'placeholder_get_from_dashboard';

const chainConfig = {
  chainNamespace: CHAIN_NAMESPACES.EIP155,
  chainId: '0x127', // Hedera testnet chain ID (295 in decimal)
  rpcTarget: 'https://testnet.hashio.io/api',
  displayName: 'Hedera Testnet',
  blockExplorerUrl: 'https://hashscan.io/testnet',
  ticker: 'HBAR',
  tickerName: 'HBAR',
  logo: '/hedera.svg',
};

let web3auth: Web3Auth | null = null;

export async function initWeb3Auth(): Promise<Web3Auth> {
  if (web3auth) return web3auth;

  const privateKeyProvider = new EthereumPrivateKeyProvider({
    config: { chainConfig },
  });

  web3auth = new Web3Auth({
    clientId: WEB3AUTH_CLIENT_ID,
    web3AuthNetwork: WEB3AUTH_NETWORK.SAPPHIRE_DEVNET,
    privateKeyProvider: privateKeyProvider as any,
  });

  await web3auth.init();
  return web3auth;
}

export function getWeb3Auth(): Web3Auth | null {
  return web3auth;
}

export function getProvider(): IProvider | null {
  return web3auth?.provider || null;
}

export async function getAccounts(): Promise<string[]> {
  const provider = getProvider();
  if (!provider) return [];

  try {
    const accounts = await provider.request<never, string[]>({
      method: 'eth_accounts',
    });
    return (accounts || []).filter((a): a is string => typeof a === 'string');
  } catch {
    return [];
  }
}

export async function connectWeb3Auth(): Promise<IProvider | null> {
  const auth = await initWeb3Auth();
  if (auth.connected) return auth.provider;

  const provider = await auth.connect();
  return provider;
}

export async function disconnectWeb3Auth(): Promise<void> {
  if (web3auth?.connected) {
    await web3auth.logout();
  }
}
