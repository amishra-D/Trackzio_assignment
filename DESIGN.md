# System Design Document (DESIGN.md)

This document describes the architectural patterns, database schemas, validation schemas, security controls, handled edge cases, and engineering trade-offs of the **Adaptive E-Commerce Cart Engine**.

---

## 1. Architectural Architecture & Folder Separation

The application is structured using a standard **MVC (Model-View-Controller)** pattern modified for RESTful APIs:
-   **Models (`src/models/`)**: Define the Mongoose blueprints, schemas, indices, and pre-save database hooks (e.g., password hashing).
-   **Controllers (`src/controllers/`)**: House the core business logic, database queries, and response compilation (JWT token management, product catalog seeding, and cart modifications).
-   **Validators (`src/validators/`)**: Houses Zod schema blueprints for payload structure assertions.
-   **Middlewares (`src/middleware/`)**: Functions that intercept requests before they hit controllers (extracting JWT identities, parsing Zod schemas, and catch-all global error formatters).
-   **Routes (`src/routes/`)**: Map REST endpoints to controllers and link respective validator middleware.
-   **Utilities (`src/utils/`)**: Houses calculations and algorithms separate from API wrappers (e.g., the promotion campaign math engine).

### Server Initialization Entrypoint
The entire application initialization, database connection startup, and TCP listener binding are colocated inside the core entrypoint `src/server.js`. The setup process:
1.  **Environment Ingestion**: Loads environment parameters via `dotenv`.
2.  **Middleware Injection**: Configures CORS middleware dynamically using `origin: true` reflection, standardizes incoming JSON payloads, registers cookie parser, and applies global IP rate limit constraints.
3.  **Routing Mounting**: Hooks up router paths for auth, products, and carts.
4.  **Database Bootstrapping**: Establishes database connection drivers via Mongoose before binding the Express application to its listening port.

---

## 2. Database Schema Choices

### User Schema (`User.js`)
-   **Properties**: `username` (unique, indexed), `email` (unique, lowercase, indexed), `password` (hashed with `bcryptjs`).
-   **Rationale**: Simplifies the core User document to store credentials only, isolating session tracking to a separate collections layer for better security and database modularity.

### Session Schema (`Session.js`)
-   **Properties**: `userId` (ref: 'User', indexed), `hashedToken` (unique, SHA-256 hashed string), `jti` (unique token ID), `expiresAt` (Date).
-   **Rationale**:
    -   **Token Hashing**: Refresh tokens are stored hashed (SHA-256) so a database compromise does not allow attackers to sign new tokens.
    -   **MongoDB TTL**: Setting `expires: 0` on `expiresAt` enables MongoDB's native automatic indexing cleanup, removing manual session scanning code.
    -   **Replay Attack Tracking**: Stores `jti` to allow explicit token identification and detection of duplicate session actions.

### Product Schema (`Product.js`)
-   **Properties**: `name`, `description`, `category`, `price`, `stock`.
-   **Rationale**: Houses the product catalog. Crucially, it tracks `stock` to support cart quantity bounds checking and `price` to guarantee the client cannot spoof product costs.

### Cart Schema (`Cart.js`)
-   **Properties**: `userId` (ref: 'User', unique index), `items` (array of `productId` and `quantity`).
-   **Rationale**:
    -   **Multi-tenant Isolation**: Setting `userId` as `unique` guarantees that each user has exactly one active cart, preventing duplicate carts per session.
    -   **No Redundant Pricing Storage**: Cart items only store the product reference and quantity. Pricing data is joined dynamically from the `Product` catalog collection, preventing stale price calculations if product costs change.

---

## 3. Input Validation Strategy

Validation is handled declaratively at the routing layer before reaching controllers, separating validation concerns from business logic:
1.  **Zod Schema Declarations**: Schemas enforce exact keys, string regexes, and data boundaries.
2.  **Middleware Runner (`validate.js`)**: Converts Zod failures into structured, client-friendly error structures with `400 Bad Request` and maps validated fields to their specific requests.
3.  **Property Isolation**: We leverage validation on different HTTP request properties. For example, login schema validation is run on `req.body`, while token refresh and logout schema validations are executed directly on `req.cookies`.

