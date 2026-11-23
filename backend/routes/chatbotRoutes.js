const express = require("express");
const db = require("../db");

const router = express.Router();

const findProducts = (search) => new Promise((resolve, reject) => {
  if (!search) {
    db.query(
      "SELECT id, name, category, price, stock FROM products WHERE stock > 0 ORDER BY featured DESC, created_at DESC LIMIT 5",
      (error, rows) => error ? reject(error) : resolve(rows)
    );
    return;
  }

  const terms = search
    .toLowerCase()
    .replace(/[^\w\s]/g, " ")
    .split(/\s+/)
    .filter((term) => term.length > 2)
    .slice(0, 4);

  if (terms.length === 0) {
    resolve([]);
    return;
  }

  const conditions = terms.map(() => "(LOWER(name) LIKE ? OR LOWER(category) LIKE ? OR LOWER(description) LIKE ?)").join(" OR ");
  const values = terms.flatMap((term) => [`%${term}%`, `%${term}%`, `%${term}%`]);
  db.query(
    `SELECT id, name, category, price, stock FROM products WHERE stock > 0 AND (${conditions}) ORDER BY featured DESC, created_at DESC LIMIT 5`,
    values,
    (error, rows) => error ? reject(error) : resolve(rows)
  );
});

router.post("/", async (req, res) => {
  const message = String(req.body?.message || "").trim();
  if (!message) {
    return res.status(400).json({ message: "Please enter a message." });
  }

  const normalized = message.toLowerCase();

  try {
    if (/^(hi|hello|hey|namaste|vanakkam)\b/.test(normalized)) {
      return res.json({
        message: "Vanakkam! I can help you find pooja items, track orders, or explore the store.",
        suggestions: ["Find products", "Track my order", "View cart"],
      });
    }

    if (normalized.includes("track") || normalized.includes("order status")) {
      return res.json({
        message: "Open your profile to view order status and recent deliveries.",
        suggestions: ["Open my profile"],
        action: { label: "View orders", path: "/profile" },
      });
    }

    if (normalized.includes("cart") || normalized.includes("basket")) {
      return res.json({
        message: "You can review or update everything in your cart before checkout.",
        action: { label: "Open cart", path: "/cart" },
      });
    }

    if (normalized.includes("checkout")) {
      return res.json({
        message: "Use checkout when your cart is ready. You can review delivery details there.",
        action: { label: "Go to checkout", path: "/checkout" },
      });
    }

    if (normalized.includes("calendar") || normalized.includes("festival")) {
      return res.json({
        message: "The festival calendar has upcoming festivals and auspicious days.",
        action: { label: "Open calendar", path: "/calendar" },
      });
    }

    if (normalized.includes("pooja guide") || normalized.includes("pooja")) {
      return res.json({
        message: "Visit the Pooja Guide for rituals, materials, and daily worship information.",
        action: { label: "Open Pooja Guide", path: "/pooja-guide" },
      });
    }

    if (normalized.includes("contact") || normalized.includes("support") || normalized.includes("help")) {
      return res.json({
        message: "Our support page is the best place to share a question or contact the store.",
        action: { label: "Contact support", path: "/contact" },
      });
    }

    const knownCategories = ["idol", "diya", "lamp", "incense", "agarbatti", "sambrani", "dhoop", "camphor"];
    let search = "";
    if (/shop|product|item|buy|find|show|search|recommend/.test(normalized)) {
      search = normalized
        .replace(/\b(shop|product|products|item|items|buy|find|show|search|recommend|me|some|please|a|an|the)\b/g, " ")
        .trim();
    } else {
      search = knownCategories.find((category) => normalized.includes(category)) || normalized;
    }

    const products = await findProducts(search);
    if (products.length > 0) {
      return res.json({
        message: "I found these products for you:",
        products: products.map((product) => ({
          id: product.id,
          name: product.name,
          category: product.category,
          price: Number(product.price),
          stock: product.stock,
        })),
        action: { label: "Browse all products", path: "/shop" },
      });
    }

    if (/shop|product|item|buy|find|show|search|recommend|idol|diya|incense/.test(normalized)) {
      return res.json({
        message: "I could not find a matching product. Browse the shop or try a name such as diya, idol, or incense.",
        action: { label: "Browse shop", path: "/shop" },
      });
    }

    return res.json({
      message: "I can help with product searches, the shop cart, orders, checkout, festival calendar, Pooja Guides, and support.",
      suggestions: ["Find an idol", "Find diya", "Track my order"],
    });
  } catch (error) {
    console.error("CHATBOT ERROR:", error);
    return res.status(500).json({ message: "The assistant is temporarily unavailable. Please try again." });
  }
});

module.exports = router;
