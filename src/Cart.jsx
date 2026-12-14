import { useState } from "react";

export default function Cart({ items, onChange, onClear, onClose }) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const total = items.reduce((sum, i) => sum + i.price * i.qty, 0);

  async function checkout() {
    setBusy(true);
    setMessage("");
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: items.map(({ id, qty }) => ({ id, qty })) }),
      });
      if (!res.ok) throw new Error();
      const order = await res.json();
      setMessage(`Demo order ${order.orderId} placed: $${order.total.toFixed(2)}`);
      onClear();
    } catch {
      setMessage("Checkout failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="overlay" onClick={onClose}>
      <aside className="cart" aria-label="Cart" onClick={(e) => e.stopPropagation()}>
        <div className="row">
          <h2>Your cart</h2>
          <button onClick={onClose}>Close</button>
        </div>

        {items.length === 0 && !message && <p>Your cart is empty.</p>}

        {items.map((i) => (
          <div className="row item" key={i.id}>
            <img src={i.thumbnail} alt="" />
            <div className="name">
              {i.title}
              <br />
              <strong>${(i.price * i.qty).toFixed(2)}</strong>
            </div>
            <button aria-label={`Remove one ${i.title}`} onClick={() => onChange(i.id, -1)}>-</button>
            <span>{i.qty}</span>
            <button aria-label={`Add one ${i.title}`} onClick={() => onChange(i.id, 1)}>+</button>
          </div>
        ))}

        {items.length > 0 && (
          <button className="checkout" disabled={busy} onClick={checkout}>
            {busy ? "Placing order..." : `Checkout $${total.toFixed(2)}`}
          </button>
        )}
        <p role="status">{message}</p>
      </aside>
    </div>
  );
}