import { useEffect, useState } from "react";
import { ethers } from "ethers";
import contractData from "./CarbonCreditTrading.json";
import "./App.css";

const RPC_URL = "http://127.0.0.1:8545";

const CONTRACT_ADDRESS =
  "0xDc64a140Aa3E981100a9becA4E685f962f0cF6C9";

function App() {
  const [provider, setProvider] = useState(null);
  const [contract, setContract] = useState(null);

  const [wallet, setWallet] = useState("");
  const [balance, setBalance] = useState("0");

  const [credits, setCredits] = useState([]);

  const [status, setStatus] = useState("Connecting...");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const [accounts, setAccounts] = useState([]);

  // =========================================================
  // CONNECT BLOCKCHAIN
  // =========================================================

  async function connectBlockchain() {
    try {
      setStatus("Connecting...");
      setMessage("");

      const rpcProvider = new ethers.JsonRpcProvider(RPC_URL);

      const hardhatAccounts = await rpcProvider.send(
        "eth_accounts",
        []
      );

      if (!hardhatAccounts || hardhatAccounts.length < 4) {
        throw new Error(
          "Hardhat node must be running with demo accounts."
        );
      }

      const admin = hardhatAccounts[0];

      const accountBalance =
        await rpcProvider.getBalance(admin);

      const carbonContract = new ethers.Contract(
        CONTRACT_ADDRESS,
        contractData.abi,
        rpcProvider
      );

      setProvider(rpcProvider);
      setContract(carbonContract);
      setAccounts(hardhatAccounts);
      setWallet(admin);
      setBalance(ethers.formatEther(accountBalance));

      setStatus("Connected to Hardhat blockchain");

      await loadCredits(carbonContract);
    } catch (error) {
      console.error(error);

      setStatus(
        error.message ||
          "Blockchain connection failed"
      );
    }
  }

  // =========================================================
  // LOAD ALL CREDITS
  // =========================================================

  async function loadCredits(carbonContract = contract) {
    if (!carbonContract) return;

    try {
      const nextId =
        await carbonContract.nextCreditId();

      const totalCredits =
        Number(nextId) - 1;

      const loadedCredits = [];

      for (
        let id = 1;
        id <= totalCredits;
        id++
      ) {
        try {
          const details =
            await carbonContract.getCreditDetails(id);

          let currentListing = null;

          try {
            currentListing =
              await carbonContract.listings(id);
          } catch {
            currentListing = null;
          }

          loadedCredits.push({
            id: Number(details.creditId),

            projectName:
              details.projectName,

            projectType:
              details.projectType,

            country:
              details.country,

            vintageYear:
              Number(details.vintageYear),

            tonnesCO2e:
              Number(details.tonnesCO2e),

            issuer:
              details.issuer,

            owner:
              details.owner,

            metadataHash:
              details.metadataHash,

            status:
              Number(details.status),

            createdAt:
              Number(details.createdAt),

            retiredAt:
              Number(details.retiredAt),

            retirementReason:
              details.retirementReason,

            listing: currentListing
              ? {
                  active:
                    currentListing.active,

                  seller:
                    currentListing.seller,

                  price:
                    currentListing.price,
                }
              : null,
          });
        } catch {
          // Ignore invalid/non-existing IDs
        }
      }

      setCredits(loadedCredits);
    } catch (error) {
      console.error(
        "Credit loading error:",
        error
      );

      setMessage(
        "Unable to load carbon credits."
      );
    }
  }

  // =========================================================
  // CREATE DEMO CREDIT
  // =========================================================

  async function createDemoCredit() {
    if (!provider || !contract || accounts.length < 4) {
      setMessage(
        "Blockchain is not connected."
      );
      return;
    }

    try {
      setLoading(true);
      setMessage(
        "Creating new carbon credit..."
      );

      const adminSigner =
        await provider.getSigner(accounts[0]);

      const issuerSigner =
        await provider.getSigner(accounts[1]);

      const seller =
        accounts[2];

      const issuerContract =
        contract.connect(issuerSigner);

      const adminContract =
        contract.connect(adminSigner);

      // Register issuer
      try {
        const registerTx =
          await adminContract.registerIssuer(
            accounts[1]
          );

        await registerTx.wait();
      } catch (error) {
        // Issuer may already be registered
        console.log(
          "Issuer registration:",
          error.shortMessage ||
            error.message
        );
      }

      const creditTx =
        await issuerContract.issueCarbonCredit(
          "Solar & Wind Energy Project",
          "Renewable Energy",
          "India",
          2026,
          100,
          seller,
          "QmCarbonChainDemo"
        );

      const receipt =
        await creditTx.wait();

      console.log(
        "Credit creation transaction:",
        receipt.hash
      );

      // Find newest credit
      const nextId =
        await contract.nextCreditId();

      const newCreditId =
        Number(nextId) - 1;

      // Seller lists the credit
      const sellerSigner =
        await provider.getSigner(accounts[2]);

      const sellerContract =
        contract.connect(sellerSigner);

      const listTx =
        await sellerContract.listCreditForSale(
          newCreditId,
          ethers.parseEther("1.0")
        );

      await listTx.wait();

      setMessage(
        `Credit #${newCreditId} created and listed successfully.`
      );

      await refreshBlockchain();
    } catch (error) {
      console.error(error);

      setMessage(
        error.shortMessage ||
          error.reason ||
          error.message ||
          "Could not create demo credit."
      );
    } finally {
      setLoading(false);
    }
  }

  // =========================================================
  // BUY CREDIT
  // =========================================================

  async function buyCredit(credit) {
    if (!provider || !contract) return;

    try {
      setLoading(true);

      setMessage(
        `Purchasing Credit #${credit.id}...`
      );

      // Hardhat Account #3 acts as buyer
      const buyerSigner =
        await provider.getSigner(accounts[3]);

      const buyerContract =
        contract.connect(buyerSigner);

      const tx =
        await buyerContract.buyCredit(
          credit.id,
          {
            value: credit.listing.price,
          }
        );

      await tx.wait();

      setMessage(
        `Credit #${credit.id} purchased successfully.`
      );

      await refreshBlockchain();
    } catch (error) {
      console.error(error);

      setMessage(
        error.shortMessage ||
          error.reason ||
          error.message ||
          "Purchase failed."
      );
    } finally {
      setLoading(false);
    }
  }

  // =========================================================
  // TRANSFER CREDIT
  // =========================================================

  async function transferCredit(credit) {
    if (!provider || !contract) return;

    const newOwner =
      window.prompt(
        "Enter Hardhat account address:\n\n" +
          accounts.join("\n")
      );

    if (!newOwner) return;

    if (!ethers.isAddress(newOwner)) {
      setMessage(
        "Invalid Ethereum address."
      );
      return;
    }

    try {
      setLoading(true);

      setMessage(
        `Transferring Credit #${credit.id}...`
      );

      // Credit is normally owned by buyer account #3
      const buyerSigner =
        await provider.getSigner(accounts[3]);

      const buyerContract =
        contract.connect(buyerSigner);

      const tx =
        await buyerContract.transferCredit(
          credit.id,
          newOwner
        );

      await tx.wait();

      setMessage(
        `Credit #${credit.id} transferred successfully.`
      );

      await refreshBlockchain();
    } catch (error) {
      console.error(error);

      setMessage(
        error.shortMessage ||
          error.reason ||
          error.message ||
          "Transfer failed."
      );
    } finally {
      setLoading(false);
    }
  }

  // =========================================================
  // RETIRE CREDIT
  // =========================================================

  async function retireCredit(credit) {
    if (!provider || !contract) return;

    const reason =
      window.prompt(
        "Enter retirement reason:",
        "Corporate sustainability claim"
      );

    if (!reason) return;

    try {
      setLoading(true);

      setMessage(
        `Retiring Credit #${credit.id}...`
      );

      // Buyer account #3 is the owner after purchase
      const ownerSigner =
        await provider.getSigner(accounts[3]);

      const ownerContract =
        contract.connect(ownerSigner);

      const tx =
        await ownerContract.retireCredit(
          credit.id,
          reason
        );

      await tx.wait();

      setMessage(
        `Credit #${credit.id} permanently retired.`
      );

      await refreshBlockchain();
    } catch (error) {
      console.error(error);

      setMessage(
        error.shortMessage ||
          error.reason ||
          error.message ||
          "Retirement failed."
      );
    } finally {
      setLoading(false);
    }
  }

  // =========================================================
  // REFRESH
  // =========================================================

  async function refreshBlockchain() {
    try {
      setStatus("Refreshing blockchain...");

      const rpcProvider =
        provider ||
        new ethers.JsonRpcProvider(
          RPC_URL
        );

      const carbonContract =
        contract ||
        new ethers.Contract(
          CONTRACT_ADDRESS,
          contractData.abi,
          rpcProvider
        );

      const hardhatAccounts =
        accounts.length
          ? accounts
          : await rpcProvider.send(
              "eth_accounts",
              []
            );

      const adminBalance =
        await rpcProvider.getBalance(
          hardhatAccounts[0]
        );

      setProvider(rpcProvider);
      setContract(carbonContract);
      setAccounts(hardhatAccounts);
      setWallet(hardhatAccounts[0]);
      setBalance(
        ethers.formatEther(
          adminBalance
        )
      );

      await loadCredits(
        carbonContract
      );

      setStatus(
        "Connected to Hardhat blockchain"
      );
    } catch (error) {
      console.error(error);

      setStatus(
        "Blockchain refresh failed"
      );
    }
  }

  // =========================================================
  // INITIAL CONNECTION
  // =========================================================

  useEffect(() => {
    connectBlockchain();
  }, []);

  // =========================================================
  // STATUS
  // =========================================================

  function getStatus(credit) {
    if (!credit) return "Unknown";

    if (credit.status === 4)
      return "Retired";

    if (
      credit.listing &&
      credit.listing.active
    )
      return "Available";

    if (credit.status === 3)
      return "Sold";

    return "Active";
  }

  function getStatusClass(credit) {
    const currentStatus =
      getStatus(credit);

    if (
      currentStatus === "Retired"
    )
      return "retired";

    if (
      currentStatus === "Sold"
    )
      return "sold";

    return "available";
  }

  // =========================================================
  // MARKETPLACE CREDITS
  // =========================================================

  const marketplaceCredits =
    credits.filter(
      (credit) =>
        credit.listing &&
        credit.listing.active
    );

  const ownedCredits =
    credits.filter(
      (credit) =>
        credit.owner?.toLowerCase() ===
        accounts[3]?.toLowerCase()
    );

  const retiredCredits =
    credits.filter(
      (credit) =>
        credit.status === 4
    );

  return (
    <div className="app">

      {/* =================================================
          HEADER
      ================================================= */}

      <header className="header">
        <div className="header-inner">

          <div className="logo">

            <div className="logo-icon">
              🌱
            </div>

            <div className="logo-text">

              <h1>
                CarbonChain
              </h1>

              <span>
                Carbon Credit Marketplace
              </span>

            </div>

          </div>

          <div className="wallet">

            <span className="wallet-dot"></span>

            {wallet
              ? `${wallet.slice(
                  0,
                  6
                )}...${wallet.slice(-4)}`
              : "Connecting..."}

          </div>

        </div>
      </header>


      <main className="container">

        {/* =================================================
            HERO
        ================================================= */}

        <section className="hero">

          <div className="hero-content">

            <span className="hero-badge">
              ⛓ LOCAL BLOCKCHAIN
            </span>

            <h2>
              Trade Carbon Credits
              <br />
              with{" "}
              <span>
                Transparency
              </span>
            </h2>

            <p className="hero-description">
              A decentralized carbon
              credit marketplace powered
              by Ethereum smart contracts
              and blockchain-based
              ownership.
            </p>

            <div className="hero-actions">

              <button
                className="primary-button"
                onClick={
                  refreshBlockchain
                }
                disabled={loading}
              >
                ↻ &nbsp;
                Refresh Blockchain
              </button>

              <button
                className="secondary-button"
                onClick={
                  createDemoCredit
                }
                disabled={loading}
              >
                + Create Demo Credit
              </button>

            </div>

          </div>


          <div className="hero-card">

            <div className="hero-card-icon">
              🌍
            </div>

            <div className="hero-card-label">
              Verified Carbon Credit
            </div>

            <div className="hero-card-value">
              {marketplaceCredits.length > 0
                ? `${marketplaceCredits[0].tonnesCO2e} tCO₂e`
                : "--"}
            </div>

            <div className="hero-card-project">
              {marketplaceCredits.length > 0
                ? marketplaceCredits[0].projectName
                : "Create a demo credit"}

            </div>

          </div>

        </section>


        {/* =================================================
            STATS
        ================================================= */}

        <section className="stats-grid">

          <div className="stat-card">

            <div className="stat-icon">
              🌱
            </div>

            <div className="stat-value">
              {marketplaceCredits.reduce(
                (total, credit) =>
                  total +
                  credit.tonnesCO2e,
                0
              ) || "--"}
            </div>

            <div className="stat-label">
              Available tCO₂e
            </div>

          </div>


          <div className="stat-card">

            <div className="stat-icon">
              💱
            </div>

            <div className="stat-value">

              {marketplaceCredits.length > 0
                ? `${ethers.formatEther(
                    marketplaceCredits[0]
                      .listing.price
                  )} ETH`
                : "--"}

            </div>

            <div className="stat-label">
              Trading Price
            </div>

          </div>


          <div className="stat-card">

            <div className="stat-icon">
              🔗
            </div>

            <div className="stat-value">
              31337
            </div>

            <div className="stat-label">
              Hardhat Network
            </div>

          </div>


          <div className="stat-card">

            <div className="stat-icon">
              💰
            </div>

            <div className="stat-value">
              {Number(
                balance
              ).toFixed(2)} ETH
            </div>

            <div className="stat-label">
              Demo Wallet Balance
            </div>

          </div>

        </section>


        {/* =================================================
            MESSAGE
        ================================================= */}

        {message && (
          <div className="app-message">
            {message}
          </div>
        )}


        {/* =================================================
            MARKETPLACE
        ================================================= */}

        <section className="section">

          <div className="section-header">

            <h2 className="section-title">
              Marketplace
            </h2>

            <p className="section-subtitle">
              Verified carbon credits
              available on the blockchain
            </p>

          </div>


          {marketplaceCredits.length ===
          0 ? (

            <div className="empty-state">

              <div className="empty-icon">
                🌱
              </div>

              <h3>
                No active carbon credits
              </h3>

              <p>
                Create a demo credit to
                add a new listing.
              </p>

              <button
                className="primary-button"
                onClick={
                  createDemoCredit
                }
                disabled={loading}
              >
                + Create Demo Credit
              </button>

            </div>

          ) : (

            <div className="credit-grid">

              {marketplaceCredits.map(
                (credit) => (

                  <div
                    className="marketplace-card"
                    key={credit.id}
                  >

                    <div className="credit-header">

                      <div className="credit-icon">
                        🌬️
                      </div>

                      <div className="credit-title">

                        <h3>
                          {
                            credit.projectName
                          }
                        </h3>

                        <p>
                          {
                            credit.projectType
                          }
                          {" • "}
                          {
                            credit.country
                          }
                          {" • Vintage "}
                          {
                            credit.vintageYear
                          }
                        </p>

                      </div>

                    </div>


                    <div className="credit-details">

                      <div className="detail-item">

                        <span className="detail-label">
                          Carbon Credits
                        </span>

                        <span className="detail-value">
                          {
                            credit.tonnesCO2e
                          }{" "}
                          tCO₂e
                        </span>

                      </div>


                      <div className="detail-item">

                        <span className="detail-label">
                          Price
                        </span>

                        <span className="detail-value">
                          {ethers.formatEther(
                            credit.listing
                              .price
                          )}{" "}
                          ETH
                        </span>

                      </div>


                      <div className="detail-item">

                        <span className="detail-label">
                          Status
                        </span>

                        <span
                          className={`status ${getStatusClass(
                            credit
                          )}`}
                        >
                          ●{" "}
                          {getStatus(
                            credit
                          )}
                        </span>

                      </div>


                      <div className="detail-item">

                        <span className="detail-label">
                          Credit ID
                        </span>

                        <span className="detail-value">
                          #
                          {
                            credit.id
                          }
                        </span>

                      </div>

                    </div>


                    <div className="credit-actions">

                      <div className="price">

                        <span className="price-label">
                          Trading Price
                        </span>

                        <span className="price-value">
                          {ethers.formatEther(
                            credit.listing
                              .price
                          )}{" "}
                          ETH
                        </span>

                      </div>


                      <div className="action-buttons">

                        <button
                          className="buy-button"
                          onClick={() =>
                            buyCredit(
                              credit
                            )
                          }
                          disabled={loading}
                        >
                          {loading
                            ? "Processing..."
                            : "Buy Credit"}
                        </button>

                      </div>

                    </div>

                  </div>

                )
              )}

            </div>

          )}

        </section>


        {/* =================================================
            MY CREDITS
        ================================================= */}

        <section className="section">

          <div className="section-header">

            <h2 className="section-title">
              My Credits
            </h2>

            <p className="section-subtitle">
              Carbon credits owned by
              the demo buyer account
            </p>

          </div>


          {ownedCredits.length ===
          0 ? (

            <div className="empty-state small">

              <p>
                No credits owned yet.
                Purchase a marketplace
                credit to see it here.
              </p>

            </div>

          ) : (

            <div className="credit-grid">

              {ownedCredits.map(
                (credit) => {

                  const currentStatus =
                    getStatus(
                      credit
                    );

                  return (
                    <div
                      className="marketplace-card"
                      key={`owned-${credit.id}`}
                    >

                      <div className="credit-header">

                        <div className="credit-icon">
                          🌱
                        </div>

                        <div className="credit-title">

                          <h3>
                            {
                              credit.projectName
                            }
                          </h3>

                          <p>
                            Credit #
                            {
                              credit.id
                            }
                            {" • "}
                            {
                              credit.country
                            }
                          </p>

                        </div>

                      </div>


                      <div className="credit-details">

                        <div className="detail-item">

                          <span className="detail-label">
                            Carbon Credits
                          </span>

                          <span className="detail-value">
                            {
                              credit.tonnesCO2e
                            }{" "}
                            tCO₂e
                          </span>

                        </div>


                        <div className="detail-item">

                          <span className="detail-label">
                            Vintage
                          </span>

                          <span className="detail-value">
                            {
                              credit.vintageYear
                            }
                          </span>

                        </div>


                        <div className="detail-item">

                          <span className="detail-label">
                            Status
                          </span>

                          <span
                            className={`status ${getStatusClass(
                              credit
                            )}`}
                          >
                            ●{" "}
                            {
                              currentStatus
                            }
                          </span>

                        </div>

                      </div>


                      <div className="credit-actions">

                        {currentStatus !==
                          "Retired" && (

                          <div className="action-buttons">

                            <button
                              className="secondary-button"
                              onClick={() =>
                                transferCredit(
                                  credit
                                )
                              }
                              disabled={
                                loading
                              }
                            >
                              Transfer Ownership
                            </button>


                            {!credit.listing
                              ?.active && (

                              <button
                                className="retire-button"
                                onClick={() =>
                                  retireCredit(
                                    credit
                                  )
                                }
                                disabled={
                                  loading
                                }
                              >
                                ♻ Retire Credit
                              </button>

                            )}

                          </div>

                        )}


                        {currentStatus ===
                          "Retired" && (

                          <div className="retired-message">
                            ♻ Permanently Retired
                          </div>

                        )}

                      </div>

                    </div>
                  );
                }
              )}

            </div>

          )}

        </section>


        {/* =================================================
            RETIRED CREDITS
        ================================================= */}

        {retiredCredits.length > 0 && (

          <section className="section">

            <div className="section-header">

              <h2 className="section-title">
                Retired Credits
              </h2>

              <p className="section-subtitle">
                Permanently retired
                carbon credits
              </p>

            </div>


            <div className="credit-grid">

              {retiredCredits.map(
                (credit) => (

                  <div
                    className="marketplace-card retired-card"
                    key={`retired-${credit.id}`}
                  >

                    <div className="credit-header">

                      <div className="credit-icon">
                        ♻️
                      </div>

                      <div className="credit-title">

                        <h3>
                          {
                            credit.projectName
                          }
                        </h3>

                        <p>
                          Credit #
                          {
                            credit.id
                          }
                          {" • "}
                          {
                            credit.country
                          }
                        </p>

                      </div>

                    </div>


                    <div className="credit-details">

                      <div className="detail-item">

                        <span className="detail-label">
                          Carbon Credits
                        </span>

                        <span className="detail-value">
                          {
                            credit.tonnesCO2e
                          }{" "}
                          tCO₂e
                        </span>

                      </div>


                      <div className="detail-item">

                        <span className="detail-label">
                          Vintage
                        </span>

                        <span className="detail-value">
                          {
                            credit.vintageYear
                          }
                        </span>

                      </div>


                      <div className="detail-item">

                        <span className="detail-label">
                          Status
                        </span>

                        <span className="status retired">
                          ● Retired
                        </span>

                      </div>

                    </div>


                    <div className="retired-message">
                      ♻ Permanently Retired
                    </div>

                  </div>

                )
              )}

            </div>

          </section>

        )}


        {/* =================================================
            BLOCKCHAIN CONNECTION
        ================================================= */}

        <section className="section">

          <div className="section-header">

            <h2 className="section-title">
              Blockchain Connection
            </h2>

            <p className="section-subtitle">
              Live connection to your local
              Ethereum development network
            </p>

          </div>


          <div className="blockchain-card">

            <div className="connection-header">

              <div className="connection-title">

                <span className="connection-icon">
                  ⛓️
                </span>

                <h3>
                  Network Details
                </h3>

              </div>


              <div className="connection-status">

                <span className="connection-dot"></span>

                {status}

              </div>

            </div>


            <div className="connection-grid">

              <div className="connection-item">

                <span className="connection-item-label">
                  Wallet
                </span>

                <span className="connection-item-value">
                  {wallet || "--"}
                </span>

              </div>


              <div className="connection-item">

                <span className="connection-item-label">
                  RPC Endpoint
                </span>

                <span className="connection-item-value">
                  {RPC_URL}
                </span>

              </div>


              <div className="connection-item">

                <span className="connection-item-label">
                  Smart Contract
                </span>

                <span className="connection-item-value">
                  {CONTRACT_ADDRESS}
                </span>

              </div>


              <div className="connection-item">

                <span className="connection-item-label">
                  Network ID
                </span>

                <span className="connection-item-value">
                  31337
                </span>

              </div>


              <div className="connection-item">

                <span className="connection-item-label">
                  Demo Issuer
                </span>

                <span className="connection-item-value">
                  {accounts[1] || "--"}
                </span>

              </div>


              <div className="connection-item">

                <span className="connection-item-label">
                  Demo Buyer
                </span>

                <span className="connection-item-value">
                  {accounts[3] || "--"}
                </span>

              </div>

            </div>

          </div>

        </section>


        {/* =================================================
            FEATURES
        ================================================= */}

        <section className="features-grid">

          <div className="feature-card">

            <div className="feature-icon">
              🔐
            </div>

            <h3>
              Secure Ownership
            </h3>

            <p>
              Carbon credit ownership
              is maintained through
              Ethereum smart contracts.
            </p>

          </div>


          <div className="feature-card">

            <div className="feature-icon">
              📊
            </div>

            <h3>
              Transparent Trading
            </h3>

            <p>
              Every transaction is
              recorded transparently
              on the blockchain.
            </p>

          </div>


          <div className="feature-card">

            <div className="feature-icon">
              ♻️
            </div>

            <h3>
              Carbon Retirement
            </h3>

            <p>
              Credits can be permanently
              retired for sustainability
              claims.
            </p>

          </div>

        </section>

      </main>


      <footer className="footer">
        © 2026 CarbonChain • Blockchain-Powered Carbon Credit Trading Platform
      </footer>

    </div>
  );
}

export default App;