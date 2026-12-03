import { createConfig, http } from 'wagmi'
import { foundry, sepolia } from 'wagmi/chains'
import { injected } from 'wagmi/connectors'
import { isSepolia, stakingChain } from './network'

const rpcUrl: string | undefined = import.meta.env.VITE_RPC_URL

export const wagmiConfig = createConfig({
  chains: [stakingChain],
  connectors: [injected()],
  transports: {
    [foundry.id]: http(isSepolia ? undefined : rpcUrl),
    [sepolia.id]: http(isSepolia ? rpcUrl : undefined),
  },
})
