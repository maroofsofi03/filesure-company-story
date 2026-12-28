import { validateData } from "./validation.js";

import {
    normalizeFinancials,
    normalizeFilings,
    removeDuplicates,
    resolveRevisedAccounts,
    fillMissingYears,
    detectFinancialAnomalies,
    detectLoanAnomalies
} from "./dataProcessor.js";

import {
    renderOverview,
    renderFinancialTable
} from "./dashboard.js";

import { renderCharts } from "./charts.js";
import { renderTimeline } from "./timeline.js";
import { renderQualityReport } from "./qualityReport.js";

async function loadData() {
    const status = document.getElementById("status");

    try {
        const response = await fetch("./data/filings.json");

        if (!response.ok) {
            throw new Error("Unable to load the filings JSON file.");
        }

        let data;

        try {
            data = await response.json();
        } catch {
            throw new Error("The filings file contains invalid JSON.");
        }

        validateData(data);

        const normalized = normalizeFilings(data.filings);

        const { unique, duplicates, conflicts } =
            removeDuplicates(normalized);

        const financials = normalizeFinancials(unique);

        const { annualAccounts, revisions, unresolved } =
            resolveRevisedAccounts(financials);

        const completeAccounts =
            fillMissingYears(annualAccounts, unresolved);

        const missingYears = completeAccounts.filter(
            filing => filing.missing
        );

        const anomalies =
            detectFinancialAnomalies(completeAccounts);

        const loanAnomalies = detectLoanAnomalies(unique);

        renderOverview(
            data,
            unique,
            completeAccounts,
            missingYears,
            anomalies,
            loanAnomalies
        );

        renderCharts(completeAccounts, anomalies);

        renderFinancialTable(
            completeAccounts,
            anomalies,
            revisions
        );

        renderTimeline(
            unique,
            completeAccounts,
            anomalies,
            loanAnomalies,
            revisions
        );

        renderQualityReport({
            raw: data.filings,
            normalized,
            financials,
            duplicates,
            conflicts,
            revisions,
            unresolved,
            missingYears,
            anomalies,
            loanAnomalies
        });

        status.textContent =
            `${unique.length} unique filings processed successfully!`;

        console.log("Raw filings:", data.filings.length);
        console.log("Unique filings:", unique.length);
        console.log("Duplicates removed:", duplicates.length);
        console.log("Revisions resolved:", revisions.length);
        console.log("Missing years:", missingYears.length);
        console.log("Financial anomalies:", anomalies.length);
        console.log("Loan anomalies:", loanAnomalies.length);

    } catch (error) {
        // Display a user-friendly error
        status.textContent = `Unable to display company story: ${error.message}`;
        status.classList.add("error-status");
        status.setAttribute("role", "alert");

        document.getElementById("company-name").textContent =
            "Company data unavailable";

        document.getElementById("company-meta").textContent =
            "Check the input file and reload the page.";

        // Hide incomplete dashboard sections
        document.querySelectorAll("main > section:not(#overview)")
            .forEach(section => {
                section.hidden = true;
            });

        document.querySelector("nav").hidden = true;

        console.error(error);
    }
}

loadData();