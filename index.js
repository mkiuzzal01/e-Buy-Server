/**
 * e-Buy Express & MongoDB REST API Server.
 */
const express = require("express");
const cors = require("cors");
const { MongoClient, ServerApiVersion, ObjectId } = require("mongodb");
const app = express();

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
require("dotenv").config();

const port = process.env.PORT || process.env.VITE_PORT || 5000;

// Middleware
app.use(
  cors({
    origin: ["http://localhost:5173","https://e-buy-01.netlify.app","https://e-buy-486e9.web.app"],
  })
);
app.use(express.json({ limit: "100kb" }));

if (!process.env.VITE_DB_NAME || !process.env.VITE_DB_PASS) {
  console.warn("Warning: VITE_DB_NAME or VITE_DB_PASS is not configured.");
}
const uri = `mongodb+srv://${process.env.VITE_DB_NAME}:${process.env.VITE_DB_PASS}@cluster0.rbychrh.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`;

// Create a MongoClient with a MongoClientOptions object to set the Stable API version
const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

function parseFilterParam(rawFilter) {
  if (!rawFilter) return {};
  try {
    const parsed = JSON.parse(rawFilter);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return null;
  }
}

function buildProductQuery(search, filterObj) {
  const query = {};
  if (search) {
    query.ProductName = { $regex: escapeRegex(search), $options: "i" };
  }
  if (filterObj.category) {
    query.Category = String(filterObj.category);
  }
  if (filterObj.brand) {
    query.BrandName = String(filterObj.brand);
  }
  if (typeof filterObj.price === "string" && filterObj.price.includes(" to ")) {
    const [min, max] = filterObj.price.split(" to ").map(Number);
    if (Number.isFinite(min) && Number.isFinite(max) && max >= min) {
      query.Price = { $gte: min, $lte: max };
    }
  }
  return query;
}

function buildSortSpec(sort) {
  if (sort === "Low to High") return { Price: 1 };
  if (sort === "High to Low") return { Price: -1 };
  if (sort === "Newest first") return { CreationDate: -1 };
  return {};
}

function parsePagination(rawPage, rawSize) {
  const safePage = Math.max(1, parseInt(rawPage, 10) || 1);
  const safeSize = Math.min(100, Math.max(1, parseInt(rawSize, 10) || 8));
  return { skip: (safePage - 1) * safeSize, limit: safeSize, page: safePage, size: safeSize };
}

async function run() {
  try {
    // Connect the client to the server (optional starting in v4.7)
    await client.connect();

    // Database and collections
    const database = client.db("e-Buy");
    const productCollection = database.collection("Products");
    const addCartCollection = database.collection("add-Cart");

    // =================Product Related Query========================
    app.get("/Products", async (req, res) => {
      const { search, filter, sort, page, size } = req.query;

      const filterObj = parseFilterParam(filter);
      if (filterObj === null) {
        return res.status(400).send({ error: "Invalid filter JSON payload" });
      }

      const query = buildProductQuery(search, filterObj);
      const sortQuery = buildSortSpec(sort);

      const { skip, limit } = parsePagination(page, size);

      try {
        const cursor = productCollection
          .find(query)
          .sort(sortQuery)
          .skip(skip)
          .limit(limit);
        const products = await cursor.toArray();

        const totalDocuments = await productCollection.countDocuments(query);

        res.send({ data: products, totalDocuments });
      } catch (error) {
        console.error("Error fetching products:", error);
        res.status(500).send({ error: "Failed to fetch products" });
      }
    });

    // Product Details
    app.get("/Product/:Id", async (req, res) => {
      const id = req.params.Id;
      if (!id) {
        return res.status(400).send({ error: "Product Id is required" });
      }
      try {
        const result = await productCollection.findOne({ Id: id });
        if (!result) {
          return res.status(404).send({ error: "Product not found" });
        }
        res.send(result);
      } catch (error) {
        console.error("Error fetching product details:", error);
        res.status(500).send({ error: "Failed to fetch product details" });
      }
    });

    // Recent publish products
    app.get("/Recent-products", async (req, res) => {
      try {
        const recentProducts = await productCollection
          .find({})
          .sort({ CreationDate: -1 })
          .limit(4)
          .toArray();

        res.send(recentProducts);
      } catch (error) {
        console.error("Error fetching recent products:", error);
        res.status(500).send("Server error");
      }
    });

    // Trending Product
    app.get("/Trending-products", async (req, res) => {
      try {
        const trendingProducts = await productCollection
          .find({})
          .sort({ Ratings: -1 })
          .limit(4)
          .toArray();

        res.send(trendingProducts);
      } catch (error) {
        console.error("Error fetching trending products:", error);
        res.status(500).send("Server error");
      }
    });

    // Cart items lookup API
    app.get("/Cart-product/:email", async (req, res) => {
      const { email } = req.params;
      if (!email) {
        return res.status(400).send({ error: "User email is required" });
      }
      try {
        const result = await addCartCollection
          .find({ userEmail: email })
          .toArray();
        res.send(result);
      } catch (error) {
        console.error("Error fetching cart items:", error);
        res.status(500).send({ error: "Failed to fetch cart items" });
      }
    });

    // =============Post related API========================
    app.post("/add-cart", async (req, res) => {
      const info = req.body;
      if (!info || !info.userEmail || !info.Product) {
        return res.status(400).send({ error: "userEmail and Product fields are required" });
      }
      try {
        const result = await addCartCollection.insertOne(info);
        res.send(result);
      } catch (error) {
        console.error("Error adding to cart:", error);
        res.status(500).send({ error: "Failed to save cart item" });
      }
    });
    app.delete("/Cart-product/:id", async (req, res) => {
      const { id } = req.params;
      if (!ObjectId.isValid(id)) {
        return res.status(400).send({ error: "Invalid cart item id" });
      }
      try {
        const result = await addCartCollection.deleteOne({ _id: new ObjectId(id) });
        res.send(result);
      } catch (error) {
        console.error("Error deleting cart item:", error);
        res.status(500).send({ error: "Failed to remove cart item" });
      }
    });
    app.get("/ProductsCount", async (req, res) => {
      try {
        const count = await productCollection.estimatedDocumentCount();
        res.send({ count });
      } catch (error) {
        res.status(500).send({ error: "Failed to count products" });
      }
    });
  } finally {
    // Ensures that the client will close when you finish/error
    // await client.close();
  }

  app.get("/health", (req, res) => {
    res.send({ status: "ok", service: "e-buy-server" });
  });

  app.get("/", async (req, res) => {
    res.send("e-Buy server is running");
  });

  app.listen(port, () => {
    console.log("e-Buy Server Running in the port:", port);
  });
}
run().catch(console.dir);
