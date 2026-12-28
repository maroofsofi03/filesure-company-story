// Format financial values for display
export function formatMoney(amount) {
    if (!Number.isFinite(amount)) {
        return "Unavailable";
    }

    const value = Math.abs(amount);
    const sign = amount < 0 ? "-" : "";

    if (value >= 100) {
        return `${sign}₹${(value / 100).toFixed(2)} Cr`;
    }

    return `${sign}₹${value.toFixed(2)} L`;
}


// Safely update HTML text
function setText(id, value) {
    document.getElementById(id).textContent = value;
}


// Display company overview and KPI cards
export function renderOverview(
    data,
    filings,
    accounts,
    missingYears,
    anomalies,
    loanAnomalies
) {
    const companyName =
        data.company_name ||
        (typeof data.company === "string"
            ? data.company
            : data.company?.name || data.company?.company_name) ||
        data.name ||
        "Company Story";

    setText("company-name", companyName);

    const incorporation = filings.find(
        filing => filing.form === "Incorporation"
    );

    if (incorporation?.filed) {
        const date = new Date(incorporation.filed);

        const formattedDate = date.toLocaleDateString("en-IN", {
            day: "numeric",
            month: "long",
            year: "numeric",
            timeZone: "UTC"
        });

        setText("company-meta", `Incorporated ${formattedDate}`);
    }

    // Find available financial records
    const available = accounts.filter(account =>
        Number.isFinite(account.revenueLakhs) &&
        Number.isFinite(account.profitLakhs)
    );

    setText("filing-count", filings.length);

    setText(
        "filing-detail",
        `${data.filings.length} original records`
    );

    if (available.length === 0) {
        setText(
            "company-summary",
            "No complete financial accounts are available."
        );

        return;
    }

    const first = available[0];
    const latest = available[available.length - 1];

    const margin = latest.revenueLakhs > 0
        ? (latest.profitLakhs / latest.revenueLakhs) * 100
        : null;

    setText("latest-revenue", formatMoney(latest.revenueLakhs));
    setText("latest-profit", formatMoney(latest.profitLakhs));

    setText(
        "profit-margin",
        margin !== null ? `${margin.toFixed(2)}%` : "Unavailable"
    );

    setText("revenue-year", `FY ${latest.financial_year}`);
    setText("profit-year", `FY ${latest.financial_year}`);

    // Generate a summary from processed financial data
    const summary =
        `The company reported revenue of ` +
        `${formatMoney(first.revenueLakhs)} in FY ${first.financial_year}, ` +
        `and ${formatMoney(latest.revenueLakhs)} in FY ${latest.financial_year}. ` +
        `Its latest reported profit was ${formatMoney(latest.profitLakhs)}. ` +
        `The records contain ${missingYears.length} missing financial year(s), ` +
        `${anomalies.length} financial anomaly(s) and ` +
        `${loanAnomalies.length} loan-related issue(s) requiring verification.`;

    setText("company-summary", summary);
}


export function renderFinancialTable(accounts, anomalies, revisions) {
    const tbody = document.getElementById("financial-table");

    tbody.replaceChildren();

    const flaggedYears = new Set(
        anomalies.map(issue => issue.year)
    );

    const revisedYears = new Set(
        revisions.map(revision => revision.year)
    );

    for (const account of accounts) {
        const row = document.createElement("tr");

        const values = [
            account.financial_year,
            account.revenueLakhs,
            account.profitLakhs
        ];

        values.forEach((value, index) => {
            const cell = document.createElement("td");

            cell.textContent = index === 0
                ? value
                : Number.isFinite(value)
                    ? value.toLocaleString("en-IN", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2
                    })
                    : "—";

            row.appendChild(cell);
        });

        const statusCell = document.createElement("td");

        function addBadge(label, type) {
            const badge = document.createElement("span");

            badge.className = `status-badge ${type}`;
            badge.textContent = label;

            statusCell.appendChild(badge);
        }

        if (account.missing) {
            addBadge("Missing accounts", "badge-warning");

        } else if (account.unresolved) {
            addBadge("Unresolved accounts", "badge-warning");

        } else {
            if (flaggedYears.has(account.financial_year)) {
                addBadge("Needs verification", "badge-warning");

            } else if (
                !Number.isFinite(account.revenueLakhs) ||
                !Number.isFinite(account.profitLakhs)
            ) {
                addBadge("Incomplete data", "badge-warning");

            } else if (account.profitLakhs < 0) {
                addBadge("Loss", "badge-danger");

            } else if (account.profitLakhs > 0) {
                addBadge("Profitable", "badge-success");

            } else {
                addBadge("Break-even", "badge-neutral");
            }

            if (revisedYears.has(account.financial_year)) {
                addBadge("Revised", "badge-info");
            }
        }

        row.appendChild(statusCell);
        tbody.appendChild(row);
    }

    if (accounts.length === 0) {
        const row = document.createElement("tr");
        const cell = document.createElement("td");

        cell.colSpan = 4;
        cell.textContent = "No financial accounts available.";

        row.appendChild(cell);
        tbody.appendChild(row);
    }
}



