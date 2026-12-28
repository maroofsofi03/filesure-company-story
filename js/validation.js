export const MAX_FILINGS = 5000;

export function validateData(data) {
    // Validate root structure
    if (!data || typeof data !== "object" || Array.isArray(data)) {
        throw new Error("Invalid JSON structure.");
    }

    // Validate company name
    if (typeof data.company !== "string" || !data.company.trim()) {
        throw new Error("Company name is missing or invalid.");
    }

    // Validate filings array
    if (!Array.isArray(data.filings)) {
        throw new Error("Filings must be an array.");
    }

    // Check empty dataset
    if (data.filings.length === 0) {
        throw new Error("No filing records are available.");
    }

    // Protect the browser from unusually large datasets
    if (data.filings.length > MAX_FILINGS) {
        throw new Error(
            `Dataset exceeds the supported limit of ${MAX_FILINGS} filings.`
        );
    }

    // Validate individual filing records
    data.filings.forEach((filing, index) => {
        const record = `Record ${index + 1}`;

        if (!filing || typeof filing !== "object" || Array.isArray(filing)) {
            throw new Error(`${record}: Invalid filing structure.`);
        }

        if (typeof filing.id !== "string" || !filing.id.trim()) {
            throw new Error(`${record}: Missing or invalid filing ID.`);
        }

        if (typeof filing.form !== "string" || !filing.form.trim()) {
            throw new Error(`${record}: Missing or invalid form type.`);
        }

        const year = filing.financial_year;

        if (filing.form === "Accounts" || year != null) {
            if (
                typeof year !== "string" ||
                !/^\d{4}-\d{2}$/.test(year) ||
                String(Number(year.slice(0, 4)) + 1).slice(-2) !== year.slice(-2)
            ) {
                throw new Error(`${record}: Invalid financial year.`);
            }
        }

        if (filing.note != null && typeof filing.note !== "string") {
            throw new Error(`${record}: Invalid filing note.`);
        }

        if (
            filing.directors != null &&
            (
                !Array.isArray(filing.directors) ||
                !filing.directors.every(name => typeof name === "string")
            )
        ) {
            throw new Error(`${record}: Invalid directors list.`);
        }
    });

    return true;
}