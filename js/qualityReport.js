export function renderQualityReport({
    raw,
    normalized,
    financials,
    duplicates,
    conflicts,
    revisions,
    unresolved,
    missingYears,
    anomalies,
    loanAnomalies
}) {
    const container = document.getElementById("quality-report");
    container.replaceChildren();

    const issues = [];

    // Check mixed financial units
    const units = new Set(
        financials.map(filing => filing.unit)
    );

    if (units.size > 1) {
        issues.push({
            title: "Mixed financial units",
            description: `Accounts use multiple units: ${
                [...units].join(", ")
            }.`,
            action: "Converted financial values into ₹ lakhs for consistent comparison.",
            status: "Handled"
        });
    }

    // Check normalized dates
    const changedDates = raw
        .map((filing, index) => ({
            id: filing.id,
            original: filing.filed,
            normalized: normalized[index].filed
        }))
        .filter(item =>
            item.normalized &&
            item.original !== item.normalized
        );

    for (const item of changedDates) {
        issues.push({
            title: "Inconsistent date format",
            description: `${item.id}: ${item.original} → ${item.normalized}`,
            action: "Converted dates to YYYY-MM-DD format.",
            status: "Handled"
        });
    }

    // Duplicate filings
    for (const filing of duplicates) {
        issues.push({
            title: "Duplicate filing",
            description: `Filing ${filing.id} appeared more than once.`,
            action: "Excluded the matching duplicate from analysis. Both original records remain in the raw JSON.",
            status: "Handled"
        });
    }

    // Revised financial accounts
    for (const revision of revisions) {
        issues.push({
            title: "Revised financial accounts",
            description:
                `FY ${revision.year}: ${revision.selected.id} ` +
                `replaced ${revision.superseded.map(f => f.id).join(", ")}.`,
            action: "Used the newer, explicitly revised accounts. Original accounts remain preserved.",
            status: "Handled"
        });
    }

    // Missing financial years
    for (const filing of missingYears) {
        issues.push({
            title: "Missing financial year",
            description: `No accounts found for FY ${filing.financial_year}.`,
            action: "Displayed a data gap instead of inventing zero revenue or profit.",
            status: "Needs review"
        });
    }

    // Unsorted filing records
    const datedFilings = normalized.filter(filing => filing.filed);

    const unsorted = datedFilings.some((filing, index) =>
        index > 0 &&
        filing.filed < datedFilings[index - 1].filed
    );

    if (unsorted) {
        issues.push({
            title: "Unsorted filings",
            description: "The original filing records are not in chronological order.",
            action: "Organized the timeline by financial year and sorted corporate events by filing date.",
            status: "Handled"
        });
    }

    // Financial and loan anomalies
    for (const anomaly of [...anomalies, ...loanAnomalies]) {
        issues.push({
            title: anomaly.type,
            description: `${anomaly.id || ""}: ${anomaly.message}`,
            action: anomaly.action,
            status: "Needs review"
        });
    }

    // Conflicting duplicate IDs
    for (const filing of conflicts) {
        issues.push({
            title: "Conflicting filing ID",
            description: `Different records share filing ID ${filing.id}.`,
            action: "Preserved conflicting records for manual verification.",
            status: "Needs review"
        });
    }

    // Unresolved account groups
    for (const group of unresolved) {
        issues.push({
            title: "Unresolved financial accounts",
            description: `Multiple unresolved accounts for FY ${group.year}.`,
            action: "Excluded disputed annual figures from financial analysis.",
            status: "Needs review"
        });
    }

    // Invalid dates
    for (const filing of normalized.filter(f => !f.filed)) {
        issues.push({
            title: "Invalid or missing filing date",
            description: `Filing ${filing.id || "unknown"} has no valid date.`,
            action: "Did not guess a replacement date.",
            status: "Needs review"
        });
    }

    // Invalid financial values
    for (const filing of financials) {
        if (
            !Number.isFinite(filing.revenueLakhs) ||
            !Number.isFinite(filing.profitLakhs)
        ) {
            issues.push({
                title: "Invalid financial value",
                description: `Filing ${filing.id} contains an invalid amount or unsupported unit.`,
                action: "Represented the invalid amount as unavailable.",
                status: "Needs review"
            });
        }
    }

    // Display counts
    const handledCount = issues.filter(
        issue => issue.status === "Handled"
    ).length;

    const reviewCount = issues.length - handledCount;

    const summary = document.createElement("p");
    summary.className = "quality-summary";

    summary.textContent =
        `${issues.length} issues identified · ` +
        `${handledCount} handled · ${reviewCount} require review`;

    container.appendChild(summary);

    // Display each issue
    for (const issue of issues) {
        const card = document.createElement("article");
        card.className = "quality-card";

        const header = document.createElement("div");
        header.className = "quality-header";

        const title = document.createElement("h3");
        title.textContent = issue.title;

        const badge = document.createElement("span");

        badge.className = issue.status === "Handled"
            ? "status-badge badge-success"
            : "status-badge badge-warning";

        badge.textContent = issue.status;

        header.append(title, badge);

        const description = document.createElement("p");
        description.textContent = issue.description;

        const action = document.createElement("p");
        action.className = "quality-action";

        const label = document.createElement("strong");
        label.textContent = "How we handled it: ";

        action.append(label, issue.action);

        card.append(header, description, action);
        container.appendChild(card);
    }

    if (issues.length === 0) {
        const message = document.createElement("p");

        message.textContent =
            "No issues detected by the implemented validation rules.";

        container.appendChild(message);
    }
}