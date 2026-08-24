// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title CarbonCreditTrading
 * @notice Educational blockchain prototype for simulated carbon credits.
 * @dev These credits are NOT legally verified carbon credits.
 */
contract CarbonCreditTrading {

    address public admin;

    enum CreditStatus {
        ISSUED,
        ACTIVE,
        LISTED,
        TRANSFERRED,
        RETIRED
    }

    struct CarbonCredit {
        uint256 creditId;
        string projectName;
        string projectType;
        string country;
        uint256 vintageYear;
        uint256 tonnesCO2e;
        address issuer;
        address owner;
        string metadataHash;
        CreditStatus status;
        uint256 createdAt;
        uint256 retiredAt;
        string retirementReason;
    }

    struct Listing {
        uint256 creditId;
        address seller;
        uint256 price;
        bool active;
    }

    mapping(address => bool) public authorizedIssuers;
    mapping(uint256 => CarbonCredit) private credits;
    mapping(uint256 => Listing) public listings;
    mapping(address => uint256[]) private ownerCredits;

    uint256 public nextCreditId = 1;

    event IssuerRegistered(address indexed issuer);

    event CreditIssued(
        uint256 indexed creditId,
        address indexed issuer,
        address indexed owner,
        uint256 tonnesCO2e
    );

    event CreditListed(
        uint256 indexed creditId,
        address indexed seller,
        uint256 price
    );

    event CreditPurchased(
        uint256 indexed creditId,
        address indexed seller,
        address indexed buyer,
        uint256 price
    );

    event CreditTransferred(
        uint256 indexed creditId,
        address indexed from,
        address indexed to
    );

    event CreditRetired(
        uint256 indexed creditId,
        address indexed owner,
        uint256 timestamp,
        string reason
    );

    event ListingCancelled(uint256 indexed creditId);

    modifier onlyAdmin() {
        require(msg.sender == admin, "Only admin");
        _;
    }

    modifier onlyIssuer() {
        require(
            authorizedIssuers[msg.sender],
            "Not authorized issuer"
        );
        _;
    }

    modifier creditExists(uint256 creditId) {
        require(
            credits[creditId].creditId != 0,
            "Credit does not exist"
        );
        _;
    }

    constructor() {
        admin = msg.sender;
    }

    function registerIssuer(address issuer) external onlyAdmin {
        require(issuer != address(0), "Invalid issuer");

        authorizedIssuers[issuer] = true;

        emit IssuerRegistered(issuer);
    }

    function issueCarbonCredit(
        string memory projectName,
        string memory projectType,
        string memory country,
        uint256 vintageYear,
        uint256 tonnesCO2e,
        address owner,
        string memory metadataHash
    ) external onlyIssuer returns (uint256) {

        require(tonnesCO2e > 0, "Tonnes must be greater than zero");
        require(owner != address(0), "Invalid owner");

        uint256 creditId = nextCreditId++;

        credits[creditId] = CarbonCredit({
            creditId: creditId,
            projectName: projectName,
            projectType: projectType,
            country: country,
            vintageYear: vintageYear,
            tonnesCO2e: tonnesCO2e,
            issuer: msg.sender,
            owner: owner,
            metadataHash: metadataHash,
            status: CreditStatus.ACTIVE,
            createdAt: block.timestamp,
            retiredAt: 0,
            retirementReason: ""
        });

        ownerCredits[owner].push(creditId);

        emit CreditIssued(
            creditId,
            msg.sender,
            owner,
            tonnesCO2e
        );

        return creditId;
    }

    function getCreditDetails(
        uint256 creditId
    )
        external
        view
        creditExists(creditId)
        returns (CarbonCredit memory)
    {
        return credits[creditId];
    }

    function listCreditForSale(
        uint256 creditId,
        uint256 price
    )
        external
        creditExists(creditId)
    {
        CarbonCredit storage credit = credits[creditId];

        require(
            credit.owner == msg.sender,
            "Only owner can list"
        );

        require(
            credit.status != CreditStatus.RETIRED,
            "Retired credit"
        );

        require(price > 0, "Price must be greater than zero");

        listings[creditId] = Listing({
            creditId: creditId,
            seller: msg.sender,
            price: price,
            active: true
        });

        credit.status = CreditStatus.LISTED;

        emit CreditListed(
            creditId,
            msg.sender,
            price
        );
    }

    function cancelListing(
        uint256 creditId
    )
        external
        creditExists(creditId)
    {
        Listing storage listing = listings[creditId];

        require(
            listing.seller == msg.sender,
            "Only seller"
        );

        require(
            listing.active,
            "Listing inactive"
        );

        listing.active = false;

        credits[creditId].status =
            CreditStatus.ACTIVE;

        emit ListingCancelled(creditId);
    }

    function buyCredit(
        uint256 creditId
    )
        external
        payable
        creditExists(creditId)
    {
        Listing storage listing = listings[creditId];

        require(listing.active, "Listing inactive");

        CarbonCredit storage credit =
            credits[creditId];

        require(
            credit.status != CreditStatus.RETIRED,
            "Retired credit"
        );

        require(
            msg.value == listing.price,
            "Incorrect payment"
        );

        address seller = listing.seller;

        listing.active = false;

        credit.owner = msg.sender;
        credit.status = CreditStatus.TRANSFERRED;

        payable(seller).transfer(msg.value);

        ownerCredits[msg.sender].push(creditId);

        emit CreditPurchased(
            creditId,
            seller,
            msg.sender,
            msg.value
        );
    }

    function transferCredit(
        uint256 creditId,
        address newOwner
    )
        external
        creditExists(creditId)
    {
        CarbonCredit storage credit = credits[creditId];

        require(
            credit.owner == msg.sender,
            "Only owner"
        );

        require(
            newOwner != address(0),
            "Invalid new owner"
        );

        require(
            credit.status != CreditStatus.RETIRED,
            "Retired credit cannot transfer"
        );

        require(
            !listings[creditId].active,
            "Cancel listing first"
        );

        address oldOwner = credit.owner;

        credit.owner = newOwner;
        credit.status = CreditStatus.TRANSFERRED;

        ownerCredits[newOwner].push(creditId);

        emit CreditTransferred(
            creditId,
            oldOwner,
            newOwner
        );
    }

    function retireCredit(
        uint256 creditId,
        string memory reason
    )
        external
        creditExists(creditId)
    {
        CarbonCredit storage credit = credits[creditId];

        require(
            credit.owner == msg.sender,
            "Only owner"
        );

        require(
            credit.status != CreditStatus.RETIRED,
            "Already retired"
        );

        require(
            !listings[creditId].active,
            "Cancel listing first"
        );

        credit.status = CreditStatus.RETIRED;
        credit.retiredAt = block.timestamp;
        credit.retirementReason = reason;

        emit CreditRetired(
            creditId,
            msg.sender,
            block.timestamp,
            reason
        );
    }

    function getOwnerCredits(
        address owner
    )
        external
        view
        returns (uint256[] memory)
    {
        return ownerCredits[owner];
    }
}