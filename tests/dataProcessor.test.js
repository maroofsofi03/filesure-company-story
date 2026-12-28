import {
    validateData,
    MAX_FILINGS
} from "../js/validation.js";

import {
    convertToLakhs,
    normalizeDate,
    normalizeFilings,
    normalizeFinancials,
    removeDuplicates,
    resolveRevisedAccounts,
    fillMissingYears,
    detectFinancialAnomalies,
    detectLoanAnomalies
} from "../js/dataProcessor.js";

let passed = 0;
let failed = 0;

const results = document.getElementById("test-results");


// Basic assertion function
function assert(condition, message = "Assertion failed") {
    if (!condition) {
        throw new Error(message);
    }
}


// Verify that invalid input throws an error
function assertThrows(callback) {
    let threw = false;

    try {
        callback();
    } catch {
        threw = true;
    }

    assert(threw, "Expected an error");
}


// Run an individual test
function test(name, callback) {
    const item = document.createElement("li");

    try {
        callback();

        passed++;
        item.className = "pass";
        item.textContent = `PASS: ${name}`;

    } catch (error) {
        failed++;
        item.className = "fail";
        item.textContent = `FAIL: ${name} — ${error.message}`;

        console.error(name, error);
    }

    results.appendChild(item);
}


async function runTests() {
    const response = await fetch("../data/filings.json");

    if (!response.ok) {
        throw new Error("Unable to load test dataset.");
    }

    const data = await response.json();

    // Preserve original data for immutability test
    const original = JSON.stringify(data);

    const normalized = normalizeFilings(data.filings);

    const { unique, duplicates, conflicts } =
        removeDuplicates(normalized);

    const financials = normalizeFinancials(unique);

    const { annualAccounts, revisions, unresolved } =
        resolveRevisedAccounts(financials);

    const accounts =
        fillMissingYears(annualAccounts, unresolved);

    const anomalies = detectFinancialAnomalies(accounts);

    const loanAnomalies = detectLoanAnomalies(unique);


    // Validation tests

    test("Valid dataset is accepted", () => {
        assert(validateData(data) === true);
    });

    test("Null data is rejected", () => {
        assertThrows(() => validateData(null));
    });

    test("Empty filings are rejected", () => {
        assertThrows(() => validateData({
            company: "Test Company",
            filings: []
        }));
    });

    test("Invalid filing structure is rejected", () => {
        assertThrows(() => validateData({
            company: "Test Company",
            filings: [null]
        }));
    });

    test("Oversized dataset is rejected", () => {
        assertThrows(() => validateData({
            company: "Test Company",
            filings: new Array(MAX_FILINGS + 1).fill({})
        }));
    });

    test("Invalid financial year is rejected", () => {
        assertThrows(() => validateData({
            company: "Test Company",
            filings: [{
                id: "TEST1",
                form: "Accounts",
                financial_year: "2021-25"
            }]
        }));
    });


    // Date normalization tests

    test("DD/MM/YYYY dates are normalized", () => {
        assert(normalizeDate("29/10/2019") === "2019-10-29");
    });

    test("Impossible dates are rejected", () => {
        assert(normalizeDate("2024-02-30") === null);
    });


    // Financial conversion tests

    test("Rupees, lakhs and crores convert correctly", () => {
        assert(convertToLakhs(100000, "rupees") === 1);
        assert(convertToLakhs(50, "lakhs") === 50);
        assert(convertToLakhs(2, "crores") === 200);
    });

    test("Invalid financial values return null", () => {
        assert(convertToLakhs(100, "unknown") === null);
        assert(convertToLakhs(null, "lakhs") === null);
    });


    // Duplicate tests

    test("19 filings become 18 unique filings", () => {
        assert(data.filings.length === 19);
        assert(unique.length === 18);
        assert(duplicates.length === 1);
        assert(duplicates[0].id === "S1081");
        assert(conflicts.length === 0);
    });

    test("Conflicting duplicate records are preserved", () => {
        const result = removeDuplicates([
            {
                id: "TEST1",
                form: "Accounts",
                revenue: 100
            },
            {
                id: "TEST1",
                form: "Accounts",
                revenue: 200
            }
        ]);

        assert(result.unique.length === 2);
        assert(result.conflicts.length === 1);
    });


    // Revised accounts tests

    test("Explicitly revised accounts are selected", () => {
        assert(annualAccounts.length === 8);
        assert(revisions.length === 1);
        assert(revisions[0].selected.id === "S1171");

        const revised = annualAccounts.find(
            account => account.financial_year === "2021-22"
        );

        assert(revised.revenueLakhs === 412.9);
        assert(revised.profitLakhs === 29.8);
    });

    test("Unmarked competing accounts remain unresolved", () => {
        const result = resolveRevisedAccounts([
            {
                id: "TEST1",
                financial_year: "2021-22",
                filed: "2022-10-01"
            },
            {
                id: "TEST2",
                financial_year: "2021-22",
                filed: "2022-11-01"
            }
        ]);

        assert(result.annualAccounts.length === 0);
        assert(result.unresolved.length === 1);
    });


    // Missing financial year

    test("Missing FY 2020-21 is represented by null values", () => {
        const missing = accounts.find(
            account => account.financial_year === "2020-21"
        );

        assert(accounts.length === 9);
        assert(missing.missing === true);
        assert(missing.revenueLakhs === null);
        assert(missing.profitLakhs === null);
    });


    // Anomaly detection tests

    test("Suspicious FY 2023-24 revenue is detected", () => {
        assert(anomalies.length === 1);
        assert(anomalies[0].id === "S1239");

        const flagged = accounts.find(
            account => account.financial_year === "2023-24"
        );

        assert(flagged.revenueLakhs === 8.91);
    });

    test("Inconsistent loan chronology is detected", () => {
        assert(loanAnomalies.length === 1);
        assert(loanAnomalies[0].id === "S1190");
        assert(loanAnomalies[0].relatedId === "S1102");
    });


    // Financial accuracy

    test("Latest financial figures and losses are correct", () => {
        const latest = accounts.find(
            account => account.financial_year === "2024-25"
        );

        const loss = accounts.find(
            account => account.financial_year === "2019-20"
        );

        assert(latest.revenueLakhs === 1124.6);
        assert(latest.profitLakhs === 102.3);
        assert(loss.profitLakhs === -22.6);
    });


    // Original dataset preservation

    test("Original JSON data remains unchanged", () => {
        assert(JSON.stringify(data) === original);
    });


    // Final test result

    const result = document.getElementById("result");

    result.textContent =
        `${passed} tests passed | ${failed} tests failed`;

    result.className = failed === 0 ? "pass" : "fail";
}


runTests().catch(error => {
    document.getElementById("result").textContent =
        `Test runner failed: ${error.message}`;

    console.error(error);
});