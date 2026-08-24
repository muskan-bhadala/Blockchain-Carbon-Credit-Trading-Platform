import hre from "hardhat";

async function main() {
  const { ethers } = await hre.network.connect();

  const [admin, issuer, seller] = await ethers.getSigners();

  const contractAddress =
    "0xDc64a140Aa3E981100a9becA4E685f962f0cF6C9";

  const contract = await ethers.getContractAt(
    "CarbonCreditTrading",
    contractAddress
  );

  console.log("\n==========================================");
  console.log(" FRONTEND CARBON CREDIT SETUP");
  console.log("==========================================\n");

  console.log("Admin:", admin.address);
  console.log("Issuer:", issuer.address);
  console.log("Seller:", seller.address);
  console.log("Contract:", contractAddress);

  console.log("\n[1] Registering issuer...");

  try {
    const tx = await contract
      .connect(admin)
      .registerIssuer(issuer.address);

    await tx.wait();

    console.log("Issuer registered.");
  } catch (error) {
    console.log("Issuer already registered.");
  }

  console.log("\n[2] Creating carbon credit...");

  const tx = await contract
    .connect(issuer)
    .issueCarbonCredit(
      "Wind Energy Project",
      "Renewable Energy",
      "India",
      2026,
      250,
      seller.address,
      "QmWindEnergy2026CarbonCredit"
    );

  const receipt = await tx.wait();

  console.log("Credit created.");

  // Find the CreditIssued event to get the actual credit ID
  let creditId;

  for (const log of receipt.logs) {
    try {
      const parsed = contract.interface.parseLog(log);

      if (parsed && parsed.name === "CreditIssued") {
        creditId = parsed.args[0];
        break;
      }
    } catch {
      // Ignore unrelated logs
    }
  }

  if (creditId === undefined) {
    throw new Error("Could not determine the new credit ID.");
  }

  console.log("Credit ID:", creditId.toString());

  console.log("\n[3] Listing credit for sale...");

  const listingTx = await contract
    .connect(seller)
    .listCreditForSale(
      creditId,
      ethers.parseEther("2.0")
    );

  await listingTx.wait();

  console.log("Credit listed successfully.");
  console.log("Price: 2.0 ETH");

  console.log("\n==========================================");
  console.log(" FRONTEND CREDIT READY");
  console.log("==========================================");

  console.log("Credit ID:", creditId.toString());
  console.log("Project: Wind Energy Project");
  console.log("Type: Renewable Energy");
  console.log("Country: India");
  console.log("Vintage: 2026");
  console.log("Tonnes CO2e: 250");
  console.log("Price: 2.0 ETH");
  console.log("Status: AVAILABLE FOR PURCHASE");

  console.log("\n==========================================");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});