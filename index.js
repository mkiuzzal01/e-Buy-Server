const express = require("express");
const cors = require("cors");
const { MongoClient, ServerApiVersion } = require("mongodb");
const app = express();
require("dotenv").config();

const port = process.env.VITE_PORT || 5000;

// Middleware
app.use(
  cors({
    origin: ["http://localhost:5173","https://e-buy-01.netlify.app","https://e-buy-486e9.web.app"],
  })
);
app.use(express.json());

