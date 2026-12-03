import { formatUnits, isAddress, parseAbi } from 'viem'
import { useAccount, useConnect, useDisconnect, useReadContract, useSwitchChain } from 'wagmi'
import { explorerUrl, isSepolia, stakingChain } from './network'
import Faucet from './Faucet'
import StakeForm from './StakeForm'
import PositionActions from './PositionActions'
import './dashboard.css'

const stakeLogo = `${import.meta.env.BASE_URL}g-stake.webp`
const rewardLogo = `${import.meta.env.BASE_URL}g-rewards.webp`

const configuredAddress: string | undefined = import.meta.env.VITE_POOL_ADDRESS
const poolAddress =
  configuredAddress && isAddress(configuredAddress) ? configuredAddress : undefined

const poolAbi = parseAbi([
  'function totalStaked() view returns (uint256)',
  'function stakedBalance(address user) view returns (uint256)',
  'function periodFinish() view returns (uint256)',
])

const dateFormat = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'UTC',
})

function stakeValue(amount: bigint | undefined, failed: boolean) {
  if (failed) return 'Unavailable'
  return amount === undefined ? '—' : formatUnits(amount, 18)
}

export default function App() {
  const { address, chainId, isConnected } = useAccount()
  const { connect, connectors, isPending: connecting, error: connectError } = useConnect()
  const { disconnect } = useDisconnect()
  const { switchChain, isPending: switching, error: switchError } = useSwitchChain()

  const totalStake = useReadContract({
    address: poolAddress,
    abi: poolAbi,
    chainId: stakingChain.id,
    functionName: 'totalStaked',
  })

  const userStake = useReadContract({
    address: poolAddress,
    abi: poolAbi,
    chainId: stakingChain.id,
    functionName: 'stakedBalance',
    args: address ? [address] : undefined,
    query: { enabled: Boolean(poolAddress && isConnected && address) },
  })

  const campaignEnd = useReadContract({
    address: poolAddress,
    abi: poolAbi,
    chainId: stakingChain.id,
    functionName: 'periodFinish',
  })

  const connected = isConnected && address
  const wrongNetwork = connected && chainId !== stakingChain.id
  const finish = campaignEnd.data
  let campaignLabel = '—'
  if (campaignEnd.isError) campaignLabel = 'Unavailable'
  else if (finish === 0n) campaignLabel = 'Not scheduled'
  else if (finish !== undefined) {
    const date = new Date(Number(finish) * 1000)
    campaignLabel = Number.isNaN(date.getTime()) ? 'Unavailable' : dateFormat.format(date)
  }

  return (
    <div className="staking-dashboard">
      <header className="dashboard-header">
        <div className="dashboard-brand">
          <img className="brand-mark" src={stakeLogo} alt="" width="36" height="36" />
          <span>G Stake</span>
        </div>
        <div className="wallet-controls">
          <span className="network-tag"><i aria-hidden="true" /> {stakingChain.name}</span>
          {connected ? (
            <>
              <span className="wallet-address" title={address}>
                {address.slice(0, 6)}…{address.slice(-4)}
              </span>
              <button className="quiet-button" type="button" onClick={() => disconnect()}>
                Disconnect
              </button>
            </>
          ) : (
            connectors.map((connector) => (
              <button
                className="connect-button"
                key={connector.uid}
                type="button"
                disabled={connecting}
                onClick={() => connect({ connector })}
              >
                {connecting ? 'Connecting…' : connector.id === 'injected' ? 'Connect wallet' : `Connect ${connector.name}`}
              </button>
            ))
          )}
        </div>
      </header>

      <main className="dashboard-main">
        {(connectError || switchError) && (
          <p className="dashboard-alert" role="alert">
            {switchError?.message ?? connectError?.message}
          </p>
        )}

        <section className="pool-overview" aria-labelledby="overview-heading">
          <div className="pool-art" aria-hidden="true">
            <span className="eth-face eth-top-left" />
            <span className="eth-face eth-top-right" />
            <span className="eth-face eth-center-left" />
            <span className="eth-face eth-center-right" />
            <span className="eth-face eth-bottom-left" />
            <span className="eth-face eth-bottom-right" />
          </div>
          <div className="overview-content">
            <h1 id="overview-heading">G Stake</h1>
            <dl className="overview-metrics">
              <div>
                <dt>Total staked</dt>
                <dd>{stakeValue(totalStake.data, totalStake.isError)}</dd>
                <dd className="metric-unit">STAKE</dd>
              </div>
              <div>
                <dt>Your stake</dt>
                <dd>{connected ? stakeValue(userStake.data, userStake.isError) : '—'}</dd>
                <dd className="metric-unit">STAKE</dd>
              </div>
              <div className="campaign-metric">
                <dt>Campaign ends (UTC)</dt>
                <dd>{campaignLabel}</dd>
              </div>
            </dl>
            <ul className="pool-tokens" aria-label="Pool tokens">
              <li>
                <img src={stakeLogo} alt="" width="40" height="40" />
                <span><strong>G Stake</strong><small>STAKE · Staking token</small></span>
              </li>
              <li>
                <img src={rewardLogo} alt="" width="40" height="40" />
                <span><strong>G Rewards</strong><small>RWD · Reward token</small></span>
              </li>
            </ul>
            {explorerUrl && poolAddress && (
              <a className="dashboard-link" href={`${explorerUrl}/address/${poolAddress}`} target="_blank" rel="noreferrer">
                View pool on Etherscan
              </a>
            )}
          </div>
        </section>

        {!poolAddress ? (
          <p className="dashboard-alert" role="alert">Set a valid VITE_POOL_ADDRESS in .env.local.</p>
        ) : totalStake.isError ? (
          <p className="dashboard-alert" role="alert">Could not read the pool. Check the configured RPC and pool address.</p>
        ) : null}

        {isSepolia && (
          <a className="dashboard-link" href="https://ethereum.org/developers/docs/networks/#sepolia" target="_blank" rel="noreferrer">
            Get Sepolia ETH for gas
          </a>
        )}

        {wrongNetwork && (
          <div className="dashboard-alert network-alert">
            <p>Switch your wallet to {stakingChain.name} to send transactions.</p>
            <button
              className="quiet-button"
              type="button"
              disabled={switching}
              onClick={() => switchChain({ chainId: stakingChain.id })}
            >
              {switching ? 'Switching…' : `Switch to ${stakingChain.name}`}
            </button>
          </div>
        )}

        {connected && poolAddress ? (
          <div className="dashboard-actions">
            <div className="dashboard-deposit">
              <div className="action-card action-stake">
                <StakeForm
                  key={address}
                  address={address}
                  chainId={chainId}
                  poolAddress={poolAddress}
                  onStaked={async () => {
                    await Promise.all([totalStake.refetch(), userStake.refetch()])
                  }}
                />
              </div>
              <div className="action-card action-faucet">
                <Faucet key={address} address={address} chainId={chainId} />
              </div>
            </div>
            <div className="action-card action-position">
              <PositionActions
                key={address}
                address={address}
                chainId={chainId}
                poolAddress={poolAddress}
                staked={userStake.isError ? undefined : userStake.data}
              />
            </div>
          </div>
        ) : !connected && (
          <p className="dashboard-connection-note">
            {connectors.length
              ? 'Connect your wallet to get test tokens and manage your stake.'
              : 'Open a browser with an Ethereum wallet extension to get started.'}
          </p>
        )}
      </main>
    </div>
  )
}
