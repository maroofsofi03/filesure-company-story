import { formatMoney } from "./dashboard.js";


// Determine the financial year from a filing date
function getFinancialYear(date) {
    if (!date) {
        return null;
    }

    const [year, month] = date.split("-").map(Number);

    const startYear = month >= 4 ? year : year - 1;

    return `${startYear}-${String(startYear + 1).slice(-2)}`;
}


// Convert filing records into readable business events
function describeEvent(filing) {
    switch (filing.form) {
        case "Incorporation":
            return `Company incorporated with ${
                formatMoney(filing.capital_inr / 100000)
            } capital. Founding directors: ${
                filing.directors?.join(", ") || "Not available"
            }.`;

        case "Annual return":
            return `Annual return reported ${
                filing.shareholders ?? "an unknown number of"
            } shareholders.`;

        case "Share allotment":
            return `Allotted ${
                filing.shares?.toLocaleString("en-IN") ?? "an unspecified number of"
            } shares and raised ${
                formatMoney(filing.raised_inr / 100000)
            }.`;

        case "Loan registered":
            return `Loan registration recorded for ${
                formatMoney(filing.amount_inr / 100000)
            } with ${filing.lender || "an unspecified lender"}.`;

        case "Loan repaid":
            return `Loan repayment filing recorded for ${
                formatMoney(filing.amount_inr / 100000)
            } with ${filing.lender || "an unspecified lender"}.`;

        case "Director joined":
            return `${filing.name || "A director"} joined the board.`;

        case "Director left":
            return `${filing.name || "A director"} left the board.`;

        default:
            return `${filing.form || "Unknown filing type"} recorded.`;
    }
}


// Render the year-by-year timeline
export function renderTimeline(
    filings,
    accounts,
    anomalies,
    loanAnomalies,
    revisions
) {
    const container = document.getElementById("timeline-container");

    container.replaceChildren();

    const groups = new Map();

    // Create groups for financial accounts
    for (const account of accounts) {
        groups.set(account.financial_year, {
            account,
            events: []
        });
    }

    // Add non-account filings to the relevant year
    for (const filing of filings) {
        if (filing.form === "Accounts") {
            continue;
        }

        const year =
            filing.financial_year ||
            getFinancialYear(filing.filed) ||
            "Unassigned year";

        if (!groups.has(year)) {
            groups.set(year, {
                account: null,
                events: []
            });
        }

        groups.get(year).events.push(filing);
    }

    const flaggedYears = new Set(
        anomalies.map(issue => issue.year)
    );

    const flaggedLoans = new Set(
        loanAnomalies.flatMap(issue => [
            issue.id,
            issue.relatedId
        ])
    );

    const years = [...groups.keys()].sort();

    for (const year of years) {
        const { account, events } = groups.get(year);

        const card = document.createElement("article");
        card.className = "timeline-card";

        const heading = document.createElement("h3");
        heading.textContent = year === "Unassigned year"
            ? year
            : `FY ${year}`;

        card.appendChild(heading);

        // Display financial story
        if (account) {
            const financial = document.createElement("p");
            financial.className = "timeline-financial";

            if (account.missing) {
                financial.textContent =
                    "No accounts available for this financial year.";

                financial.classList.add("warning");

            } else if (account.unresolved) {
                financial.textContent =
                    "Financial accounts require further verification.";

                financial.classList.add("warning");

            } else {
                const profitLabel = account.profitLakhs < 0
                    ? "Loss"
                    : "Profit";

                financial.textContent =
                    `Revenue: ${formatMoney(account.revenueLakhs)} | ` +
                    `${profitLabel}: ${formatMoney(
                        Number.isFinite(account.profitLakhs)
                            ? Math.abs(account.profitLakhs)
                            : null
                    )}`;

                if (flaggedYears.has(year)) {
                    financial.textContent +=
                        " — Reported figures require verification.";

                    financial.classList.add("warning");
                }

                const source = document.createElement("p");
                source.className = "event-date";

                source.textContent =
                    `Accounts ${account.id} · Filed ${account.filed || "date unavailable"}`;

                card.append(financial, source);
            }

            if (account.missing || account.unresolved) {
                card.appendChild(financial);
            }

            const revision = revisions.find(item => item.year === year);

            if (revision) {
                const note = document.createElement("p");

                note.className = "event-date";
                note.textContent =
                    `Revised accounts ${revision.selected.id} replaced ${
                        revision.superseded.map(f => f.id).join(", ")
                    } for financial analysis.`;

                card.appendChild(note);
            }
        }

        // Sort corporate events by filing date
        events.sort((a, b) =>
            (a.filed || "9999").localeCompare(b.filed || "9999")
        );

        // Display individual company events
        for (const filing of events) {
            const event = document.createElement("div");
            event.className = "timeline-event";

            const description = document.createElement("p");
            description.textContent = describeEvent(filing);

            const date = document.createElement("span");
            date.className = "event-date";

            date.textContent =
                `${filing.filed || "Date unavailable"} · ${filing.id || "No ID"}`;

            event.append(description, date);

            if (flaggedLoans.has(filing.id)) {
                const warning = document.createElement("p");

                warning.className = "warning";
                warning.textContent =
                    "Loan chronology requires verification.";

                event.appendChild(warning);
            }

            card.appendChild(event);
        }

        container.appendChild(card);
    }

    if (years.length === 0) {
        container.textContent = "No company events available.";
    }
}