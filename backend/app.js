// backend/app.js
const express = require("express");
const bodyParser = require("body-parser");
const session = require("express-session");
const bcrypt = require("bcrypt");
const cors = require("cors");
const { Pool } = require("pg");

const app = express();
const port = 4000;

/* ================================
   DATABASE CONNECTION
================================ */
const pool = new Pool({
  user: "postgres",
  host: "localhost",
  database: "lab6",
  password: "1234",
  port: 5432,
});

/* ================================
   MIDDLEWARE
================================ */
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.json());

app.use(
  cors({
    origin: ["http://localhost:8081", "http://localhost:3000"],
    credentials: true,
  })
);

app.use(
  session({
    secret: "lab6_secret_key",
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      maxAge: 1000 * 60 * 60 * 24,
    },
  })
);

/* ================================
   AUTH MIDDLEWARE
================================ */
function isAuthenticated(req, res, next) {
  if (req.session.userId) return next();
  return res.status(401).json({ message: "Unauthorized" });
}

/* ================================
   AUTH ROUTES
================================ */

app.post("/signup", async (req, res) => {
  const { username, email, password } = req.body;

  try {
    const existing = await pool.query(
      "SELECT * FROM users WHERE email = $1",
      [email]
    );

    if (existing.rows.length > 0) {
      return res.status(400).json({ message: "Email already registered" });
    }

    const hashed = await bcrypt.hash(password, 10);

    const result = await pool.query(
      "INSERT INTO users (username, email, password_hash) VALUES ($1, $2, $3) RETURNING user_id, username",
      [username, email, hashed]
    );

    req.session.userId = result.rows[0].user_id;
    req.session.username = result.rows[0].username;

    res.status(201).json({ message: "Signup successful" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Signup failed" });
  }
});

app.post("/login", async (req, res) => {
  const { email, password } = req.body;

  try {
    const result = await pool.query(
      "SELECT * FROM users WHERE email = $1",
      [email]
    );

    const user = result.rows[0];

    if (!user) {
      return res.status(400).json({ message: "Invalid credentials" });
    }

    const match = await bcrypt.compare(password, user.password_hash);

    if (!match) {
      return res.status(400).json({ message: "Invalid credentials" });
    }

    req.session.userId = user.user_id;
    req.session.username = user.username;

    res.json({ message: "Login successful" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Login failed" });
  }
});

app.get("/isLoggedIn", (req, res) => {
  if (req.session.userId) {
    return res.json({
      message: "Logged in",
      username: req.session.username,
    });
  }
  res.status(401).json({ message: "Not logged in" });
});

app.post("/logout", (req, res) => {
  req.session.destroy(() => {
    res.clearCookie("connect.sid");
    res.json({ message: "Logged out" });
  });
});

/* ================================
   PRODUCTS
================================ */

app.get("/list-products", isAuthenticated, async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM products ORDER BY product_id");

    res.json({
      message: "Products fetched",
      products: result.rows,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error fetching products" });
  }
});

/* ================================
   CART ROUTES
   - add-to-cart: quantity is delta (how many to add). default 1.
   - update-cart: sets absolute quantity (enforced against stock).
   - remove-from-cart: removes product from cart.
================================ */

app.get("/display-cart", isAuthenticated, async (req, res) => {
  try {
    const result = await pool.query(
      `
      SELECT 
        c.item_id AS product_id,
        p.name,
        c.quantity,
        p.price,
        p.stock_quantity,
        (c.quantity * p.price) AS total_price
      FROM cart c
      JOIN products p ON c.item_id = p.product_id
      WHERE c.user_id = $1
      ORDER BY p.product_id
      `,
      [req.session.userId]
    );

    const totalPrice = result.rows.reduce(
      (sum, item) => sum + Number(item.total_price || 0),
      0
    );

    res.json({
      cart: result.rows,
      totalPrice,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error fetching cart" });
  }
});

// add-to-cart: quantity is delta (number to add). default 1.
app.post("/add-to-cart", isAuthenticated, async (req, res) => {
  const { product_id } = req.body;
  const delta = Number(req.body.quantity) || 1;
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const prodRes = await client.query(
      "SELECT stock_quantity FROM products WHERE product_id = $1 FOR UPDATE",
      [product_id]
    );
    if (prodRes.rowCount === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: "Product not found" });
    }
    const stock = Number(prodRes.rows[0].stock_quantity);

    const cartRes = await client.query(
      "SELECT quantity FROM cart WHERE user_id = $1 AND item_id = $2 FOR UPDATE",
      [req.session.userId, product_id]
    );

    const existingQty = cartRes.rowCount > 0 ? Number(cartRes.rows[0].quantity) : 0;
    const newQty = existingQty + delta;

    if (newQty > stock) {
      await client.query("ROLLBACK");
      return res
        .status(400)
        .json({ message: `Stock is ${stock}. Cannot add more.` });
    }

    if (existingQty > 0) {
      await client.query(
        "UPDATE cart SET quantity = $1 WHERE user_id = $2 AND item_id = $3",
        [newQty, req.session.userId, product_id]
      );
    } else {
      await client.query(
        "INSERT INTO cart (user_id, item_id, quantity) VALUES ($1, $2, $3)",
        [req.session.userId, product_id, newQty]
      );
    }

    await client.query("COMMIT");

    res.json({ message: "Added to cart", quantity: newQty });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error(err);
    res.status(500).json({ message: "Add to cart failed" });
  } finally {
    client.release();
  }
});

// update-cart: set absolute quantity (enforces stock)
app.post("/update-cart", isAuthenticated, async (req, res) => {
  const { product_id, quantity } = req.body;
  const qty = Number(quantity);
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const prodRes = await client.query(
      "SELECT stock_quantity FROM products WHERE product_id = $1 FOR UPDATE",
      [product_id]
    );
    if (prodRes.rowCount === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: "Product not found" });
    }
    const stock = Number(prodRes.rows[0].stock_quantity);

    if (qty > stock) {
      await client.query("ROLLBACK");
      return res
        .status(400)
        .json({ message: `Stock is ${stock}. Cannot add more.` });
    }

    if (qty <= 0) {
      await client.query(
        "DELETE FROM cart WHERE user_id = $1 AND item_id = $2",
        [req.session.userId, product_id]
      );
    } else {
      // ensure cart row exists or update it
      const existing = await client.query(
        "SELECT * FROM cart WHERE user_id = $1 AND item_id = $2",
        [req.session.userId, product_id]
      );

      if (existing.rowCount > 0) {
        await client.query(
          "UPDATE cart SET quantity = $1 WHERE user_id = $2 AND item_id = $3",
          [qty, req.session.userId, product_id]
        );
      } else {
        await client.query(
          "INSERT INTO cart (user_id, item_id, quantity) VALUES ($1, $2, $3)",
          [req.session.userId, product_id, qty]
        );
      }
    }

    await client.query("COMMIT");

    res.json({ message: "Cart updated" });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error(err);
    res.status(500).json({ message: "Update failed" });
  } finally {
    client.release();
  }
});

