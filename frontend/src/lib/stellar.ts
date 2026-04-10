import { 
  isConnected, 
  requestAccess, 
  signTransaction 
} from '@stellar/freighter-api';
import StellarSdk from '@stellar/stellar-sdk';
import { PaymentRequest } from '@/types';

const NETWORK_PASSPHRASE = process.env.NEXT_PUBLIC_STELLAR_NETWORK === 'mainnet'
  ? 'Public Global Stellar Network ; September 2015'
  : 'Test SDF Network ; September 2015';

const HORIZON_URL = process.env.NEXT_PUBLIC_STELLAR_NETWORK === 'mainnet'
  ? 'https://horizon.stellar.org'
  : 'https://horizon-testnet.stellar.org';

const USDC_ISSUER = process.env.NEXT_PUBLIC_STELLAR_NETWORK === 'mainnet'
  ? 'GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN'
  : 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5';

const server = new StellarSdk.Horizon.Server(HORIZON_URL);
const usdcAsset = new StellarSdk.Asset('USDC', USDC_ISSUER);

interface FreighterResponse {
  address: string;
}

export async function checkFreighter(): Promise<boolean> {
  return isConnected();
}

export async function connectWallet(): Promise<string | null> {
  try {
    const result = await requestAccess() as unknown as FreighterResponse;
    return result.address;
  } catch (error) {
    console.error('Failed to connect wallet:', error);
    return null;
  }
}

export async function getPublicKey(): Promise<string | null> {
  try {
    const result = await requestAccess() as unknown as FreighterResponse;
    return result.address;
  } catch {
    return null;
  }
}

export async function payWithFreighter(
  payment: PaymentRequest
): Promise<string | null> {
  try {
    // Get user's public key
    const { address } = await requestAccess() as unknown as FreighterResponse;
    
    // Load account
    const account = await server.loadAccount(address);
    
    // Build transaction
    const transaction = new StellarSdk.TransactionBuilder(account, {
      fee: StellarSdk.BASE_FEE,
      networkPassphrase: NETWORK_PASSPHRASE,
    })
      .addOperation(
        StellarSdk.Operation.payment({
          destination: payment.destination,
          asset: usdcAsset,
          amount: payment.amount,
        })
      )
      .addMemo(StellarSdk.Memo.text(payment.memo?.slice(0, 28) || ''))
      .setTimeout(60)
      .build();
    
    // Convert to XDR for Freighter
    const xdr = transaction.toXDR();
    
    // Sign with Freighter
    const signedXDR = await signTransaction(xdr, {
      networkPassphrase: NETWORK_PASSPHRASE,
    });
    
    // Submit transaction
    const signedTx = StellarSdk.TransactionBuilder.fromXDR(
      signedXDR,
      NETWORK_PASSPHRASE
    );
    
    const result = await server.submitTransaction(signedTx);
    
    return result.hash;
  } catch (error) {
    console.error('Payment failed:', error);
    throw error;
  }
}

interface BalanceRecord {
  balance: string;
  asset_type?: string;
  asset_code?: string;
  asset_issuer?: string;
}

export async function getBalance(publicKey: string): Promise<{ xlm: number; usdc: number }> {
  try {
    const account = await server.loadAccount(publicKey);
    
    const xlm = parseFloat(
      account.balances.find((b: BalanceRecord): boolean => 
        b.asset_type === 'native'
      )?.balance || '0'
    );
    
    const usdc = parseFloat(
      account.balances.find((b: BalanceRecord): boolean => 
        b.asset_code === 'USDC' &&
        b.asset_issuer === USDC_ISSUER
      )?.balance || '0'
    );
    
    return { xlm, usdc };
  } catch (error) {
    console.error('Failed to get balance:', error);
    return { xlm: 0, usdc: 0 };
  }
}

export function getExplorerUrl(txHash: string): string {
  const baseUrl = process.env.NEXT_PUBLIC_STELLAR_NETWORK === 'mainnet'
    ? 'https://stellar.expert/explorer/public'
    : 'https://stellar.expert/explorer/testnet';
  return `${baseUrl}/tx/${txHash}`;
}

export { server, usdcAsset, NETWORK_PASSPHRASE };
