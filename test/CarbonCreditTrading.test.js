import { expect } from "chai";
import { network } from "hardhat";

const { ethers } = await network.connect();

describe("CarbonCreditTrading", function () {

    let contract;
    let admin;
    let issuer;
    let seller;
    let buyer;
    let other;

    beforeEach(async function () {

        [admin, issuer, seller, buyer, other] =
            await ethers.getSigners();

        const CarbonCreditTrading =
            await ethers.getContractFactory(
                "CarbonCreditTrading"
            );

        contract =
            await CarbonCreditTrading.deploy();

        await contract.waitForDeployment();
    });

    it("Admin registers issuer", async function () {

        await contract.registerIssuer(
            issuer.address
        );

        expect(
            await contract.authorizedIssuers(
                issuer.address
            )
        ).to.equal(true);
    });

    it("Unauthorized user cannot register issuer", async function () {

        await expect(
            contract.connect(other)
                .registerIssuer(issuer.address)
        ).to.be.revertedWith(
            "Only admin"
        );
    });

    it("Authorized issuer creates carbon credit", async function () {

        await contract.registerIssuer(
            issuer.address
        );

        await contract.connect(issuer)
            .issueCarbonCredit(
                "Solar Energy Project",
                "Renewable Energy",
                "India",
                2026,
                10,
                seller.address,
                "QmSimulatedMetadataHash"
            );

        const credit =
            await contract.getCreditDetails(1);

        expect(credit.creditId).to.equal(1);

        expect(credit.projectName)
            .to.equal("Solar Energy Project");

        expect(credit.tonnesCO2e)
            .to.equal(10);

        expect(credit.owner)
            .to.equal(seller.address);
    });

    it("Unauthorized user cannot issue credit", async function () {

        await expect(
            contract.connect(other)
                .issueCarbonCredit(
                    "Fake Project",
                    "Solar",
                    "India",
                    2026,
                    10,
                    seller.address,
                    "hash"
                )
        ).to.be.revertedWith(
            "Not authorized issuer"
        );
    });

    it("Zero-tonne credit is rejected", async function () {

        await contract.registerIssuer(
            issuer.address
        );

        await expect(
            contract.connect(issuer)
                .issueCarbonCredit(
                    "Solar",
                    "Renewable",
                    "India",
                    2026,
                    0,
                    seller.address,
                    "hash"
                )
        ).to.be.revertedWith(
            "Tonnes must be greater than zero"
        );
    });

    it("Owner can list credit", async function () {

        await contract.registerIssuer(
            issuer.address
        );

        await contract.connect(issuer)
            .issueCarbonCredit(
                "Solar Energy Project",
                "Renewable",
                "India",
                2026,
                10,
                seller.address,
                "hash"
            );

        await contract.connect(seller)
            .listCreditForSale(
                1,
                ethers.parseEther("1")
            );

        const listing =
            await contract.listings(1);

        expect(listing.active).to.equal(true);
    });

    it("Non-owner cannot list credit", async function () {

        await contract.registerIssuer(
            issuer.address
        );

        await contract.connect(issuer)
            .issueCarbonCredit(
                "Solar",
                "Renewable",
                "India",
                2026,
                10,
                seller.address,
                "hash"
            );

        await expect(
            contract.connect(other)
                .listCreditForSale(
                    1,
                    ethers.parseEther("1")
                )
        ).to.be.revertedWith(
            "Only owner can list"
        );
    });

    it("Buyer purchases credit", async function () {

        await contract.registerIssuer(
            issuer.address
        );

        await contract.connect(issuer)
            .issueCarbonCredit(
                "Solar",
                "Renewable",
                "India",
                2026,
                10,
                seller.address,
                "hash"
            );

        const price =
            ethers.parseEther("1");

        await contract.connect(seller)
            .listCreditForSale(1, price);

        await contract.connect(buyer)
            .buyCredit(
                1,
                { value: price }
            );

        const credit =
            await contract.getCreditDetails(1);

        expect(credit.owner)
            .to.equal(buyer.address);
    });

    it("Ownership transfer works", async function () {

        await contract.registerIssuer(
            issuer.address
        );

        await contract.connect(issuer)
            .issueCarbonCredit(
                "Solar",
                "Renewable",
                "India",
                2026,
                10,
                seller.address,
                "hash"
            );

        await contract.connect(seller)
            .transferCredit(
                1,
                buyer.address
            );

        const credit =
            await contract.getCreditDetails(1);

        expect(credit.owner)
            .to.equal(buyer.address);
    });

    it("Owner can retire credit", async function () {

        await contract.registerIssuer(
            issuer.address
        );

        await contract.connect(issuer)
            .issueCarbonCredit(
                "Solar",
                "Renewable",
                "India",
                2026,
                10,
                seller.address,
                "hash"
            );

        await contract.connect(seller)
            .retireCredit(
                1,
                "Corporate sustainability"
            );

        const credit =
            await contract.getCreditDetails(1);

        expect(credit.status).to.equal(4);

        expect(credit.retiredAt)
            .to.be.greaterThan(0);
    });

    it("Non-owner cannot retire credit", async function () {

        await contract.registerIssuer(
            issuer.address
        );

        await contract.connect(issuer)
            .issueCarbonCredit(
                "Solar",
                "Renewable",
                "India",
                2026,
                10,
                seller.address,
                "hash"
            );

        await expect(
            contract.connect(other)
                .retireCredit(
                    1,
                    "Unauthorized retirement"
                )
        ).to.be.revertedWith(
            "Only owner"
        );
    });

    it("Retired credit cannot be transferred", async function () {

        await contract.registerIssuer(
            issuer.address
        );

        await contract.connect(issuer)
            .issueCarbonCredit(
                "Solar",
                "Renewable",
                "India",
                2026,
                10,
                seller.address,
                "hash"
            );

        await contract.connect(seller)
            .retireCredit(
                1,
                "Retirement"
            );

        await expect(
            contract.connect(seller)
                .transferCredit(
                    1,
                    buyer.address
                )
        ).to.be.revertedWith(
            "Retired credit cannot transfer"
        );
    });

    it("Retired credit cannot be listed", async function () {

        await contract.registerIssuer(
            issuer.address
        );

        await contract.connect(issuer)
            .issueCarbonCredit(
                "Solar",
                "Renewable",
                "India",
                2026,
                10,
                seller.address,
                "hash"
            );

        await contract.connect(seller)
            .retireCredit(
                1,
                "Retired"
            );

        await expect(
            contract.connect(seller)
                .listCreditForSale(
                    1,
                    ethers.parseEther("1")
                )
        ).to.be.revertedWith(
            "Retired credit"
        );
    });

    it("Double purchase is prevented", async function () {

        await contract.registerIssuer(
            issuer.address
        );

        await contract.connect(issuer)
            .issueCarbonCredit(
                "Solar",
                "Renewable",
                "India",
                2026,
                10,
                seller.address,
                "hash"
            );

        const price =
            ethers.parseEther("1");

        await contract.connect(seller)
            .listCreditForSale(1, price);

        await contract.connect(buyer)
            .buyCredit(
                1,
                { value: price }
            );

        await expect(
            contract.connect(other)
                .buyCredit(
                    1,
                    { value: price }
                )
        ).to.be.revertedWith(
            "Listing inactive"
        );
    });

});