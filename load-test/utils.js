const fs = require('fs');
const path = require('path');
const { getChainsInfo, getContractInfo } = require('../lib/utils');
const ethers = require('ethers');
const solanaWeb3 = require('@solana/web3.js');
const anchor = require('@coral-xyz/anchor');
const { Wallet } = anchor;
const { Keypair, PublicKey } = solanaWeb3;

const logger = {
  level: process.env.LOG_LEVEL || 'info',
  levels: { debug: 0, info: 1, warn: 2, error: 3 },
  
  debug(message) {
    if (this.levels[this.level] <= this.levels.debug) console.debug(`[DEBUG] ${message}`);
  },
  
  info(message) {
    if (this.levels[this.level] <= this.levels.info) console.log(`[INFO] ${message}`);
  },
  
  warn(message) {
    if (this.levels[this.level] <= this.levels.warn) console.warn(`[WARN] ${message}`);
  },
  
  error(message, error = null) {
    if (this.levels[this.level] <= this.levels.error) {
      console.error(`[ERROR] ${message}`);
      if (error && error.stack) console.error(error.stack);
    }
  }
};

function ensureDirectoryExists(filePath) {
  const dirname = path.dirname(filePath);
  if (!fs.existsSync(dirname)) {
    fs.mkdirSync(dirname, { recursive: true });
    logger.info(`Created directory: ${dirname}`);
  }
}

async function appendResults(filePath, resultEntry) {
  ensureDirectoryExists(filePath);
  const lockFilePath = `${filePath}.lock`;
  
  while (fs.existsSync(lockFilePath)) {
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  
  try {
    fs.writeFileSync(lockFilePath, new Date().toISOString());
    
    let results = [];
    if (fs.existsSync(filePath)) {
      try {
        const fileContent = fs.readFileSync(filePath, 'utf8');
        results = JSON.parse(fileContent);
        if (!Array.isArray(results)) results = [];
      } catch (error) {
        logger.warn(`Error reading results file: ${error.message}. Starting fresh.`);
      }
    }
    
    results.push(resultEntry);
    fs.writeFileSync(filePath, JSON.stringify(results, null, 2));
    logger.info(`Appended results to ${filePath}`);
  } finally {
    if (fs.existsSync(lockFilePath)) {
      fs.unlinkSync(lockFilePath);
    }
  }
}

class WalletRepository {
  constructor(filePath) {
    this.filePath = filePath;
    this.wallets = null;
  }

  load() {
    if (!fs.existsSync(this.filePath)) {
      throw new Error(`Wallet file not found at ${this.filePath}`);
    }
    
    try {
      this.wallets = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
      return this.wallets;
    } catch (error) {
      throw new Error(`Failed to parse wallet file: ${error.message}`);
    }
  }
  
  getAll() {
    if (this.wallets === null) {
      this.load();
    }
    return this.wallets;
  }
  
  getSolanaWallets() {
    const wallets = this.getAll();
    if (!wallets.solana || !Array.isArray(wallets.solana)) {
      return [];
    }
    return wallets.solana;
  }
  
  getEVMWallets() {
    const wallets = this.getAll();
    if (!wallets.evm && wallets.avalanche) {
      logger.info('Using wallets.avalanche for EVM wallets');
      return wallets.avalanche;
    }
    if (!wallets.evm || !Array.isArray(wallets.evm)) {
      return [];
    }
    return wallets.evm;
  }
}

function setupEvmConnection(privateKey) {
  const chainsInfo = getChainsInfo();
  const evmRpc = chainsInfo.chains[process.env.EVM_CHAIN].rpc;
  const evmProvider = new ethers.providers.JsonRpcProvider(evmRpc);
  const evmWallet = new ethers.Wallet(privateKey, evmProvider);

  return {
      chainName: process.env.EVM_CHAIN,
      provider: evmProvider,
      wallet: evmWallet,
  };
}

function setupSolanaConnection(privateKey) {
  const chainsInfo = getChainsInfo();
  const solanaRpc = chainsInfo.chains[process.env.SOLANA_CHAIN].rpc;
  const solanaConnection = new solanaWeb3.Connection(solanaRpc, {
      commitment: 'finalized',
      /** time to allow for the server to initially process a transaction (in milliseconds) */
      confirmTransactionInitialTimeout: 900000,
  });
  const solanaWallet = new Wallet(
      Keypair.fromSecretKey(
          Uint8Array.from(JSON.parse(privateKey)),
      ),
  );
  const solanaProvider = new anchor.AnchorProvider(
      solanaConnection,
      solanaWallet,
      { commitment: 'finalized' },
  );
  const solanaGasServiceInfo = getContractInfo(
      'axelar_solana_gas_service',
      process.env.SOLANA_CHAIN,
  );
  return {
      chainName: process.env.SOLANA_CHAIN,
      connection: solanaConnection,
      wallet: solanaWallet,
      provider: solanaProvider,
      gasService: new PublicKey(solanaGasServiceInfo.address),
      gasConfigPda: new PublicKey(solanaGasServiceInfo.config_pda),
  };
}


module.exports = {
  logger,
  ensureDirectoryExists,
  appendResults,
  WalletRepository,
  setupEvmConnection,
  setupSolanaConnection
};