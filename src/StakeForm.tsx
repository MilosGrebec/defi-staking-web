import { useState } from 'react'
import { BaseError, erc20Abi, isAddress, parseAbi, parseUnits } from 'viem'
import type { Address } from 'viem'
import { usePublicClient, useReadContract, useWriteContract } from 'wagmi'
import { stakingChain } from './network'

const configuredToken: string | undefined = import.meta.env.VITE_STAKE_TOKEN_ADDRESS
const tokenAddress =
  configuredToken && isAddress(configuredToken) ? configuredToken : undefined

const stakeAbi = parseAbi(['function stake(uint256 amount)'])

type StakeFormProps = {
  address: Address
  chainId: number | undefined
  poolAddress: Address
  onStaked: () => Promise<void>
}

export default function StakeForm({
  address,
  chainId,
  poolAddress,
  onStaked,
}: StakeFormProps) {
  const [input, setInput] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const client = usePublicClient({ chainId: stakingChain.id })
  const { writeContractAsync } = useWriteContract()

  const balance = useReadContract({
    address: tokenAddress,
    abi: erc20Abi,
    chainId: stakingChain.id,
    functionName: 'balanceOf',
    args: [address],
  })

  const allowance = useReadContract({
    address: tokenAddress,
    abi: erc20Abi,
    chainId: stakingChain.id,
    functionName: 'allowance',
    args: [address, poolAddress],
  })

  const value = input.trim().replace(',', '.')
  const amount = /^\d+(\.\d{1,18})?$/.test(value) ? parseUnits(value, 18) : 0n
  const needsApproval = allowance.data !== undefined && allowance.data < amount

  const canSubmit =
    chainId === stakingChain.id &&
    !pending &&
    !balance.isError &&
    !allowance.isError &&
    balance.data !== undefined &&
    allowance.data !== undefined &&
    amount > 0n &&
    amount <= balance.data

  async function submit() {
    if (!canSubmit || !client || !tokenAddress) return

    setPending(true)
    setError(null)
    setNotice(null)

    try {
      const hash = needsApproval
        ? await writeContractAsync({
            account: address,
            chainId: stakingChain.id,
            address: tokenAddress,
            abi: erc20Abi,
            functionName: 'approve',
            args: [poolAddress, amount],
          })
        : await writeContractAsync({
            account: address,
            chainId: stakingChain.id,
            address: poolAddress,
            abi: stakeAbi,
            functionName: 'stake',
            args: [amount],
          })

      const receipt = await client.waitForTransactionReceipt({
        hash,
        onReplaced({ reason }) {
          if (reason !== 'repriced') {
            throw new Error('The transaction was replaced or cancelled.')
          }
        },
      })

      if (receipt.status !== 'success') {
        throw new Error('The transaction reverted.')
      }

      await allowance.refetch()

      if (needsApproval) {
        setNotice('Approval confirmed. Click Stake to deposit.')
      } else {
        await Promise.all([balance.refetch(), onStaked()])
        setNotice('Stake confirmed.')
      }
    } catch (cause) {
      setError(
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

  if (!tokenAddress) {
    return <p role="alert">Set a valid VITE_STAKE_TOKEN_ADDRESS in .env.local.</p>
  }

  return (
    <section aria-labelledby="stake-heading">
      <h3 id="stake-heading">Stake tokens</h3>

      <label>
        Amount in STAKE
        <input
          type="text"
          inputMode="decimal"
          value={input}
          disabled={pending}
          onChange={(event) => {
            setInput(event.target.value)
            setNotice(null)
            setError(null)
          }}
        />
      </label>

      <button type="button" disabled={!canSubmit || !client} onClick={submit}>
        {pending ? 'Waiting for confirmation…' : needsApproval ? 'Approve' : 'Stake'}
      </button>

      {balance.data !== undefined && amount > balance.data && (
        <p>Insufficient STAKE balance.</p>
      )}
      {(balance.isError || allowance.isError) && (
        <p role="alert">Could not read the token balance or allowance.</p>
      )}
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error}</p>}
    </section>
  )
}
