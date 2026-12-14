import React from "react";
import { App as CapacitorApp } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from "react-router-dom";

import Navbar from "./Components/Navbar/Navbar";
// import Footer from "./Components/Footer/Footer";

import Home from "./Pages/Home";
import About from "./Pages/About";
import Shop from "./Pages/Shop";
import LoginSignup from "./Pages/LoginSignup";
import Profile from "./Pages/Profile/Profile";
import Cart from "./Pages/Cart";
import Checkout from "./Pages/Checkout";
import Contact from "./Pages/Contact";
import FestivalCalendar from "./Components/FestivalCalendar/FestivalCalendar";
import PoojaGuideLibrary from "./Components/PoojaGuide/PoojaGuideLibrary";
import Menu from "./Pages/Menu";
import Wishlist from "./Pages/Wishlist";
import Idols from "./Pages/Idols";
import Diyas from "./Pages/Diyas";
import Incense from "./Pages/Incense";
import ProductDetail from "./Pages/ProductDetail";
import Temples from "./Pages/Temples";

import AdminLayout from "./Components/Admin/AdminLayout/AdminLayout";
import Dashboard from "./Components/Admin/Dashboard/Dashboard";
import Products from "./Components/Admin/Products/Products";
import AddProduct from "./Components/Admin/AddProduct/AddProduct";
import EditProduct from "./Components/Admin/EditProduct/EditProduct";
import Orders from "./Components/Admin/Orders/Orders";
import OrderItems from "./Components/Admin/Orders/OrderItems";
import Categories from "./Components/Admin/Categories/Categories";
import Customers from "./Components/Admin/Customers/Customers";
import Admins from "./Components/Admin/Admins/Admins";
import AdminProfile from "./Components/Admin/AdminProfile/AdminProfile";
import Settings from "./Components/Admin/Settings/Settings";
import AdminTemples from "./Components/Admin/Temples/Temples";

import "./App.css";
import { CartProvider } from "./Context/CartContext";
import BottomNav from "./Components/BottomNav/BottomNav";
import ScrollToTopButton from "./Components/ScrollToTopButton/ScrollToTopButton";
import Chatbot from "./Components/Chatbot/Chatbot";

function AdminRoute() {
  let user = null;

  try {
    user = JSON.parse(localStorage.getItem("user"));
  } catch (error) {
    user = null;
  }

  return ["admin", "super_admin"].includes(user?.role)
    ? <AdminLayout />
    : <Navigate to="/login" replace />;
}

function ScrollToTop() {
  const { pathname } = useLocation();

  React.useEffect(() => {
    window.scrollTo({
      top: 0,
      left: 0,
      behavior: "auto",
    });
  }, [pathname]);

  return null;
}

function NativeBackButtonHandler() {
  const location = useLocation();
  const navigate = useNavigate();
  const currentPath = React.useRef(location.pathname);
  currentPath.current = location.pathname;

  React.useEffect(() => {
    if (!Capacitor.isNativePlatform()) return undefined;

    let isMounted = true;
    let backButtonListener;

    CapacitorApp.addListener("backButton", () => {
      const historyIndex = window.history.state?.idx ?? 0;

      if (historyIndex > 0) {
        navigate(-1);
      } else if (currentPath.current !== "/") {
        navigate("/", { replace: true });
      } else {
        CapacitorApp.exitApp().catch((error) => {
          console.error("Unable to exit the app:", error);
        });
      }
    })
      .then((listener) => {
        if (isMounted) {
          backButtonListener = listener;
        } else {
          listener.remove();
        }
      })
      .catch((error) => {
        console.error("Unable to register Android back button handler:", error);
      });

    return () => {
      isMounted = false;
      backButtonListener?.remove();
    };
  }, [navigate]);

  return null;
}

function App() {
  const [user, setUser] = React.useState(() => JSON.parse(localStorage.getItem("user")));

  React.useEffect(() => {
    const handleProfileUpdate = () => {
      setUser(JSON.parse(localStorage.getItem("user")));
    };
    window.addEventListener("profileUpdated", handleProfileUpdate);
    return () => window.removeEventListener("profileUpdated", handleProfileUpdate);
  }, []);

  return (
    <BrowserRouter>
      <ScrollToTop />
      <NativeBackButtonHandler />
      <CartProvider>

      <Routes>

        {/* =========================
            CUSTOMER WEBSITE
        ========================== */}

        <Route
          path="/"
          element={
            user ? (
              <>
                <Navbar />
                <Home />
              </>
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />

        <Route
          path="/calendar"
          element={
            <>
              <Navbar />
              <FestivalCalendar />
            </>
          }
        />

        <Route
          path="/temples"
          element={
            <>
              <Navbar />
              <Temples />
            </>
          }
        />

        <Route
          path="/pooja-guide"
          element={
            <>
              <Navbar />
              <PoojaGuideLibrary />
            </>
          }
        />

        <Route
          path="/about"
          element={
            <>
              <Navbar />
              <About />
            </>
          }
        />

        <Route
          path="/contact"
          element={
            <>
              <Navbar />
              <Contact />
            </>
          }
        />

        <Route
          path="/shop"
          element={
            <>
              <Navbar />
              <Shop />
            </>
          }
        />

        <Route
          path="/product/:id"
          element={
            <>
              <Navbar />
              <ProductDetail />
            </>
          }
        />

        <Route
          path="/login"
          element={
            <>
              <LoginSignup />
            </>
          }
        />

        <Route
          path="/profile"
          element={
            <>
              <Navbar />
              <Profile />
            </>
          }
        />

        <Route
          path="/cart"
          element={
            <>
              <Navbar />
              <Cart />
            </>
          }
        />

        <Route
          path="/checkout"
          element={
            <>
              <Navbar />
              <Checkout />
            </>
          }
        />

        <Route
          path="/menu"
          element={
            <>
              <Navbar />
              <Menu />
            </>
          }
        />

        <Route
          path="/wishlist"
          element={
            <>
              <Navbar />
              <Wishlist />
            </>
          }
        />

        <Route
          path="/idols"
          element={
            <>
              <Navbar />
              <Idols />
            </>
          }
        />

        <Route
          path="/diyas"
          element={
            <>
              <Navbar />
              <Diyas />
            </>
          }
        />

        <Route
          path="/incense"
          element={
            <>
              <Navbar />
              <Incense />
            </>
          }
        />

        <Route
          path="/admin"
          element={<AdminRoute />}
        >
          <Route index element={<Dashboard />} />
          <Route path="products" element={<Products />} />
          <Route path="products/add" element={<AddProduct />} />
          <Route path="products/edit/:id" element={<EditProduct />} />
          <Route path="orders" element={<Orders />} />
          <Route path="order-items" element={<OrderItems />} />
          <Route path="categories" element={<Categories />} />
          <Route path="temples" element={<AdminTemples />} />
          <Route path="customers" element={<Customers />} />
          <Route path="admins" element={<Admins />} />
          <Route path="profile" element={<AdminProfile />} />
          <Route path="settings" element={<Settings />} />
        </Route>

      </Routes>
      {user && <BottomNav />}
      <ScrollToTopButton />
      {user && <Chatbot />}
      </CartProvider>

    </BrowserRouter>
  );
}

export default App;