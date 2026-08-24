import { network } from "hardhat";

const { ethers } = await network.connect();

async function main() {

    console.log("==========================================");
    console.log(" CARBON CREDIT TRADING DEMONSTRATION");
    console.log("==========================================");

    const [admin, issuer, seller, buyer] =
        await ethers.getSigners();

    console.log("\nAdmin:");
    console.log(admin.address);

    console.log("\nIssuer:");
    console.log(issuer.address);

    console.log("\nSeller:");
    console.log(seller.address);

    console.log("\nBuyer:");
    console.log(buyer.address);

    const CarbonCreditTrading =
        await ethers.getContractFactory(
            "CarbonCreditTrading"
        );

    const contract =
        await CarbonCreditTrading.deploy();

    await contract.waitForDeployment();

    console.log("\nContract:");
    console.log(await contract.getAddress());

    // ------------------------------------------
    // 1. REGISTER ISSUER
    // ------------------------------------------

    console.log("\n[1] Registering issuer...");

    await contract.registerIssuer(
        issuer.address
    );

    console.log("Issuer registered.");

    // ------------------------------------------
    // 2. ISSUE CARBON CREDIT
    // ------------------------------------------

    console.log("\n[2] Issuing carbon credit...");

    await contract.connect(issuer)
        .issueCarbonCredit(
            "Solar Energy Project",
            "Renewable Energy",
            "India",
            2026,
            100,
            seller.address,
            "QmSolarProjectMetadataHash"
        );

    console.log("Carbon credit issued.");

    // ------------------------------------------
    // 3. READ CREDIT
    // ------------------------------------------

    let credit =
        await contract.getCreditDetails(1);

    console.log("\nCredit Details:");

    console.log("Credit ID:", credit.creditId);
    console.log("Project:", credit.projectName);
    console.log("Type:", credit.projectType);
    console.log("Country:", credit.country);
    console.log("Vintage:", credit.vintageYear);
    console.log("Tonnes CO2e:", credit.tonnesCO2e);
    console.log("Owner:", credit.owner);

    // ------------------------------------------
    // 4. LIST CREDIT
    // ------------------------------------------

    console.log("\n[3] Listing credit for sale...");

    const price =
        ethers.parseEther("1");

    await contract.connect(seller)
        .listCreditForSale(
            1,
            price
        );

    console.log(
        "Listed for:",
        ethers.formatEther(price),
        "ETH"
    );

    // ------------------------------------------
    // 5. PURCHASE
    // ------------------------------------------

    console.log("\n[4] Buyer purchasing credit...");

    await contract.connect(buyer)
        .buyCredit(
            1,
            { value: price }
        );

    console.log("Purchase successful.");

    // ------------------------------------------
    // 6. VERIFY OWNERSHIP
    // ------------------------------------------

    credit =
        await contract.getCreditDetails(1);

    console.log("\nNew Owner:");
    console.log(credit.owner);

    // ------------------------------------------
    // 7. RETIRE CREDIT
    // ------------------------------------------

    console.log("\n[5] Retiring carbon credit...");

    await contract.connect(buyer)
        .retireCredit(
            1,
            "Corporate sustainability claim"
        );

    console.log("Credit retired.");

    // ------------------------------------------
    // 8. FINAL STATE
    // ------------------------------------------

    credit =
        await contract.getCreditDetails(1);

    console.log("\nFinal Credit State:");

    console.log("Credit ID:", credit.creditId);
    console.log("Owner:", credit.owner);
    console.log("Status:", credit.status);
    console.log("Retirement Reason:", credit.retirementReason);
    console.log("Retired At:", credit.retiredAt);

    console.log("\n==========================================");
    console.log(" DEMONSTRATION COMPLETE");
    console.log("==========================================");
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});