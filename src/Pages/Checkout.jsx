import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import "./Checkout.css";

import API_URL, { bypassHeaders } from "../apiConfig";

const Checkout = () => {
  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem("user") || "null");
  const userId = user?.id || user?.user_id;
  const [form, setForm] = useState({
    customer_name: user?.name || "",
    email: user?.email || "",
    phone: "",
    address: "",
    city: "",
    state: "",
    pincode: "",
    payment_method: "Cash on delivery",
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [order, setOrder] = useState(null);
  const [cartItems, setCartItems] = useState([]);
  const [cartLoaded, setCartLoaded] = useState(false);
  const [sendWhatsappReceipt, setSendWhatsappReceipt] = useState(false);

  useEffect(() => {
    if (!userId) return;

    const fetchProfile = async () => {
      try {
        const response = await fetch(`${API_URL}/api/auth/profile/${userId}`, {
          headers: { ...bypassHeaders },
        });
        const data = await response.json();
        if (!response.ok || !data.user) return;

        const profile = data.user;
        setForm((previousForm) => ({
          ...previousForm,
          customer_name: profile.name || previousForm.customer_name,
          email: profile.email || previousForm.email,
          phone: profile.phone || "",
          address: profile.address || "",
          city: profile.city || "",
          state: profile.state || "",
          pincode: profile.pincode || "",
        }));
        const currentUser = JSON.parse(localStorage.getItem("user") || "null");
        localStorage.setItem("user", JSON.stringify({ ...currentUser, ...profile }));
      } catch (profileError) {
        console.error("Checkout profile fetch error:", profileError);
      }
    };

    const fetchCart = async () => {
      try {
        const response = await fetch(`${API_URL}/api/cart?user_id=${userId}`, {
          headers: { ...bypassHeaders },
        });
        const data = await response.json();
        if (response.ok) {
          setCartItems(Array.isArray(data.cart) ? data.cart : []);
        }
      } catch (cartError) {
        console.error("Checkout cart fetch error:", cartError);
      } finally {
        setCartLoaded(true);
      }
    };

    fetchProfile();
    fetchCart();
  }, [userId]);

  const handleChange = (event) => {
    setForm({ ...form, [event.target.name]: event.target.value });
  };

  const placeOrder = async (event) => {
    event.preventDefault();

    if (cartItems.length === 0) {
      setError("Your cart is empty. Add at least one item before checkout.");
      return;
    }

    setSubmitting(true);
    setError("");

    try {
      const response = await fetch(`${API_URL}/api/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          user_id: userId,
          send_whatsapp_receipt: sendWhatsappReceipt,
        }),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to place order");
      }

      setOrder({
        ...data.order,
        whatsapp_requested: data.whatsapp_requested === true,
        whatsapp_sent: data.whatsapp_sent === true,
        whatsapp_message: data.whatsapp_message || "",
      });
      window.dispatchEvent(new Event("cartUpdated"));
    } catch (requestError) {
      setError(requestError.message || "Unable to place order");
    } finally {
      setSubmitting(false);
    }
  };

  if (!userId) {
    return (
      <main className="checkout-page checkout-message-page">
        <div className="checkout-message">
          <h1>Sign in before checkout</h1>
          <Link className="checkout-button" to="/login">Sign in</Link>
        </div>
      </main>
    );
  }

  if (order) {
    return (
      <main className="checkout-page checkout-message-page">
        <div className="checkout-message">
          <p className="checkout-eyebrow">ORDER CONFIRMED</p>
          <h1>Thank you for your order.</h1>
          <p>Your order #{order.id} has been placed successfully.</p>
          {order.whatsapp_requested && (
            <p className={order.whatsapp_sent ? "whatsapp-receipt-sent" : "whatsapp-receipt-error"} role="status">
              {order.whatsapp_message}
            </p>
          )}
          <button className="checkout-button" onClick={() => navigate("/")}>Continue shopping</button>
        </div>
      </main>
    );
  }

  if (userId && cartLoaded && cartItems.length === 0) {
    return (
      <main className="checkout-page checkout-message-page">
        <div className="checkout-message">
          <p className="checkout-eyebrow">CART EMPTY</p>
          <h1>Add items before checkout</h1>
          <Link className="checkout-button" to="/cart">Back to cart</Link>
        </div>
      </main>
    );
  }

  return (
    <main className="checkout-page">
      <div className="checkout-container">
        <div className="checkout-heading">
          <p className="checkout-eyebrow">SECURE CHECKOUT</p>
          <h1>Complete your order</h1>
        </div>

        <form className="checkout-layout" onSubmit={placeOrder}>
          <section className="checkout-form-section">
            <h2>Delivery details</h2>
            <div className="checkout-fields">
              {[
                ["customer_name", "Full name", "text"],
                ["email", "Email address", "email"],
                ["phone", "Phone number", "tel"],
                ["address", "Street address", "text"],
                ["city", "City", "text"],
                ["state", "State", "text"],
                ["pincode", "PIN code", "text"],
              ].map(([name, label, type]) => (
                <label className={name === "address" ? "field-wide" : ""} key={name}>
                  {label}
                  <input name={name} type={type} value={form[name]} onChange={handleChange} required />
                </label>
              ))}
            </div>
            <label className="whatsapp-opt-in">
              <input
                type="checkbox"
                checked={sendWhatsappReceipt}
                onChange={(event) => setSendWhatsappReceipt(event.target.checked)}
              />
              <span>I agree to receive my itemized order receipt on WhatsApp at the phone number above.</span>
            </label>
            <h2>Payment method</h2>
            <label className="payment-option">
              <input type="radio" name="payment_method" value="Cash on delivery" checked={form.payment_method === "Cash on delivery"} onChange={handleChange} />
              Cash on delivery
            </label>
            <label className="payment-option">
              <input type="radio" name="payment_method" value="Online payment" checked={form.payment_method === "Online payment"} onChange={handleChange} />
              Online payment <span>(payment gateway coming soon)</span>
            </label>
          </section>

          <aside className="checkout-summary">
            <h2>Ready to place it?</h2>
            <p>The items and quantities in your cart will be included in this order.</p>
            {error && <div className="checkout-error">{error}</div>}
            <button className="checkout-button" type="submit" disabled={submitting}>
              {submitting ? "Placing order..." : "Place order"}
            </button>
            <Link className="back-to-cart" to="/cart">Back to cart</Link>
          </aside>
        </form>
      </div>
    </main>
  );
};

export default Checkout;