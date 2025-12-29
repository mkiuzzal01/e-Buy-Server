# e-Buy Server

Express and MongoDB Atlas REST API powering catalog filtering, search, sorting, recent/trending queries, and cart management for the **e-Buy** electronics store.

## API Endpoints
- `GET /` — Service status message
- `GET /health` — Health check JSON
- `GET /Products?search=&filter=&sort=&page=&size=` — Paginated filtered catalog
- `GET /ProductsCount` — Total catalog item count
- `GET /Product/:Id` — Single product lookup
- `GET /Recent-products` — Latest 4 products
- `GET /Trending-products` — Top 4 rated products
- `GET /Cart-product/:email` — User cart items
- `POST /add-cart` — Add item to user cart
- `DELETE /Cart-product/:id` — Remove item from user cart

## Environment Setup
Copy `.env.example` to `.env` and set:
- `VITE_DB_NAME` — MongoDB Atlas username
- `VITE_DB_PASS` — MongoDB Atlas password
- `PORT` / `VITE_PORT` — Server port (defaults to `5000`)

## Validation & Deployment
- Escaped regex search, JSON filter validation, and bounded pagination (`page >= 1`, `1 <= size <= 100`)
- Deployed on Vercel via `vercel.json`

## Run Locally
```bash
npm install
npm start
```
