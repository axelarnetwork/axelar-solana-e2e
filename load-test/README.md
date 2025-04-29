# Load Testing Scripts

This folder contains scripts that can be used to generate load on either the `solana -> evm` path or the `evm -> solana` path.

* Results are collected in `load-test/results/solana-to-evm-results.json` and `load-test/results/evm-to-solana-results.json`,
respectively.
* A wallet file must be specified. An example format and location is defined below.
* To run `solana -> evm` from the repository root: `node load-test/test-solana-to-evm.js <concurrency> <txs> <wait in ms between txs> <startup delay ms>`
* To run `evm -> solana` from the repository root: `node load-test/test-evm-to-solana.js <concurrency> <txs> <wait in ms between txs> <startup delay ms>`

## Prerequisites

### .env

See `dotenv.tmpl` in the repository root

### Wallets

By default, wallets are expected to be found at `~/.data/web3/wallets.wallet.json`

Example contents:

```
{
  "solana": [
    {
      "privateKey": "[75,251,<snip>,132]",
      "publicKey": "HHPQ4kyuQmxhnxNsc94z9rD14r6v71Y3kbvARg7PB11M",
    },
    {
      "privateKey": "[11,3,<snip>,95]",
      "publicKey": "Frbe481enkr8njMUptac97S4y7wvUQ8KD5afo2Djco1G",
    }
  ],
  "avalanche": [
    {
      "privateKey": "0xd26<snip>a",
      "publicKey": "0x88a331C27Bb0Cb1a9E0aD9B1D6E0e2D723979084",
    },
    {
      "privateKey": "0xc97<snip>5",
      "publicKey": "0xE159bb6Da1F286db4044ACE4a353345d8E711Eec",
    }
  ]
}
```

Notes:

* The concurrency of the tests is limited by the number of wallets.
  * Usage of wallets is serialized such that no wallet is used concurrently
  * This is a hard limitation in EVM due to nonce management, and a soft one in Solana,
  where concurrency in this area is theoretically possible but didn't work in practice
  when building these scripts.