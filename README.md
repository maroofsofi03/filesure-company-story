## Live Demo

[View Dashboard](https://maroofsofi03.github.io/filesure-company-story/)

[View Automated Tests](https://maroofsofi03.github.io/filesure-company-story/tests/index.html)

# FileSure — Company Story

A responsive, browser-based dashboard that transforms
raw company filings into a readable business story.

Developed by Maroof Mushtaq Sofi as part of the
FileSure take-home assignment.

## Company

Tarangini Packaging Private Limited

The company and all figures in the supplied dataset
are fictional.

## Features

- Company overview and financial summary
- Revenue and profit visualizations
- Year-by-year company timeline
- Financial results table
- Data-quality and transparency report
- Original JSON download
- Responsive desktop and mobile layout
- Input validation and error handling
- Automated browser-based tests

## Technology Stack

- HTML5
- CSS3
- JavaScript ES modules
- JSON
- - GitHub Pages

## System Architecture

Raw JSON
→ Input validation
→ Date normalization
→ Duplicate detection
→ Financial unit conversion
→ Revised accounts resolution
→ Missing year detection
→ Anomaly detection
→ Dashboard rendering

The processing and presentation layers are separated
to make the application easier to maintain and test.

## Project Structure

- index.html — Main dashboard structure
- css/style.css — Styling and responsive layout
- js/app.js — Application orchestration
- js/validation.js — Input validation
- js/dataProcessor.js — Data cleaning and analysis
- js/dashboard.js — Overview and financial table
- js/charts.js — Financial charts
- js/timeline.js — Company timeline
- js/qualityReport.js — Data-quality report
- data/filings.json — Original unmodified dataset
- tests/index.html — Browser test interface
- tests/dataProcessor.test.js — Automated tests
- ai-chats/ — Original exported AI conversations

## Data Quality Decisions

| Issue | Handling |
|---|---|
| Mixed financial units | Converted rupees, lakhs and crores into lakhs |
| Inconsistent date formats | Normalized dates into YYYY-MM-DD |
| Duplicate S1081 | Excluded the matching duplicate from analysis |
| Revised FY 2021-22 accounts | Selected S1171 and preserved S1166 |
| Missing FY 2020-21 | Represented unavailable financial values as null |
| Unsorted filings | Organized the timeline by financial year and filing date |
| Suspicious FY 2023-24 revenue | Flagged the reported value without changing it |
| Inconsistent loan chronology | Retained both filings and flagged them for verification |

## Assumptions and Limitations

- Financial calculations use INR lakhs internally.
- Displayed financial values may be rounded.
- Missing financial values are not treated as zero.
- Negative profits are displayed as losses.
- Explicitly marked, newer revisions take priority.
- Conflicting accounts are not resolved by guessing.
- Missing years are detected between available reporting years.
- An isolated revenue decline of at least 90% relative
  to both adjacent years is flagged for verification.
- The anomaly threshold is a heuristic, not proof of
  an incorrect filing.
- Loan records are matched using lender and amount
  because no unique loan identifier is supplied.
- Loan repayment status cannot be conclusively established.
- Corporate events are grouped using the April–March
  financial year of their filing date.
- The application has a configurable limit of 5,000 filings.
  This is a precautionary limit, not a performance benchmark.
- The original JSON is preserved and remains downloadable.

## Testing

The browser-based test suite contains 19 automated tests.

Local result: 19 passed, 0 failed.

Tests cover validation, financial conversion, date
normalization, duplicates, revisions, missing accounts,
anomalies, loan chronology and raw data preservation.

## Run Locally

1. Clone or download the repository.
2. Open the project folder in VS Code.
3. Start Live Server using index.html.
4. Open tests/index.html through the local server
   to execute the automated tests.

## AI-Assisted Development

ChatGPT was used throughout development for planning,
implementation guidance, debugging and testing.

The project was implemented incrementally, with outputs
checked against the supplied JSON and browser results.

The original AI conversations are included in the
ai-chats folder as unedited Markdown exports.