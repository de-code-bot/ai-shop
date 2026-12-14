import { useEffect, useState } from "react";
import Cart from "./Cart.jsx";

async function parseQuery(text) {
  const res = await fetch("/api/ask", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  });
  if (!res.ok) throw new Error(`AI request failed: ${res.status}`);
  return res.json();
}

function loadCart() {
  try {
    return JSON.parse(localStorage.getItem("cart")) ?? {};
  } catch {
    return {};
  }
}

const EXAMPLES = ["laptops under 1500", "a perfume below 100", "phones under 500"];

const label = (c) => c.replaceAll("-", " ");

export default function App() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [maxPrice, setMaxPrice] = useState(null);
  const [request, setRequest] = useState("");
  const [thinking, setThinking] = useState(false);
  const [aiError, setAiError] = useState("");
  const [sort, setSort] = useState("");
  const [cart, setCart] = useState(loadCart); // { productId: quantity }
  const [cartOpen, setCartOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem("cart", JSON.stringify(cart));
    } catch {
      // storage unavailable: the cart still works until refresh
    }
  }, [cart]);

  function changeQty(id, step) {
    setCart((old) => {
      const next = { ...old, [id]: Math.min((old[id] ?? 0) + step, 99) };
      if (next[id] <= 0) delete next[id];
      return next;
    });
  }

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch("/api/products");
        if (!res.ok) throw new Error();
        const data = await res.json();
        setProducts(data);
      } catch {
        setError("Could not load products. Is the server running?");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const categories = [...new Set(products.map((p) => p.category))];

  const results = products
    .filter(
      (p) =>
        p.title.toLowerCase().includes(search.toLowerCase()) &&
        (!category || p.category === category) &&
        (maxPrice === null || p.price <= maxPrice)
    )
    .sort((a, b) => {
      if (sort === "low") return a.price - b.price;
      if (sort === "high") return b.price - a.price;
      if (sort === "rating") return b.rating - a.rating;
      return 0;
    });

  const cartItems = products
    .filter((p) => cart[p.id])
    .map((p) => ({ ...p, qty: cart[p.id] }));
  const cartCount = cartItems.reduce((sum, i) => sum + i.qty, 0);

  async function ask(text) {
    if (!text.trim() || thinking) return;
    setRequest(text);
    setThinking(true);
    setAiError("");
    try {
      const filters = await parseQuery(text);
      if (!filters.category && !filters.maxPrice) {
        setAiError("I couldn't find a category or price in that. Try rephrasing.");
        return;
      }
      setSearch("");
      setCategory(filters.category ?? "");
      setMaxPrice(filters.maxPrice);
    } catch (err) {
      console.error(err);
      setAiError("AI search is unavailable. Use the filters below.");
    } finally {
      setThinking(false);
    }
  }

  function handleAsk(e) {
    e.preventDefault();
    ask(request);
  }

  function clearAll() {
    setSearch("");
    setCategory("");
    setMaxPrice(null);
    setRequest("");
    setAiError("");
    setSort("");
  }

  if (error) return <p className="status">{error}</p>;

  return (
    <>
      <header className="hero">
        <div className="topbar">
          <p className="brand">Smart Shop</p>
          <button onClick={() => setCartOpen(true)}>Cart ({cartCount})</button>
        </div>
        <h1>
          Just say what <em>you want.</em>
        </h1>
        <form className="ask" onSubmit={handleAsk}>
          <input
            aria-label="Describe what you want"
            value={request}
            onChange={(e) => setRequest(e.target.value)}
            placeholder="Try: laptops under 1500"
          />
          <button disabled={thinking || loading}>
            {thinking ? "Thinking..." : "Ask AI"}
          </button>
        </form>
        <div className="examples">
          {EXAMPLES.map((text) => (
            <button key={text} type="button" disabled={thinking || loading} onClick={() => ask(text)}>
              {text}
            </button>
          ))}
        </div>
        <p className="notice" role="status">{aiError}</p>
      </header>

      <main>
        <nav className="pills" aria-label="Categories">
          {["", ...categories].map((c) => (
            <button
              key={c}
              className={c === category ? "active" : ""}
              onClick={() => setCategory(c)}
            >
              {c ? label(c) : "everything"}
            </button>
          ))}
        </nav>

        <div className="toolbar">
          <input
            aria-label="Search by name"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name"
          />
          <select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="">Featured</option>
            <option value="low">Price: low to high</option>
            <option value="high">Price: high to low</option>
            <option value="rating">Top rated</option>
          </select>
          <button type="button" onClick={clearAll}>Reset</button>
        </div>

        <p className="count">
          {loading ? "Loading products..." : `${results.length} products`}
          {category && <span>{label(category)}</span>}
          {maxPrice !== null && <span>under ${maxPrice}</span>}
        </p>

        <div className="grid">
          {loading &&
            Array.from({ length: 8 }, (_, i) => <div key={i} className="skeleton" />)}
          {results.map((p) => (
            <article key={p.id}>
              <div className="photo">
                <img src={p.thumbnail} alt="" loading="lazy" />
              </div>
              <p className="meta">
                {label(p.category)} <span>★ {p.rating.toFixed(1)}</span>
              </p>
              <h3>{p.title}</h3>
              <p className="price">${p.price.toFixed(2)}</p>
              <button className="add" onClick={() => changeQty(p.id, 1)}>
                {cart[p.id] ? `In cart (${cart[p.id]}) +` : "Add to cart"}
              </button>
            </article>
          ))}
        </div>

        {!loading && results.length === 0 && (
          <p className="status">Nothing matches. Press Reset to start again.</p>
        )}
      </main>

      {cartOpen && (
        <Cart
          items={cartItems}
          onChange={changeQty}
          onClear={() => setCart({})}
          onClose={() => setCartOpen(false)}
        />
      )}
    </>
  );
}