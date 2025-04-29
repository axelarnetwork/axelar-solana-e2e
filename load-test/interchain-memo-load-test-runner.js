const path = require('path');
const solanaWeb3 = require('@solana/web3.js');
const { PublicKey } = solanaWeb3;
const utils = require('../lib/utils.js');

const { AXELAR_SOLANA_GATEWAY_PROGRAM_ID } = require('@eiger/solana-axelar/anchor/gateway');
const { axelarSolanaMemoProgramProgram, AXELAR_SOLANA_MEMO_PROGRAM_PROGRAM_ID } = require('@eiger/solana-axelar/anchor/memo-program');

const { logger, appendResults, WalletRepository, setupEvmConnection, setupSolanaConnection } = require('./utils');
const EVMInterchainMemoTrafficGenerator = require('./interchain-memo-traffic-generator-evm');
const SolanaInterchainMemoTrafficGenerator = require('./interchain-memo-traffic-generator-solana');

class InterchainMemoLoadTestRunner {
  constructor(options = {}) {
    this.options = {
      resultFile: options.resultFile || path.join(__dirname, 'results', 'interchain-memo-results.json'),
      evmChain: options.evmChain || process.env.EVM_CHAIN,
      solanaChain: options.solanaChain || process.env.SOLANA_CHAIN,
      walletFile: options.walletFile,
      ...options
    };
    
    this.walletRepository = new WalletRepository(this.options.walletFile);
  }

  async runTest(direction, txPerKey = 1, parallelism = 1, delayPerTx = 0, threadStartupDelay = 1000) {
    const params = { txPerKey, parallelism, delayPerTx, threadStartupDelay };
    
    if (direction === 'solana-to-evm') {
      return this._runTestWithWallets(
        this.walletRepository.getSolanaWallets(), 
        this.createSolanaInterchainMemoTrafficGenerator.bind(this),
        this.options.evmChain,
        'solana-to-evm',
        params
      );
    } else if (direction === 'evm-to-solana') {
      return this._runTestWithWallets(
        this.walletRepository.getEVMWallets(),
        this.createEvmInterchainMemoTrafficGenerator.bind(this),
        this.options.solanaChain,
        'evm-to-solana',
        params
      );
    } else {
      throw new Error(`Unknown direction: ${direction}`);
    }
  }

  async _runTestWithWallets(wallets, generatorFactory, destinationChain, direction, params) {
    const { txPerKey, parallelism, delayPerTx, threadStartupDelay } = params;
    
    if (wallets.length === 0) {
      throw new Error(`No wallets found for ${direction}`);
    }

    if (parallelism > wallets.length) {
      throw new Error(`Requested parallelism (${parallelism}) exceeds the number of available wallets (${wallets.length})`);
    }

    const selectedWallets = wallets.slice(0, parallelism);
    logger.info(`Using ${selectedWallets.length} wallets for parallel execution`);

    const startTime = new Date();

    const promises = selectedWallets.map(async (wallet, index) => {
      const initialDelay = index * threadStartupDelay;
      const trafficGenerator = await generatorFactory(wallet.privateKey);
      return await trafficGenerator.generateTraffic(destinationChain, initialDelay, txPerKey, delayPerTx);
    });

    const txHashesPerWallet = await Promise.all(promises);
    const allTxHashes = txHashesPerWallet.flat();

    const resultEntry = {
      timestamp: new Date().toISOString(),
      direction,
      parallelism,
      txsPerKey: txPerKey,
      delayPerTx: delayPerTx,
      threadStartupDelay: threadStartupDelay,
      totalTxs: allTxHashes.length,
      duration: (new Date() - startTime) / 1000,
      txs: allTxHashes
    };

    await appendResults(this.options.resultFile, resultEntry);
    logger.info(`Test complete. ${allTxHashes.length} transaction hashes saved to results file`);

    return allTxHashes;
  }

  runTestForSolana(txPerKey, parallelism, delayPerTx, threadStartupDelay) {
    return this.runTest('solana-to-evm', txPerKey, parallelism, delayPerTx, threadStartupDelay);
  }

  runTestForEvm(txPerKey, parallelism, delayPerTx, threadStartupDelay) {
    return this.runTest('evm-to-solana', txPerKey, parallelism, delayPerTx, threadStartupDelay);
  }

  async createSolanaInterchainMemoTrafficGenerator(solanaPrivateKey) {
    const solanaConnection = setupSolanaConnection(solanaPrivateKey);

    const evmMemoInfo = utils.getContractInfo('AxelarMemo', this.options.evmChain);
    const solanaMemoInfo = utils.getContractInfo('axelar_solana_memo_program', this.options.solanaChain);

    const [gatewayRootPdaPublicKey] = PublicKey.findProgramAddressSync(
      [Buffer.from('gateway')],
      AXELAR_SOLANA_GATEWAY_PROGRAM_ID,
    );
    
    const [counterPdaPublicKey] = PublicKey.findProgramAddressSync(
      [gatewayRootPdaPublicKey.toBuffer()],
      AXELAR_SOLANA_MEMO_PROGRAM_PROGRAM_ID,
    );

    const [signingPda] = PublicKey.findProgramAddressSync(
      [Buffer.from('gtw-call-contract')],
      AXELAR_SOLANA_MEMO_PROGRAM_PROGRAM_ID,
    );

    const solanaMemoProgram = axelarSolanaMemoProgramProgram({
      programId: new PublicKey(solanaMemoInfo.address),
      provider: solanaConnection.provider,
    });

    return new SolanaInterchainMemoTrafficGenerator(
      evmMemoInfo,
      solanaMemoInfo,
      solanaMemoProgram,
      signingPda,
      gatewayRootPdaPublicKey,
      counterPdaPublicKey,
      solanaConnection,
    );
  }

  async createEvmInterchainMemoTrafficGenerator(evmPrivateKey) {
    // Get chains info to ensure environment is loaded
    utils.getChainsInfo();

    const evmMemoInfo = utils.getContractInfo('AxelarMemo', this.options.evmChain);
    const solanaMemoInfo = utils.getContractInfo('axelar_solana_memo_program', this.options.solanaChain);

    const [gatewayRootPdaPublicKey] = PublicKey.findProgramAddressSync(
      [Buffer.from('gateway')],
      AXELAR_SOLANA_GATEWAY_PROGRAM_ID,
    );
    
    const [counterPdaPublicKey] = PublicKey.findProgramAddressSync(
      [gatewayRootPdaPublicKey.toBuffer()],
      AXELAR_SOLANA_MEMO_PROGRAM_PROGRAM_ID,
    );

    const evmConnection = setupEvmConnection(evmPrivateKey);

    const evmMemoContract = await utils.getEvmContract(
      evmConnection.wallet,
      'AxelarMemo',
      evmMemoInfo.address,
    );

    return new EVMInterchainMemoTrafficGenerator(
      evmMemoContract,
      solanaMemoInfo,
      counterPdaPublicKey,
      evmConnection,
    );
  }
}

module.exports = InterchainMemoLoadTestRunner;