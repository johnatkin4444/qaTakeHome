# QA Take-Home: Library Catalog

Thanks for taking the time to do this. We want to see how you would set up test automation for an application you've never seen: how you design the framework, what you decide to cover, how you find and prove defects, and how you explain your work.

You're welcome to use AI tools throughout. See [Using AI](#using-ai).

## The application

Library Catalog is a small web app with a UI and a REST API. Visitors browse books, request copies, and view or cancel requests. Data is held in memory; there's no database and no login.

**Requirements:** Node.js 18 or newer. The app has no dependencies, so there's nothing to install.

```
npm start
```

Then open http://localhost:3000. The API is at http://localhost:3000/api. Set the `PORT` environment variable to use a different port.

[`SPEC.md`](SPEC.md) describes how the app **should** behave. The app doesn't fully match it. Finding where it doesn't is part of the job.

Two things to know:

- API responses take a variable amount of time, up to about 1.5 seconds. This is deliberate.
- `POST /api/reset` restores the starting data, so your tests can begin from a known state.

Please don't change the application code to make tests pass.

## What to build

### 1. A test automation framework

Use **any tools and language you like**: Selenium, Playwright, Cypress, Postman/Newman, RestAssured, Cucumber and so on. Pick what you're strongest in and be ready to explain the choice.

**We don't expect full coverage.** Around 10–15 well-chosen tests is enough. We'd rather see a sound framework with a few good tests in each area than every line of the spec covered. Tell us what you'd add next.

It must:

- **Cover the UI and the API**, with a mix of positive, negative and boundary cases.
- **Include integration tests across the two.** For example: create a request in the UI and verify it through the API; create one through the API and verify it in the UI; check that a book's copies and status agree everywhere after a request or a cancellation (see `AC-INT-01` to `AC-INT-03`).
- **Manage its own test data.** Each test sets up what it needs and doesn't depend on another test having run first.
- **Run with one command**, headless, from a clean checkout. Say how in a short README.
- **Capture evidence automatically:** a screenshot (or video) whenever a UI test fails, and an HTML report of the run.
- **Include tests that fail because of real defects**, alongside tests that pass. Don't weaken or skip a test to get a green run.

### 2. Coding standards

We'll read the code as if it were going into a shared team repository:

- Locators live in one place (page objects or similar), not scattered through tests.
- No fixed sleeps. Wait for conditions.
- Tests are independent and can run in any order.
- Names say what a test checks. Test data and configuration (such as the base URL) are kept apart from test logic.

## What to write

### 3. Bug list

For each defect:

- Title and spec reference (e.g. `AC-API-05`)
- Steps to reproduce
- Expected and actual result
- Severity, with your reasoning
- Whether the fault is in the UI or the API, if you can tell
- The automated test that catches it

### 4. Slide deck (4 slides max)

1. **Approach:** how you tackled the app and why you chose your tools
2. **Framework:** structure, how it runs, what you covered and what you left out
3. **Findings:** the defects, by severity, with evidence
4. **Recommendations and plan:** what to fix first, what should run when (every commit, nightly, before a release), and what you'd do next as the owner of QA for this app

Write the deck so a non-technical stakeholder could follow it.

## Walkthrough

After you submit, we'll schedule a 45-minute call. You'll run the suite live, walk us through the framework, and explain **why** you made the choices you did. We'll ask you to make a small change on the spot.

We'll also ask about a few things you don't need to write up: what you chose to cover and skip, how you'd run this in a CI pipeline, and how you used AI.

## Using AI

Use any AI assistant you like, as much as you like. Being effective with AI is part of what we're looking for.

You are responsible for everything you submit. In the walkthrough we'll ask you to explain any part of it without looking things up, so make sure you understand what the AI wrote.

## Optional extras

Only if you have time. None of these are expected.

- A CI pipeline file (GitHub Actions, Jenkins, Azure DevOps or similar) that starts the app and runs the suite.
- A linter or formatter configured for the test code.
- Fix one or more defects in the app (on a separate branch) and show the same tests passing, unchanged.

## Timebox and submission

- Plan on **2 to 3 hours** of work. You have **48 hours** from receiving this.
- Submit as a **Git repository with your commit history**: a link to a private repo, or a zip that includes the `.git` folder. Commit as you go; we'd like to see how the work developed.
- The repository should contain the framework, the bug list and the slides.
- If you run out of time, stop and say what you'd have done next. Clear priorities matter more than finishing everything.

Questions? Reply to the email you received this in.
