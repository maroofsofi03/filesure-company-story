export function renderCharts(accounts, anomalies) {
    const flaggedYears = new Set(
        anomalies.map(issue => issue.year)
    );

    renderBarChart(
        "revenue-chart",
        accounts,
        "revenueLakhs",
        flaggedYears
    );

    renderBarChart(
        "profit-chart",
        accounts,
        "profitLakhs",
        flaggedYears
    );
}

function renderBarChart(containerId, accounts, key, flaggedYears) {
    const container = document.getElementById(containerId);
    container.replaceChildren();

    const values = accounts
        .map(account => account[key])
        .filter(Number.isFinite);

    if (values.length === 0) {
        container.textContent = "No financial data available.";
        return;
    }

    const min = Math.min(0, ...values);
    const max = Math.max(0, ...values);
    const range = max - min || 1;
    const zero = ((0 - min) / range) * 100;

    for (const account of accounts) {
        const value = account[key];

        const row = document.createElement("div");
        row.className = "chart-row";

        const label = document.createElement("span");
        label.className = "chart-year";
        label.textContent = account.financial_year;

        const track = document.createElement("div");
        track.className = "chart-track";
        track.setAttribute("aria-hidden", "true");

        const amount = document.createElement("span");
        amount.className = "chart-value";

        if (Number.isFinite(value)) {
            const bar = document.createElement("div");

            bar.className = value < 0
                ? "chart-bar negative"
                : "chart-bar positive";

            if (flaggedYears.has(account.financial_year)) {
                bar.classList.add("flagged");
                label.classList.add("warning");
                label.title = "Financial figures require verification";
                label.textContent += " *";
            }

            bar.style.left =
                `${((Math.min(0, value) - min) / range) * 100}%`;

            bar.style.width =
                `${(Math.abs(value) / range) * 100}%`;

            track.appendChild(bar);

            if (min < 0) {
                const zeroLine = document.createElement("div");
                zeroLine.className = "zero-line";
                zeroLine.style.left = `${zero}%`;
                track.appendChild(zeroLine);
            }

            amount.textContent = value.toLocaleString("en-IN", {
                maximumFractionDigits: 2
            });

        } else {
            track.classList.add("missing-track");

            amount.textContent = account.unresolved
                ? "Disputed"
                : account.missing ? "Missing" : "N/A";
        }

        row.append(label, track, amount);
        container.appendChild(row);
    }

    const note = document.createElement("p");
    note.className = "chart-note";
    note.textContent =
        "Values in ₹ lakhs. * Reported figures flagged for verification.";

    container.appendChild(note);
}