import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { BaseError, formatUnits, parseAbi, parseUnits,erc20Abi } from 'viem'
import type { Address } from 'viem'
import { usePublicClient, useReadContract, useWriteContract } from 'wagmi'
import { stakingChain } from './network'

const positionAbi = parseAbi([
  'function earned(address user) view returns (uint256)',
  'function withdraw(uint256 amount)',
  'function claimReward()',
  'function rewardToken() view returns (address)'  
])

type Props = {
  address: Address
  chainId: number | undefined
  poolAddress: Address
  staked: bigint | undefined
}

export default function PositionActions({ address, chainId, poolAddress, staked }: Props) {
  const [input, setInput] = useState('')
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState('')
  const queryClient = useQueryClient()
  const client = usePublicClient({ chainId: stakingChain.id })
  const { writeContractAsync } = useWriteContract()

  const earned = useReadContract({
    address: poolAddress,
    abi: positionAbi,
    chainId: stakingChain.id,
    functionName: 'earned',
    args: [address],
    query: { refetchInterval: 4000 },
  })
  const rewardToken = useReadContract({
    address: poolAddress,
    abi: positionAbi,
    chainId: stakingChain.id,
    functionName: 'rewardToken',
    })
  const rewardBalance = useReadContract({
    address: rewardToken.data,
    abi: erc20Abi,
    chainId: stakingChain.id,
    functionName: 'balanceOf',
    args: [address],
    query: { enabled: Boolean(rewardToken.data) },
  })

  const value = input.trim().replace(',', '.')
  const amount = /^\d+(\.\d{1,18})?$/.test(value) ? parseUnits(value, 18) : 0n
  const canWrite = Boolean(client) && chainId === stakingChain.id && !pending
  const canWithdraw = staked !== undefined && amount > 0n && amount <= staked
  const canClaim = !earned.isError && (earned.data ?? 0n) > 0n

  async function submit(action: 'withdraw' | 'claim') {
    if (!client || !canWrite) return
    if (action === 'withdraw' ? !canWithdraw : !canClaim) return

    setPending(true)
    setMessage('Confirm the transaction in your wallet.')

    try {
      const options = {
        account: address,
        address: poolAddress,
        abi: positionAbi,
        chainId: stakingChain.id,
      } as const

      const hash = action === 'withdraw'
        ? await writeContractAsync({ ...options, functionName: 'withdraw', args: [amount] })
        : await writeContractAsync({ ...options, functionName: 'claimReward' })

      setMessage(`Waiting for ${stakingChain.name} to confirm…`)

      let replaced = false
      const receipt = await client.waitForTransactionReceipt({
        hash,
        onReplaced: ({ reason }) => {
          replaced = reason !== 'repriced'
        },
      })

      if (replaced) throw new Error('Transaction cancelled or replaced.')
      if (receipt.status !== 'success') throw new Error('Transaction reverted.')

      await queryClient.invalidateQueries()

      if (action === 'withdraw') setInput('')
      setMessage(action === 'withdraw' ? 'Withdrawal confirmed.' : 'Rewards claimed.')
    } catch (cause) {
      setMessage(
        cause instanceof BaseError
          ? cause.shortMessage
          : cause instanceof Error
            ? cause.message
            : 'Transaction failed.',
      )
    } finally {
      setPending(false)
    }
  }

  return (
    <section aria-labelledby="position-heading">
      <h3 id="position-heading">Manage position</h3>

      <label>
        Amount to withdraw
        <input
          inputMode="decimal"
          value={input}
          disabled={pending}
          onChange={(event) => setInput(event.target.value)}
        />
      </label>
      <button type="button" disabled={!canWrite || !canWithdraw} onClick={() => submit('withdraw')}>
        Withdraw
      </button>

      <p>
        Claimable rewards:{' '}
        {earned.isError
          ? 'Unavailable'
          : earned.data === undefined
            ? 'Loading…'
            : `${formatUnits(earned.data, 18)} RWD`}
      </p>
      <button type="button" disabled={!canWrite || !canClaim} onClick={() => submit('claim')}>
        Claim rewards
      </button>
      <p aria-live="polite">
        RWD in wallet:{' '}
        {rewardToken.isError || rewardBalance.isError
            ? 'Unavailable'
            : rewardBalance.data === undefined
            ? 'Loading…'
            : `${formatUnits(rewardBalance.data, 18)} RWD`}
       </p>
      {message && <p role="status">{message}</p>}
    </section>
  )
}