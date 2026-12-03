import { useState } from 'react'
import { BaseError, erc20Abi, formatUnits, isAddress, parseAbi } from 'viem'
import type { Address } from 'viem'
import { usePublicClient, useReadContract, useWriteContract } from 'wagmi'
import { stakingChain } from './network'

const configuredFaucet: string | undefined = import.meta.env.VITE_FAUCET_ADDRESS
const configuredToken: string | undefined = import.meta.env.VITE_STAKE_TOKEN_ADDRESS

const faucetAddress =
  configuredFaucet && isAddress(configuredFaucet) ? configuredFaucet : undefined
const tokenAddress =
  configuredToken && isAddress(configuredToken) ? configuredToken : undefined

const faucetAbi = parseAbi([
  'function hasClaimed(address user) view returns (bool)',
  'function claim()',
  'error AlreadyClaimed()',
])

export default function Faucet({ address, chainId }: {
  address: Address
  chainId: number | undefined
}) {
  const client = usePublicClient({ chainId: stakingChain.id })
  const { writeContractAsync } = useWriteContract()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const claimed = useReadContract({
    address: faucetAddress,
    abi: faucetAbi,
    chainId: stakingChain.id,
    functionName: 'hasClaimed',
    args: [address],
  })

  const balance = useReadContract({
    address: tokenAddress,
    abi: erc20Abi,
    chainId: stakingChain.id,
    functionName: 'balanceOf',
    args: [address],
  })

  async function claimTokens() {
    if (!client || !faucetAddress || chainId !== stakingChain.id || pending) return

    setPending(true)
    setError(null)

    try {
      const hash = await writeContractAsync({
        address: faucetAddress,
        abi: faucetAbi,
        chainId: stakingChain.id,
        functionName: 'claim',
      })

      const receipt = await client.waitForTransactionReceipt({ hash })
      if (receipt.status !== 'success') {
        throw new Error('The faucet transaction reverted.')
      }

      await Promise.all([claimed.refetch(), balance.refetch()])
    } catch (cause) {
      setError(
        cause instanceof BaseError
          ? cause.shortMessage
          : cause instanceof Error
            ? cause.message
            : 'Could not claim test tokens.',
      )
    } finally {
      setPending(false)
    }
  }

  if (!faucetAddress || !tokenAddress) {
    return <p role="alert">Check the faucet and STAKE token addresses in .env.local.</p>
  }

  return (
    <section aria-labelledby="faucet-heading">
      <h3 id="faucet-heading">Test token faucet</h3>

      <p aria-live="polite">
        Wallet balance:{' '}
        {balance.isError
          ? 'Unavailable'
          : balance.data === undefined
            ? 'Loading…'
            : `${formatUnits(balance.data, 18)} STAKE`}
      </p>

      <button
        type="button"
        disabled={
          !client || chainId !== stakingChain.id || pending ||
          claimed.isError || claimed.data !== false
        }
        onClick={claimTokens}
      >
        {pending ? 'Waiting for confirmation…' : 'Get 100 STAKE'}
      </button>

      {claimed.data === true && <p>Test tokens already claimed for this wallet.</p>}
      {claimed.isError && <p role="alert">Could not read the faucet. Check the configured RPC and faucet address.</p>}
      {error && <p role="alert">{error}</p>}
    </section>
  )
}