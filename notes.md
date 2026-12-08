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
- The current service keeps users and financial data in memory, so a service restart loses them. A database is needed for durable storage.
- Frankfurter supplies a reference exchange rate rather than a conversion endpoint. Fetch the USD/EUR rate in the frontend and multiply the entered amount by that rate.
