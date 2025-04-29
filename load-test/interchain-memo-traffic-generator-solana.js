const utils = require('../lib/utils.js');
const InterchainMemoTrafficGenerator = require('./interchain-memo-traffic-generator');

const { AXELAR_SOLANA_GATEWAY_PROGRAM_ID } = require('@eiger/solana-axelar/anchor/gateway');
const { AXELAR_SOLANA_MEMO_PROGRAM_PROGRAM_ID } = require('@eiger/solana-axelar/anchor/memo-program');

class SolanaInterchainMemoTrafficGenerator extends InterchainMemoTrafficGenerator {
  constructor(
    evmMemoInfo,
    solanaMemoProgram,
    signingPda,
    gatewayRootPdaPublicKey,
    counterPdaPublicKey,
    solanaConnection,
  ) {
    super();
    this.evmMemoInfo = evmMemoInfo;
    this.solanaMemoProgram = solanaMemoProgram;
    this.signingPda = signingPda;
    this.gatewayRootPdaPublicKey = gatewayRootPdaPublicKey;
    this.counterPdaPublicKey = counterPdaPublicKey;
    this.solanaConnection = solanaConnection;
  }

  async sendMemo(destinationChain) {
    const randomSuffix = utils.generateRandomString(2);
    const memo = 'e2e test' + randomSuffix;
    
    const tx = await this.solanaMemoProgram.methods.sendToGateway(
      memo,
      destinationChain,
      this.evmMemoInfo.address,
    ).accounts({
      id: AXELAR_SOLANA_MEMO_PROGRAM_PROGRAM_ID,
      memoCounterPda: this.counterPdaPublicKey,
      signingPda0: this.signingPda,
      gatewayRootPda: this.gatewayRootPdaPublicKey,
      gatewayProgram: AXELAR_SOLANA_GATEWAY_PROGRAM_ID,
    }).transaction();

    return await utils.sendSolanaTransaction(this.solanaConnection, tx);
  }
}

module.exports = SolanaInterchainMemoTrafficGenerator;