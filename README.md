# Spend Horizon

[My Notes](notes.md)

Spend Horizon helps users plan a monthly budget, track expenses and recurring bills, and make progress toward savings goals. It presents spending trends and budget insights based on saved financial data, and keeps a user's signed-in browser sessions in sync with live updates.

> [!NOTE]
> This is a template for your startup application. You must modify this `README.md` file for each phase of your development. You only need to fill in the section for each deliverable when that deliverable is submitted in Canvas. Without completing the section for a deliverable, the TA will not know what to look for when grading your submission. Feel free to add additional information to each deliverable description, but make sure you at least have the list of rubric items and a description of what you did for each item.

> [!NOTE]
> If you are not familiar with Markdown then you should review the [documentation](https://docs.github.com/en/get-started/writing-on-github/getting-started-with-writing-and-formatting-on-github/basic-writing-and-formatting-syntax) before continuing.

### Elevator pitch

Spend Horizon helps you plan for what’s next, not just track what you’ve already spent. Enter income and monthly expenses to see where your money is going, review trends over time, and set savings goals with optional deadlines. The app estimates a monthly savings pace for a deadline and syncs budget changes between your signed-in sessions.

### Design

#### Dashboard

![Dashboard design](images/dashboard.png)

#### Budget Page

![Budget page design](images/budget.png)

#### Savings Goals Page

![Savings goals design](images/goals.png)

```mermaid
sequenceDiagram
    actor User
    participant SpendHorizon

    User->>SpendHorizon: Enter income and expenses
    SpendHorizon->>User: Display monthly budget
    User->>SpendHorizon: Create savings goal
    SpendHorizon->>User: Estimate time to reach goal
```

### Key features

- Track monthly income and expenses.
- Categorize expenses such as rent, food, bills, and entertainment.
- Compare category spending with the month’s progress and get ahead-of-pace or over-budget warnings.
- Track recurring monthly bills and see their upcoming due dates.
- Edit recurring bill amounts, categories, and due dates as they change.
- Create savings goals for future purchases.
- Set an optional savings-goal deadline and see the monthly contribution needed to reach it.
- Search and filter expenses and export them to CSV.
- View six-month spending trends and savings progress over time.
- Compare planned category limits with income and see a personalized spending insight.
- Receive live updates in other signed-in sessions when saved budget data changes.

### Technologies

The application uses the required technologies in the following ways.

- **HTML** - Provide the structure for the dashboard, budget, savings goals, and sign-in views rendered by the React application.

- **CSS** - Style the website, graphs, buttons, savings progress bars, and responsive page layouts.

- **React** - Provide reusable components for expenses, savings goals, graphs, and shared navigation between the Dashboard, Budget, Goals, and About pages.

- **Service** - Provide Express endpoints for account creation, sign-in, session management, and authenticated financial data. The Goals page uses the [Frankfurter API](https://frankfurter.dev/) for reference currency exchange rates.

- **DB/Login** - Store account credentials as bcrypt hashes and persist each user's income, expenses, recurring bills, savings goals, and session token in MongoDB.

- **WebSocket** - Notify a user's other signed-in sessions when saved budget data changes; the receiving session then retrieves current data through the authenticated service.

## 🚀 Specification Deliverable

For this deliverable I did the following. I checked the box `[x]` and added a description for things I completed.

- [x] I completed the prerequisites for this deliverable (Git commit requirement) - I made multiple Git commits while completing the specification.

- [x] Proper use of Markdown - I used headings, lists, links, images, and a Mermaid diagram to organize and present the README.

- [x] A concise and compelling elevator pitch - I created an elevator pitch explaining how Spend Horizon helps users track their budget and plan for future purchases.

- [x] Description of key features - I described expense and bill tracking, budget insights, savings goals, expense exports, live updates, and financial trends.

- [x] Description of technology use, third-party API, and WebSocket - I described how the application uses HTML, CSS, React, backend services, MongoDB, the Frankfurter API, and WebSocket updates.

- [x] One or more rough sketches of your application. Images must be embedded in this file using Markdown image references. - I created and embedded sketches for the dashboard, budget page, and savings goals page.

## 🚀 AWS deliverable

For this deliverable I did the following. I checked the box `[x]` and added a description for things I completed.

- [x] **Rented EC2 server** - I rented and configured an EC2 server for the startup application.
- [x] **Leased domain name** - I leased a domain name for the startup application.
- [x] **Server accessible** from my domain: [https://spendhorizon.bid](https://spendhorizon.bid) - The startup application is available from the production domain.

## 🚀 HTML deliverable

For this deliverable I did the following. I checked the box `[x]` and added a description for things I completed.

- [x] I completed the prerequisites for this deliverable (Simon deployed, GitHub link, Git commits) - Simon is deployed, the startup GitHub link is present, and development work is tracked in Git commits.
- [x] **HTML pages** - Created the initial `index.html`, `budget.html`, `goals.html`, and `about.html` page layouts, then migrated the application pages into React routes.
- [x] **Proper HTML element usage** - Used semantic elements including `header`, `nav`, `main`, `section`, `form`, `table`, `figure`, and `footer`.
- [x] **Links** - Added navigation links between all four application pages.
- [x] **Text** - Added descriptions, financial summaries, budget content, savings goals, and About page content.
- [x] **Third-party API** - The initial currency-conversion mock was replaced with a live Frankfurter reference-rate integration; the unfinished financial-tip placeholder was removed.
- [x] **Images** - Added the horizon image to each application page.
- [x] **Login and account management** - Replaced the initial login mock with registration, sign-in, sign-out, and session verification through the backend.
- [x] **Database-backed financial data** - Replaced sample income, expenses, savings goals, and history with per-user MongoDB data.
- [x] **WebSocket updates** - Replaced the initial live-update placeholder with authenticated cross-session budget notifications.

## 🚀 CSS deliverable

For this deliverable I did the following. I checked the box `[x]` and added a description for things I completed.

- [x] I completed the prerequisites for this deliverable (Simon deployed, GitHub link, Git commits) - The project includes the required deployment and version-control work, and I completed the CSS revision work for the final deliverable.
- [x] **Visually appealing colors and layout. No overflowing elements.** - I created a clean visual design with a cohesive palette, consistent spacing, card-style sections, and responsive sizing so the layout stays contained without overflow.
- [x] **Use of a CSS framework** - I used Bootstrap through a CDN in the application pages, which provides a responsive foundation and consistent styling for layout and UI components.
- [x] **All visual elements styled using CSS** - I styled the page structure, navigation, forms, buttons, cards, tables, and other visual elements using custom CSS in the project files so the site is fully themed and consistent.
- [x] **Responsive to window resizing using flexbox and/or grid display** - I used flexbox and grid-based layout rules, along with media queries, so the pages adapt to smaller screens and maintain readable layouts when the window is resized.
- [x] **Use of an imported font** - I imported Google Fonts in the CSS and applied them to headings and body text for a more polished design.
- [x] **Use of different types of selectors including element, class, ID, and pseudo selectors** - I used element selectors, class selectors, an ID selector, pseudo-classes and a pseudo-element throughout the CSS.

## 🚀 React part 1: Routing deliverable

For this deliverable I did the following. I checked the box `[x]` and added a description for things I completed.

- [x] I completed the prerequisites for this deliverable (Simon deployed, GitHub link, Git commits).
- [x] **Bundled using Vite** - I configured the project with Vite and use its development server and production build commands.
- [x] **Components** - I organized the app into React components for the Dashboard, Budget, Goals, and About pages, with shared application navigation and layout.
- [x] **Router** - I used React Router with `BrowserRouter`, `Routes`, `Route`, and `NavLink` to navigate between the Dashboard, Budget, Goals, and About pages.

## 🚀 React part 2: Reactivity deliverable

For this deliverable I did the following. I checked the box `[x]` and added a description for things I completed.

- [x] **Prerequisites** - Simon is deployed, the Startup GitHub repository is linked in the application footer, and development work is tracked in Git commits.
- [x] **Application functionality** - Users register and sign in through the authenticated MongoDB service, then manage income, category limits, expenses, recurring bills, and savings goals. The dashboard shows budget pacing, upcoming bills, spending trends, income allocation, and personalized insights. The landing page describes real features without displaying sample account balances, and the unfinished suggestions placeholder has been removed.
- [x] **React hooks** - Used `useState` for authentication, budgets, expenses, goals, and other reactive UI state. Used `useEffect` to synchronize sign-in and sign-out changes across browser tabs with a cleaned-up `storage` event listener.
- [x] **README documentation** - Documented the React P2 implementation and completion status in this section of the Startup README.

## 🚀 Service deliverable

For this deliverable I did the following. I checked the box `[x]` and added a description for things I completed.

- [x] **Prerequisites** - Simon responds at [simon.cs260.click](https://simon.cs260.click), the application footer links to this startup GitHub repository, and the service-deliverable commits are pushed to GitHub.
- [x] **Node.js/Express HTTP service** - Added a separate backend package in `service/`. Express listens on port 4000, parses JSON, and is configured to serve static files from `service/public`.
- [x] **Static middleware for frontend** - Express static middleware serves the production frontend bundle from `service/public`. The deployed homepage is available at [spendhorizon.bid](https://spendhorizon.bid).
- [x] **Calls to third party endpoints** - The Goals page fetches the current USD/EUR reference rate from Frankfurter and uses it to calculate a conversion, with loading and error messages.
- [x] **Backend service endpoints** - Added account creation, login, logout, and session-verification endpoints, plus authenticated `GET` and `PUT /api/data` endpoints for each user's profile, income, category budgets, expenses, and savings goals. Accounts, auth tokens, and financial data are persisted in MongoDB.
- [x] **Frontend calls service endpoints** - The frontend uses the backend for authentication and financial data, and existing browser-local financial data is migrated on first use when no server-side data exists. The production `/api/auth/me` route was verified to return 401 when unauthenticated.
- [x] **Supports registration, login, logout, and restricted endpoint** - Registration and login issue UUID tokens in secure, HTTP-only, strict same-site cookies; `/api/auth/me` and `/api/data` require a valid token.
- [x] **Uses BCrypt to hash passwords** - Passwords are hashed and checked with `bcryptjs`.

## 🚀 DB deliverable

For this deliverable I did the following. I checked the box `[x]` and added a description for things I completed.

- [x] **Prerequisites** - Simon is deployed, the startup GitHub link is in place, and the ten implementation commits are pushed to GitHub.
- [x] **Stores data in MongoDB** - The authenticated user's profile, income, category budgets, expenses, recurring bills, and savings goals are stored in the `startup.user` collection.
- [x] **Stores credentials in MongoDB** - Registration stores bcrypt password hashes and authentication tokens in MongoDB; plaintext passwords are not stored. Registration, login, logout, and token verification were tested locally against Atlas.
- [x] **Tests and local verification** - The production frontend build passed. Local Atlas/API checks passed for authentication, data persistence, per-user isolation, and persistence across a service restart. Browser checks passed for account flows, budget and expense updates, recurring bill due dates, spending trends, income allocation states, and the personalized dashboard insight.
- [x] **Production deployment** - The database-backed service is deployed; the homepage returns HTTP 200 and protected auth/data endpoints return HTTP 401 when unauthenticated. The current production frontend bundle is older than the latest checked-in budgeting and WebSocket features, so those updates still need to be deployed and verified.

## 🚀 WebSocket deliverable

For this deliverable I implemented authenticated, user-scoped live updates. Local unit tests and a two-session browser check passed. At the latest production check, the homepage returned HTTP 200 and the protected API returned HTTP 401 when unauthenticated, but the `/ws` upgrade returned HTTP 404 and the deployed frontend bundle did not contain the live-update client. The WebSocket version therefore still needs to be deployed and verified in production.

- [x] **Prerequisites** - Simon is deployed, the application links to its GitHub repository, and this work is tracked in more than ten focused commits.
- [x] **Backend listens for WebSocket connection** - The service accepts authenticated WebSocket connections, validates their origin, and closes a user's connections when they log out.
- [x] **Frontend makes WebSocket connection** - Signed-in browser sessions connect through the `/ws` endpoint, reconnect after temporary disconnects, and disconnect when the session ends.
- [x] **Data sent over WebSocket connection** - After a financial-data update is persisted, the service sends a small update notification to the user's other connected sessions. Financial data itself is fetched through the authenticated API.
- [x] **WebSocket data displayed** - The interface shows live connection status and notifies the user when another session changes their budget; the receiving session then refreshes its data.
- [x] **Application is fully functional** - No mock notification timer or placeholder account data is used. Local tests and a two-session browser check verified the WebSocket flow and budgeting features.
