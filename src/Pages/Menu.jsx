import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import "./Menu.css";
import LogoutPopup from "../Components/LogoutPopup/LogoutPopup";
import LanguageSwitcher from "../Components/LanguageSwitcher/LanguageSwitcher";
import { shopCategories, shopNavigationGroups } from "../data/shopNavigation";

const Menu = () => {
  const navigate = useNavigate();
  const [showLogoutPopup, setShowLogoutPopup] = useState(false);
  const [expandedGroup, setExpandedGroup] = useState(shopNavigationGroups[0].id);
  const [showShopCategories, setShowShopCategories] = useState(false);

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    window.dispatchEvent(new Event("profileUpdated"));
    navigate("/");
  };

  return (
    <div className="mobile-menu-page">
      <h2>Menu</h2>
      <section className="menu-shop-section" aria-label="Shop categories">
        <button
          type="button"
          className="menu-shop-toggle"
          aria-expanded={showShopCategories}
          onClick={() => setShowShopCategories((expanded) => !expanded)}
        >
          <span>Shop</span>
          <span className={`menu-category-chevron ${showShopCategories ? "expanded" : ""}`} aria-hidden="true">›</span>
        </button>
        {showShopCategories && (
          <div className="menu-category-children">
            <Link to="/shop">Shop All<span aria-hidden="true">›</span></Link>
            {shopCategories.map((category) => (
              <Link
                key={category.value}
                to={`/shop?category=${encodeURIComponent(category.value)}`}
              >
                {category.label}<span aria-hidden="true">›</span>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="menu-shop-section" aria-label="Pooja Kit categories">
        <h3>Pooja Kit</h3>
        <Link to="/shop" className="menu-shop-all">Shop all products <span aria-hidden="true">›</span></Link>
        <div className="menu-category-list">
          {shopNavigationGroups.map((group) => {
            const expanded = expandedGroup === group.id;

            return (
              <div className="menu-category-group" key={group.id}>
                <button
                  type="button"
                  className="menu-category-trigger"
                  aria-expanded={expanded}
                  onClick={() => setExpandedGroup(expanded ? "" : group.id)}
                >
                  {group.label}
                  <span className={`menu-category-chevron ${expanded ? "expanded" : ""}`} aria-hidden="true">›</span>
                </button>
                {expanded && (
                  <div className="menu-category-children">
                    {group.categories.map((category) => (
                      <Link
                        key={category.value}
                        to={`/shop?category=${encodeURIComponent(category.value)}`}
                      >
                        {category.label}<span aria-hidden="true">›</span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <h3 className="menu-more-heading">More</h3>
      <div className="menu-grid">
        <Link to="/temples" className="menu-card">Temples</Link>
        <Link to="/wishlist" className="menu-card">Liked Products</Link>
        <Link to="/about" className="menu-card">About Us</Link>
        <Link to="/contact" className="menu-card">Contact</Link>
        <Link to="/profile" className="menu-card">My Profile</Link>
        <Link to="/cart" className="menu-card">My Cart</Link>
        <div className="menu-card logout-card" onClick={() => setShowLogoutPopup(true)}>Logout</div>
      </div>

      <LanguageSwitcher />

      {showLogoutPopup && (
        <LogoutPopup
          onCancel={() => setShowLogoutPopup(false)}
          onConfirm={() => {
            setShowLogoutPopup(false);
            handleLogout();
          }}
        />
      )}
    </div>
  );
};

export default Menu;
