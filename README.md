# G Stake

A React dashboard for an ERC-20 staking pool on Ethereum Sepolia. Connect a browser wallet, request test tokens, stake them, and see how deposits, withdrawals, and rewards change on-chain balances.

The dashboard runs on React, TypeScript, and Vite. Wagmi manages wallet connections and contract interactions, viem handles Ethereum calls and token amounts, and TanStack Query refreshes balances after confirmed transactions.

[Solidity contracts, tests, and deployment scripts](https://github.com/MilosGrebec/defi-staking)

## What you can do

- Read the total staked amount and campaign end time before connecting a wallet.
- Claim 100 test `STAKE` from the faucet once per address.
- Approve the intended amount when an allowance is needed, then stake it in the pool.
- Withdraw part or all of your position, claim accrued `RWD`, and check the reward balance in your wallet.

G Stake and G Rewards are the dashboard names for the `STAKE` and `RWD` demo tokens. On Sepolia, transactions use **Sepolia ETH** for gas. The in-app faucet dispenses `STAKE`. For gas, use a [Sepolia ETH faucet](https://ethereum.org/developers/docs/networks/#sepolia).

## Run locally

Use Node.js 24 and npm. For wallet actions, use a supported browser extension such as MetaMask.

```bash
git clone https://github.com/MilosGrebec/defi-staking-web.git
cd defi-staking-web
npm ci
```

### Sepolia

Create `.env.sepolia.local` in the project root. These values point to the original Sepolia smoke-test deployment on chain ID `11155111`.

```dotenv
VITE_NETWORK=sepolia
VITE_RPC_URL=https://ethereum-sepolia-rpc.publicnode.com
VITE_POOL_ADDRESS=0xb61e3B0B0566aebd5ECF677069b8af812Bd40394
VITE_STAKE_TOKEN_ADDRESS=0x3761C833deeC54a157d284c3a3399808bCCe603F
VITE_FAUCET_ADDRESS=0x93610Fa3021FAAeC739AF2D909186f09f4Dc94E6
```

```bash
npm run dev -- --mode sepolia
```

Open the URL printed by Vite, connect your wallet, and select Sepolia. The frontend reads the reward token address from the pool. The [smoke-test campaign](https://sepolia.etherscan.io/address/0xb61e3B0B0566aebd5ECF677069b8af812Bd40394) was scheduled to end on **4 December 2026 at 13:04 UTC**. After the deadline, existing positions can still be withdrawn and accrued rewards claimed. Use a fresh deployment to test new reward accrual after that date.

### Anvil

Start Anvil and deploy a local pool by following the [contract repository instructions](https://github.com/MilosGrebec/defi-staking#deploy-to-anvil). Create `.env.local` with the local RPC and the addresses printed by that deployment:

```dotenv
VITE_NETWORK=anvil
VITE_RPC_URL=http://127.0.0.1:8545
VITE_POOL_ADDRESS=
VITE_STAKE_TOKEN_ADDRESS=
VITE_FAUCET_ADDRESS=
```

Fill all three address fields before starting the app, then run `npm run dev`. Use Anvil chain ID `31337` in your browser wallet. Mode-specific local settings take precedence when running with `--mode sepolia`.

## Build

```bash
npm run lint
npm run build -- --mode sepolia
npm run preview
```

Use `dist/` as the output directory for static hosting. Set the Sepolia environment variables at build time. Vite includes `VITE_*` values in the client bundle, so keep private keys and other secrets out of frontend configuration. See the [Vite environment documentation](https://vite.dev/guide/env-and-mode) for file precedence and build modes.