app.post("/remove-from-cart", isAuthenticated, async (req, res) => {
  const { product_id } = req.body;

  try {
    await pool.query(
      "DELETE FROM cart WHERE user_id = $1 AND item_id = $2",
      [req.session.userId, product_id]
    );

    res.json({ message: "Removed from cart" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Remove failed" });
  }
});

/* ================================
   PLACE ORDER
   Creates an order, deducts stock, inserts items and address,
   clears cart. All inside a transaction.
================================ */
app.post("/place-order", isAuthenticated, async (req, res) => {
  const address = req.body.address;
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const cartRes = await client.query(
      `SELECT c.item_id AS product_id, c.quantity, p.price, p.stock_quantity, p.name
       FROM cart c
       JOIN products p ON c.item_id = p.product_id
       WHERE c.user_id = $1
       FOR UPDATE`,
      [req.session.userId]
    );

    if (cartRes.rowCount === 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({ message: "Cart is empty" });
    }

    // Check stock availability
    for (const row of cartRes.rows) {
      if (Number(row.quantity) > Number(row.stock_quantity)) {
        await client.query("ROLLBACK");
        return res.status(400).json({
          message: `Insufficient stock for ${row.name}. Available: ${row.stock_quantity}`,
        });
      }
    }

    const totalAmount = cartRes.rows.reduce(
      (sum, it) => sum + Number(it.quantity) * Number(it.price),
      0
    );

    const orderResult = await client.query(
      "INSERT INTO orders (user_id, order_date, total_amount) VALUES ($1, $2, $3) RETURNING order_id",
      [req.session.userId, new Date(), totalAmount]
    );
    const orderId = orderResult.rows[0].order_id;

    for (const row of cartRes.rows) {
      await client.query(
        "INSERT INTO orderitems (order_id, product_id, quantity, price) VALUES ($1, $2, $3, $4)",
        [orderId, row.product_id, row.quantity, row.price]
      );

      await client.query(
        "UPDATE products SET stock_quantity = stock_quantity - $1 WHERE product_id = $2",
        [row.quantity, row.product_id]
      );
    }

    // Save shipping address (if provided)
    if (address) {
      await client.query(
        "INSERT INTO orderaddress (order_id, street, city, state, pincode) VALUES ($1, $2, $3, $4, $5)",
        [orderId, address.street, address.city, address.state, address.pincode]
      );
    }

    // Clear cart
    await client.query("DELETE FROM cart WHERE user_id = $1", [req.session.userId]);

    await client.query("COMMIT");

    res.json({ message: "Order placed successfully", orderId });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error(err);
    res.status(500).json({ message: "Error placing order" });
  } finally {
    client.release();
  }
});

/* ================================
   START SERVER
================================ */

app.listen(port, "0.0.0.0", () => {
  console.log("=================================");
  console.log("Server running successfully 🚀");
  console.log(`Local: http://localhost:${port}`);
  console.log("=================================");
});