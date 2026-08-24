import { network } from "hardhat";

const { ethers } = await network.connect();

async function main() {
    console.log("==========================================");
    console.log(" CARBON CREDIT TRADING PLATFORM");
    console.log(" DEPLOYMENT");
    console.log("==========================================");

    const [deployer] = await ethers.getSigners();

    console.log("\nDeployer:");
    console.log(deployer.address);

    const balance = await ethers.provider.getBalance(
        deployer.address
    );

    console.log(
        "Balance:",
        ethers.formatEther(balance),
        "ETH"
    );

    console.log("\nDeploying CarbonCreditTrading...");

    const CarbonCreditTrading =
        await ethers.getContractFactory(
            "CarbonCreditTrading"
        );

    const contract =
        await CarbonCreditTrading.deploy();

    await contract.waitForDeployment();

    const contractAddress =
        await contract.getAddress();

    console.log("\n==========================================");
    console.log(" DEPLOYMENT SUCCESSFUL");
    console.log("==========================================");

    console.log("\nContract Address:");
    console.log(contractAddress);

    console.log("\nDeployer Address:");
    console.log(deployer.address);

    console.log("\nNetwork:");
    console.log(network.name);

    console.log("\n==========================================");
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});