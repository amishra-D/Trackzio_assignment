# Adaptive E-Commerce Cart Engine

A production-ready Shopping Cart Microservice built with **Node.js**, **Express**, and **MongoDB (Mongoose)** featuring secure token-based user authentication and an automated promotion campaign engine.

---

## Features

- **JWT Auth Architecture (Feature X)**: Implements secure user authentication with short-lived **Access Tokens** (15 mins) and long-lived **Refresh Tokens** (7 days) with HTTP-only cookie-based refresh token rotation and database-based token revocation (to support secure logouts).
- **Refresh Token Rotation (RTR) & Reuse Detection**: Restricts refresh tokens to single-use, rotating both access and refresh tokens. If a token reuse attempt is detected, all active user sessions are terminated instantly for security.
- **Tenant Session & Schema Isolation**: Every cart is strictly tied to a user's authenticated MongoDB `_id` to guarantee multi-tenant security. Users cannot view or modify other users' carts.
- **Input Validation**: Uses **Zod** schema validation at the HTTP middleware layer to parse and secure payloads (registration, login, cart ingestion) before processing.
- **Defensive Inventory Stock Checks**: Prevents users from adding quantities of products exceeding catalog stock availability.
- **Robust Promotion Engine**: Calculates tiered value-based discounts (up to 20%) and diversity rewards ($10 flat for >=3 unique items) dynamically upon checkout and cart views.
- **Rate Limiting**: Protects API paths from brute-force or spam attacks using `express-rate-limit`.
- **Graceful Shutdown**: Listens to terminating process events to cleanly shut down HTTP servers and close MongoDB connections.

---

## Tech Stack

- **Runtime**: Node.js
- **Framework**: Express
- **Database**: MongoDB (via Mongoose)
- **Validation**: Zod
- **Authentication**: JWT, Cookies (via `cookie-parser`) & BcryptJS
- **Security**: express-rate-limit & CORS
- **Logging**: Morgan

---

## Directory Structure

```text
d:\Trackzio_assignment/
├── src/
├── config/
│   │   └── db.js              # Database connection
│   ├── controllers/
│   │   ├── authController.js  # Auth (register, login, refresh, logout)
│   │   ├── cartController.js  # Cart ingestion & checkouts
│   │   └── productController.js # Product catalog operations
│   ├── middleware/
│   │   ├── auth.js            # Access token auth guard
│   │   ├── errorHandler.js    # Global JSON error formatters
│   │   └── validate.js        # Zod validation runner
│   ├── models/
│   │   ├── Cart.js            # Cart schema definition
│   │   ├── Product.js         # Product schema definition
│   │   ├── Session.js         # Hashed session credentials schema
│   │   └── User.js            # User credentials schema
│   ├── routes/
│   │   ├── auth.js            # Auth routing
│   │   ├── cart.js            # Cart routing
│   │   └── products.js        # Product catalog routing
│   ├── utils/
│   │   └── campaignEngine.js  # Promotion math engine
│   └── server.js              # Connection & port startup entrypoint
├── .env.example
├── .env
├── package.json
└── README.md
└── DESIGN.md
```

---

## Installation & Setup

### Prerequisites
- [Node.js](https://nodejs.org/) (v16+ recommended)
- [MongoDB](https://www.mongodb.com/) running locally or a connection URI (e.g. MongoDB Atlas)

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Create a `.env` file in the root folder (or copy from `.env.example`):
```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/cart_engine
JWT_ACCESS_SECRET=your_jwt_access_secret_here
JWT_REFRESH_SECRET=your_jwt_refresh_secret_here
JWT_ACCESS_EXPIRY=15m
JWT_REFRESH_EXPIRY=7d
NODE_ENV=development
```

### 3. Start the Server
*   **Development mode** (with hot reloading):
    ```bash
    npm run dev
    ```
*   **Production mode**:
    ```bash
    npm start
    ```

---

## API Route Specifications

All request payloads should have `Content-Type: application/json`.

### 1. Authentication Routes (`/api/auth`)
*   **POST `/api/auth/register`**
    *   Registers a new user, creates an empty cart, and returns an access token. Sets an HttpOnly cookie containing the refresh token.
    *   Body: `{ "username": "testuser", "email": "test@example.com", "password": "password123" }`
*   **POST `/api/auth/login`**
    *   Authenticates user credentials, returns an access token, and sets the `refreshToken` inside a secure HttpOnly cookie.
    *   Body: `{ "email": "test@example.com", "password": "password123" }`
*   **POST `/api/auth/refresh`**
    *   Performs Refresh Token Rotation. Validates the `refreshToken` HttpOnly cookie against database-stored session hash. Rotates both tokens and returns a new access token while setting a new refresh token cookie.
    *   Headers: Must transmit the HttpOnly cookie automatically.
*   **POST `/api/auth/logout`**
    *   Deletes the session record from the database and clears the `refreshToken` cookie.
    *   Headers: Must transmit the HttpOnly cookie automatically.

### 2. Product Catalog Routes (`/api/products`)
*   **GET `/api/products`** *(Public)*
    *   Retrieves all products in the catalog.
*   **POST `/api/products`** *(Requires Authorization header)*
    *   Creates a new product in the catalog.
    *   Headers: `Authorization: Bearer <access_token>`
    *   Body: `{ "name": "Name", "category": "Cat", "price": 49.99, "stock": 10 }`
*   **POST `/api/products/seed`** *(Requires Authorization header)*
    *   Clears existing products and populates 5 sample products to simplify testing.
    *   Headers: `Authorization: Bearer <access_token>`

### 3. Cart Engine Routes (`/api/cart`)
*Requires `Authorization: Bearer <access_token>` Header.*

*   **GET `/api/cart`**
    *   Retrieves the user's cart items alongside the dynamic pricing summary (subtotal, applied discounts, final total).
*   **POST `/api/cart/items`**
    *   Adds an item to the cart, or increases the quantity if already present. Validates catalog stock.
    *   Body: `{ "productId": "<mongodb_id>", "quantity": 1 }`
*   **PUT `/api/cart/items/:productId`**
    *   Sets the exact quantity of the specified item in the cart.
    *   Body: `{ "quantity": 5 }`
*   **DELETE `/api/cart/items/:productId`**
    *   Removes the specified product from the cart.
*   **DELETE `/api/cart`**
    *   Empties the cart.
*   **GET `/api/cart/checkout`**
    *   Computes and returns the detailed checkout receipt breakdown.

---

## Session Isolation & Promotion Rationale

### Multi-Tenant Session Isolation
Rather than identifying users through unsecured request parameters, identity is managed securely via JSON Web Tokens (JWT). When a request accesses a `/api/cart` path, the Access Token is parsed, the Mongoose `User` document is fetched to verify validity, and the `Cart` document linked to that specific User ObjectId is updated. This prevents horizontal privilege escalation.

### Tiered Promotional Engine Rules
1.  **Subtotal-Based Tier Discounts** (applied first):
    *   Subtotal >= $500: **20%** discount
    *   Subtotal >= $200: **15%** discount
    *   Subtotal >= $100: **10%** discount
2.  **Diversity Reward** (applied second):
    *   If the cart contains **3 or more unique products** (regardless of quantity), a flat **$10 discount** is subtracted from the total.
3.  **Compounded Calculation Flow**:
    $$\text{Final Total} = \max\left(0, \text{Subtotal} - \text{Subtotal Discount Amount} - \text{Diversity Discount Amount}\right)$$
    This sequential structure prevents negative pricing values and rewards users for buying multiple high-value items and diverse product categories.
