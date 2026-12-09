# CS 260 Notes
I Love Web Programming
This file represents what I have learned about web programming.

- [My startup](https://spendhorizon.bid)
- [My simon](https://simon.cs260.click)

## Helpful links

- [Course instruction](https://github.com/webprogramming260)
- [Canvas](https://byu.instructure.com)
- [MDN](https://developer.mozilla.org)

## AWS

Interesting things I have learned about AWS

## HTML

<!-- <a href="https://example.com">Visit Example</a>

<a href="about.html">About</a>

<img src="https://example.com/image.jpg" alt="Example image" width =="300"> 

<table> = entire table
<tr>    = table row
<th>    = table heading
<td>    = table data -->


## React

Interesting things I have learned about React

## Service

- Keep the frontend and backend NPM packages separate. Install backend dependencies from the `service` directory.
- Express uses `express.json()` for request bodies and `cookie-parser` to read the authentication cookie. The Vite `/api` proxy sends development requests to the Node service on port 4000.
- Hash passwords with bcrypt; never return the password hash. A UUID token in a secure, HTTP-only, strict same-site cookie identifies the signed-in user.
- Protect private endpoints with authentication middleware. The `/api/data` endpoint reads and replaces the authenticated user's financial data document.
- The backend now connects to MongoDB Atlas and stores accounts, auth tokens, and each user's financial data in the `startup.user` collection. Data remains available after a service restart.
- Frankfurter supplies a reference exchange rate rather than a conversion endpoint. Fetch the USD/EUR rate in the frontend and multiply the entered amount by that rate.

## Database

- Keep Atlas credentials in `service/dbConfig.json`; `.gitignore` excludes this file. Never commit or share the database password.
- URL-encode the MongoDB username and password when composing the connection URI so special characters are handled safely.
- Ping Atlas and create the email/token indexes before starting the HTTP listener. Do not log the MongoDB connection URI because it contains credentials.
- Store bcrypt password hashes, not plaintext passwords. Persist auth tokens so sessions survive service restarts, and remove a user's token on logout.
- Store financial data on the authenticated user's MongoDB document. The API uses the verified session to select the account, preserving per-user isolation.
- `deployService.sh -s startup` builds the frontend, stages the service runtime modules and `dbConfig.json`, copies them to EC2, installs backend dependencies, and restarts PM2. Confirm the EC2 IP is allowed in Atlas Network Access before deploying.
- The dashboard's budget pace compares each category's share of its monthly limit with the share of the calendar month elapsed. It accounts for the number of days in the current month and flags overspending separately; it is a simple guide, not a spending forecast.
- Recurring bills are stored with each user's financial data as a monthly amount, category, and due day. The dashboard calculates the next due date from the local calendar, clamps dates like the 31st to a shorter month's last day, and highlights bills due within a week.
- A six-month spending chart groups expenses by the `YYYY-MM` prefix of their ISO date. The SVG includes a text description of every month and amount so the trend is available to screen readers as well as visually.
- An income allocation check compares total monthly income with category limits. A positive remainder is money not yet assigned, zero is fully allocated, and a negative remainder warns that category plans exceed income; savings goals are not counted because they do not have monthly contribution targets.
- Dashboard insights should be derived from the signed-in user's recorded expenses. When there is no current-month spending, show an honest empty state rather than a fabricated activity feed.
- Keep account screens grounded in saved user data. Remove incomplete suggestion endpoints and avoid illustrative balances that could be mistaken for real account activity.
- Transaction search and category filters should be derived from the saved expense list so they never mutate the financial record.
- Transaction exports should preserve exact cents as decimal currency, quote CSV fields correctly, and neutralize spreadsheet formulas in user-entered text.
- Recurring bill reminders remain useful only when their amount, category, and due date are easy to correct as the bill changes.
- A savings goal deadline can be optional so existing goals remain valid; validate calendar dates rather than trusting the browser's date input alone.

## WebSocket

- Attach the WebSocket server to the same HTTP server as Express so authenticated HTTP cookies can identify the user during the protocol upgrade.
- Validate the request origin and session before accepting a WebSocket connection. Derive the user's identity on the server rather than trusting a client-supplied user name.
- Broadcast only a small update signal after the MongoDB write succeeds. Other sessions can retrieve the current financial data through the authenticated API instead of receiving private data in the socket message.
- Include a per-tab client ID with writes so the server can notify a user's other sessions without echoing the update back to the tab that made it.
- Configure Vite's `/ws` development proxy with WebSocket support; production does not use this proxy and needs its server proxy configured for upgrades.
- Reconnect after transient socket failures, expose connection status in the UI, and stop reconnecting once the user signs out.
