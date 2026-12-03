import { foundry, sepolia } from 'wagmi/chains'

const network: string = import.meta.env.VITE_NETWORK ?? 'anvil'

if (network !== 'anvil' && network !== 'sepolia') {
  throw new Error('VITE_NETWORK must be anvil or sepolia.')
}

export const isSepolia = network === 'sepolia'
export const stakingChain = isSepolia ? sepolia : foundry
export const explorerUrl = isSepolia ? sepolia.blockExplorers.default.url : undefined
