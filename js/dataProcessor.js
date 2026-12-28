// Convert financial amounts into lakhs
export function convertToLakhs(amount, unit) {
    if (!Number.isFinite(amount)) {
        return null;
    }

    switch (unit) {
        case "rupees":
            return amount / 100000;

        case "lakhs":
            return amount;

        case "crores":
            return amount * 100;

        default:
            return null;
    }
}


// Normalize revenue and profit
export function normalizeFinancials(filings) {
    return filings
        .filter(filing => filing.form === "Accounts")
        .map(filing => ({
            ...filing,
            revenueLakhs: convertToLakhs(filing.revenue, filing.unit),
            profitLakhs: convertToLakhs(filing.profit, filing.unit)
        }));
}


// Convert dates into YYYY-MM-DD format
export function normalizeDate(date) {
    if (typeof date !== "string") {
        return null;
    }

    if (/^\d{2}\/\d{2}\/\d{4}$/.test(date)) {
        const [day, month, year] = date.split("/");
        date = `${year}-${month}-${day}`;
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return null;
    }

    const parsed = new Date(date);

    if (isNaN(parsed.getTime())) {
        return null;
    }

    return parsed.toISOString().slice(0, 10) === date
        ? date
        : null;
}


// Normalize filing dates without modifying raw data
export function normalizeFilings(filings) {
    return filings.map(filing => ({
        ...filing,
        filed: normalizeDate(filing.filed)
    }));
}


// Remove duplicate filings
export function removeDuplicates(filings) {
    const seen = new Map();
    const unique = [];
    const duplicates = [];
    const conflicts = [];

    for (const filing of filings) {
        if (!filing.id) {
            unique.push(filing);
            continue;
        }

        if (seen.has(filing.id)) {
            const original = seen.get(filing.id);

            const sameRecord =
                original.form === filing.form &&
                original.filed === filing.filed &&
                original.financial_year === filing.financial_year &&
                original.revenue === filing.revenue &&
                original.profit === filing.profit &&
                original.unit === filing.unit;

            if (filing.form === "Accounts" && sameRecord) {
                duplicates.push(filing);
            } else {
                conflicts.push(filing);
                unique.push(filing);
            }

        } else {
            seen.set(filing.id, filing);
            unique.push(filing);
        }
    }

    return { unique, duplicates, conflicts };
}


// Handle revised financial accounts
export function resolveRevisedAccounts(financials) {
    const groups = new Map();
    const annualAccounts = [];
    const revisions = [];
    const unresolved = [];

    // Group accounts by financial year
    for (const filing of financials) {
        const year = filing.financial_year;

        if (!groups.has(year)) {
            groups.set(year, []);
        }

        groups.get(year).push(filing);
    }

    for (const [year, records] of groups) {
        if (records.length === 1) {
            annualAccounts.push(records[0]);
            continue;
        }

        // Identify explicitly revised accounts
        const revised = records.filter(filing =>
            filing.note?.trim().toLowerCase() === "revised"
        );

        revised.sort((a, b) =>
            (b.filed || "").localeCompare(a.filed || "")
        );

        const latest = revised[0];

        // Verify that the revision is newer
        if (
            latest &&
            latest.filed &&
            records.every(filing =>
                filing === latest ||
                (filing.filed && filing.filed < latest.filed)
            )
        ) {
            annualAccounts.push(latest);

            revisions.push({
                year,
                selected: latest,
                superseded: records.filter(f => f !== latest)
            });

        } else {
            unresolved.push({ year, records });
        }
    }

    // Sort by financial year
    annualAccounts.sort((a, b) =>
        a.financial_year.localeCompare(b.financial_year)
    );

    return { annualAccounts, revisions, unresolved };
}


// Detect and include missing financial years
export function fillMissingYears(annualAccounts, unresolved = []) {
    const accounts = new Map(
        annualAccounts.map(filing => [
            filing.financial_year,
            filing
        ])
    );

    const unresolvedYears = new Set(
        unresolved.map(group => group.year)
    );

    const years = [...accounts.keys(), ...unresolvedYears]
        .filter(year =>
            typeof year === "string" &&
            /^\d{4}-\d{2}$/.test(year)
        )
        .map(year => Number(year.split("-")[0]));

    if (years.length === 0) {
        return [];
    }

    const firstYear = Math.min(...years);
    const lastYear = Math.max(...years);

    if (lastYear - firstYear > 100) {
        throw new Error("Unexpected financial year range");
    }

    const completeAccounts = [];

    for (let year = firstYear; year <= lastYear; year++) {
        const nextYear = String(year + 1).slice(-2);
        const financialYear = `${year}-${nextYear}`;

        if (accounts.has(financialYear)) {
            completeAccounts.push({
                ...accounts.get(financialYear),
                missing: false
            });

        } else {
            completeAccounts.push({
                financial_year: financialYear,
                revenueLakhs: null,
                profitLakhs: null,
                missing: !unresolvedYears.has(financialYear),
                unresolved: unresolvedYears.has(financialYear)
            });
        }
    }

    return completeAccounts;
}


// Detect suspicious financial values
export function detectFinancialAnomalies(accounts) {
    const anomalies = [];

    for (let i = 1; i < accounts.length - 1; i++) {
        const previous = accounts[i - 1];
        const current = accounts[i];
        const next = accounts[i + 1];

        const values = [
            previous.revenueLakhs,
            current.revenueLakhs,
            next.revenueLakhs
        ];

        // Skip missing or invalid financial values
        if (!values.every(Number.isFinite)) {
            continue;
        }

        // Detect an isolated revenue drop of at least 90%
        if (
            previous.revenueLakhs > 0 &&
            next.revenueLakhs > 0 &&
            current.revenueLakhs >= 0 &&
            current.revenueLakhs <= previous.revenueLakhs * 0.1 &&
            current.revenueLakhs <= next.revenueLakhs * 0.1
        ) {
            const decline = (
                (1 - current.revenueLakhs / previous.revenueLakhs)
                * 100
            ).toFixed(2);

            anomalies.push({
                id: current.id,
                year: current.financial_year,
                type: "Suspicious financial value",
                message: `Revenue declined by ${decline}% and recovered sharply the following year.`,
                action: "Reported values retained. Verify the original filing and financial unit."
            });
        }
    }

    return anomalies;
}

// Detect inconsistent loan filing chronology
export function detectLoanAnomalies(filings) {
    const anomalies = [];

    const registrations = filings.filter(
        filing => filing.form === "Loan registered"
    );

    const repayments = filings.filter(
        filing => filing.form === "Loan repaid"
    );

    for (const repayment of repayments) {
        const matches = registrations.filter(
            registration =>
                registration.lender &&
                registration.lender === repayment.lender &&
                Number.isFinite(registration.amount_inr) &&
                registration.amount_inr === repayment.amount_inr
        );

        // Flag uncertain matches rather than guessing
        if (matches.length !== 1) {
            anomalies.push({
                id: repayment.id,
                type: "Uncertain loan match",
                message: "Unable to identify a unique loan registration.",
                action: "Verify the original loan documents."
            });

            continue;
        }

        const registration = matches[0];

        if (
            repayment.filed &&
            registration.filed &&
            repayment.filed < registration.filed
        ) {
            anomalies.push({
                id: repayment.id,
                relatedId: registration.id,
                type: "Inconsistent loan chronology",
                message: `Repayment filing dated ${repayment.filed} precedes registration filing dated ${registration.filed}.`,
                action: "Both records retained. Loan status requires verification."
            });
        }
    }

    return anomalies;
}