---

## 4. Security & JWT Session Architecture

### Access Token & Refresh Token Architecture (Feature X)
-   **Access Token**: Short-lived (15 minutes), signed with `JWT_ACCESS_SECRET`. Sent in the `Authorization: Bearer <token>` header to authorize endpoints. Keep state-free to optimize check speeds.
-   **Refresh Token**: Long-lived (7 days), signed with `JWT_REFRESH_SECRET`. Stored securely on the client in an **HttpOnly, Secure, SameSite=strict cookie** to prevent theft via Cross-Site Scripting (XSS).
-   **Refresh Token Rotation (RTR)**: Every time a refresh endpoint is requested:
    1.  The system verifies the signature and checks validity of `jti`.
    2.  It queries the database to find the session matching the `hashedToken` and the verified `userId`.
    3.  If present, the server revokes the old refresh token by rotating the database record with a new hashed token and a new `jti`, then returning a new access token in the JSON body and a new refresh token in the HttpOnly cookie.
    4.  **Reuse Detection (Replay Protection)**: If a valid refresh token is used but is **not** present in the database, it indicates a replay attack (i.e. the token was stolen and reused). The server instantly deletes **all** active sessions for that user (`deleteMany({ userId })`), invalidates their cookies, and returns a `401 Unauthorized` response to force a complete re-login.
-   **Secure Logout**: The user sends their active refresh token cookie. The server computes the hash, performs a single-query deletion of that session in the database (`deleteOne({ hashedToken })`), and clears the cookie.

### Brute Force Protection
The API routes are guarded with an active IP-based request rate limiter using `express-rate-limit` (100 requests per 15 minutes), mitigating brute force register/login attempts.

---

## 5. Edge Cases Considered & Handled

1.  **Client-Side Price Spoofing**: Carts do not accept price properties in request payloads. The API only receives a `productId` and fetches the price from the database catalog.
2.  **Inventory Stock Boundaries**: When a user adds/modifies cart quantities, the system verifies `product.stock >= requested_quantity`. If stock is insufficient, a `400 Bad Request` is returned.
3.  **Floating-Point Issues**: JavaScript numbers are floating-point values. The pricing engine rounds all mathematical subtotals, discount deductions, and final totals to 2 decimal places using `Math.round(val * 100) / 100` to prevent drift (e.g. `$9.99` + `$9.99` showing as `$19.980000000000002`).
4.  **Orphaned Catalog Products**: If a product in a user's cart is deleted from the product catalog database, fetching the cart will dynamically filter out the null/deleted product reference and save the updated cart document, keeping the database clean.
5.  **Negative Final Totals**: If discounts exceed the cart value (e.g., $8.00 subtotal with a $10.00 diversity discount), the engine caps the final price at `$0.00` to prevent paying negative amounts.

---

## 6. Architectural Trade-offs

1.  **Eager Empty Cart Creation**:
    -   *Trade-off*: Carts are created immediately when a user registers, even if they never add items.
    -   *Pros*: Eliminates race conditions or the need for "check if cart exists" checks on subsequent requests, simplifying database logic.
    -   *Cons*: Slightly higher initial database footprint.
2.  **Database-backed Sessions vs. Redis**:
    -   *Trade-off*: We track active session records inside MongoDB rather than a cache layer like Redis.
    -   *Pros*: Keeps deployment simple and reduces dependency overhead for a standalone microservice assignment.
    -   *Cons*: Writing refresh token updates on every token rotation hits the main MongoDB database. In large scale production systems, Redis is preferred for faster I/O.
3.  **Access Restriction on Catalog Updates**:
    -   *Trade-off*: Catalog operations (`POST /` and `POST /seed`) are protected using the same `protect` middleware.
    -   *Pros*: Prevents malicious users from bloating or wiping catalog entries.
    -   *Cons*: Seed scripts and integrations must acquire an access token to build products.
