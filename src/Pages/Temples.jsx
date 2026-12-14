import React, { useEffect, useMemo, useState } from "react";
import API_URL, { bypassHeaders } from "../apiConfig";
import TempleHeroImage from "../Components/Assets/banner-bg.jpg";
import TemplePujaImage from "../Components/Assets/1.jpg";
import TempleRitualImage from "../Components/Assets/pooja.jpg";
import TempleIdolImage from "../Components/Assets/idols.jpeg";
import "./Temples.css";

const temples = [
  {
    id: "lalji",
    name: "Ambika Kalna Lalji Temple",
    location: "Kalna, Purba Bardhaman",
    deity: "Krishna",
    image: TempleHeroImage,
    description: "Discover the terracotta temple heritage and devotional traditions of Kalna.",
  },
  {
    id: "pratapeswar",
    name: "Ambika Kalna Pratapeswar Temple",
    location: "Kalna, Purba Bardhaman",
    deity: "Shiva",
    image: TemplePujaImage,
    description: "A historic Kalna landmark celebrated for its distinctive temple architecture.",
  },
  {
    id: "jodagya",
    name: "Shaktipith Jodagya Temple",
    location: "West Bengal",
    deity: "Devi",
    image: TempleRitualImage,
    description: "Explore a sacred place of worship and the traditions that surround it.",
  },
  {
    id: "rakhal-raja",
    name: "Gopalaspur Rakhal Raja Temple",
    location: "Gopalaspur, Purba Bardhaman",
    deity: "Krishna",
    image: TempleIdolImage,
    description: "A local devotional destination rooted in the spiritual heritage of Bengal.",
  },
  {
    id: "bishalakshi",
    name: "Basuli Bishalakshi Temple",
    location: "Birbhum, West Bengal",
    deity: "Devi",
    image: TempleHeroImage,
    description: "Visit a historic temple and discover the sacred stories of the Birbhum region.",
  },
];

const initialSuggestion = {
  fullName: "",
  phone: "",
  state: "",
  city: "",
  submitterType: "devotee",
  templeName: "",
  deity: "",
  templeAddress: "",
  details: "",
};

const indianStates = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh",
  "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka",
  "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram",
  "Nagaland", "Odisha", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu",
  "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal",
  "Andaman and Nicobar Islands", "Chandigarh", "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi", "Jammu and Kashmir", "Ladakh", "Lakshadweep", "Puducherry",
];

const Temples = () => {
  const [locationFilter, setLocationFilter] = useState("");
  const [deityFilter, setDeityFilter] = useState("");
  const [favorites, setFavorites] = useState([]);
  const [communityTemples, setCommunityTemples] = useState([]);
  const [isLoadingCommunityTemples, setIsLoadingCommunityTemples] = useState(true);
  const [communityTempleError, setCommunityTempleError] = useState("");
  const [isSuggestionOpen, setIsSuggestionOpen] = useState(false);
  const [suggestionStep, setSuggestionStep] = useState(1);
  const [suggestion, setSuggestion] = useState(initialSuggestion);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submitSuccess, setSubmitSuccess] = useState(false);

  useEffect(() => {
    let isActive = true;

    const loadCommunityTemples = async () => {
      try {
        const response = await fetch(`${API_URL}/api/temples`, {
          headers: { ...bypassHeaders },
        });
        const responseBody = await response.text();
        let data;

        try {
          data = responseBody ? JSON.parse(responseBody) : {};
        } catch {
          throw new Error(
            `Temple service returned an invalid response (HTTP ${response.status}).`
          );
        }

        if (!response.ok) {
          throw new Error(data.message || "Unable to load temple suggestions.");
        }

        if (!Array.isArray(data.temples)) {
          throw new Error("Temple service returned an invalid list.");
        }

        if (isActive) {
          setCommunityTemples(data.temples.map((temple) => ({
            ...temple,
            id: `community-${temple.id}`,
            location: [temple.city, temple.state].filter(Boolean).join(", "),
            deity: temple.deity || "Not specified",
            image: TempleHeroImage,
            description: temple.details || temple.address || "Community-suggested temple.",
            isSuggestion: true,
          })));
          setCommunityTempleError("");
        }
      } catch (error) {
        if (isActive) {
          console.error("Unable to load community temple suggestions:", error);
          setCommunityTempleError("Community temple suggestions are temporarily unavailable.");
        }
      } finally {
        if (isActive) {
          setIsLoadingCommunityTemples(false);
        }
      }
    };

    loadCommunityTemples();
    return () => {
      isActive = false;
    };
  }, []);

  useEffect(() => {
    if (!isSuggestionOpen) return undefined;

    const closeOnEscape = (event) => {
      if (event.key === "Escape" && !isSubmitting) {
        setIsSuggestionOpen(false);
      }
    };

    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [isSuggestionOpen, isSubmitting]);

  const allTemples = useMemo(() => [...communityTemples, ...temples], [communityTemples]);
  const deityOptions = useMemo(
    () => [...new Set(allTemples.map((temple) => temple.deity).filter(Boolean))]
      .sort((left, right) => left.localeCompare(right)),
    [allTemples]
  );

  const filteredTemples = useMemo(() => {
    const location = locationFilter.trim().toLowerCase();

    return allTemples.filter((temple) => (
      (!location || temple.location.toLowerCase().includes(location)) &&
      (!deityFilter || temple.deity === deityFilter)
    ));
  }, [allTemples, locationFilter, deityFilter]);

  const toggleFavorite = (templeId) => {
    setFavorites((current) => (
      current.includes(templeId)
        ? current.filter((id) => id !== templeId)
        : [...current, templeId]
    ));
  };

  const clearFilters = () => {
    setLocationFilter("");
    setDeityFilter("");
  };

  const exploreTemples = () => {
    document.getElementById("temple-directory")?.scrollIntoView({ behavior: "smooth" });
  };

  const closeSuggestion = () => {
    if (isSubmitting) return;
    setIsSuggestionOpen(false);
    setSuggestionStep(1);
    setSuggestion(initialSuggestion);
    setSubmitError("");
    setSubmitSuccess(false);
  };

  const updateSuggestion = (event) => {
    const { name, value } = event.target;
    setSuggestion((current) => ({ ...current, [name]: value }));
    setSubmitError("");
  };

  const handleSuggestionSubmit = async (event) => {
    event.preventDefault();

    if (suggestionStep === 1) {
      setSuggestionStep(2);
      return;
    }

    setIsSubmitting(true);
    setSubmitError("");

    try {
      const response = await fetch(`${API_URL}/api/temples`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...bypassHeaders },
        body: JSON.stringify(suggestion),
      });
      const responseBody = await response.text();
      let data;

      try {
        data = responseBody ? JSON.parse(responseBody) : {};
      } catch {
        throw new Error(
          `Temple service returned an invalid response (HTTP ${response.status}). Confirm the backend is deployed with the /api/temples endpoint.`
        );
      }

      if (!response.ok) {
        throw new Error(data.message || "Unable to submit your temple suggestion.");
      }

      const savedTemple = data.temple || (
        data.templeId !== undefined && data.templeId !== null
          ? {
            id: data.templeId,
            name: suggestion.templeName,
            state: suggestion.state,
            city: suggestion.city,
            deity: suggestion.deity,
            address: suggestion.templeAddress,
            details: suggestion.details,
          }
          : null
      );
      if (!savedTemple || savedTemple.id === undefined) {
        throw new Error("The temple was submitted, but its saved details could not be loaded. Please refresh the page.");
      }

      setCommunityTemples((current) => [{
        ...savedTemple,
        id: `community-${savedTemple.id}`,
        location: [savedTemple.city, savedTemple.state].filter(Boolean).join(", "),
        deity: savedTemple.deity || "Not specified",
        image: TempleHeroImage,
        description: savedTemple.details || savedTemple.address || "Community-suggested temple.",
        isSuggestion: true,
      }, ...current]);
      setCommunityTempleError("");
      setSubmitSuccess(true);
      setSuggestion(initialSuggestion);
    } catch (error) {
      setSubmitError(error.message || "Unable to submit your temple suggestion. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="temples-page">
      <section className="temples-hero">
        <div className="temples-hero-image">
          <img src={TempleHeroImage} alt="A historic Indian temple at sunset" />
          <span className="temples-image-caption">A journey through India's sacred heritage</span>
        </div>
        <div className="temples-hero-copy">
          <p className="temples-eyebrow">DISCOVER • REFLECT • JOURNEY</p>
          <h1>Discover India’s sacred temples &amp; timeless spiritual heritage</h1>
          <p className="temples-hero-description">
            Find places of devotion, explore their stories, and plan a pilgrimage
            that feels meaningful to you.
          </p>
          <div className="temples-highlights">
            <span><i aria-hidden="true">✓</i> Temple history &amp; heritage</span>
            <span><i aria-hidden="true">✓</i> Plan a spiritual pilgrimage</span>
            <span><i aria-hidden="true">✓</i> Explore sacred places</span>
            <span><i aria-hidden="true">✓</i> Discover regional traditions</span>
          </div>
          <div className="temples-hero-actions">
            <button type="button" className="temples-primary-button" onClick={() => setIsSuggestionOpen(true)}>
              <span aria-hidden="true">＋</span> Suggest a temple
            </button>
            <button type="button" className="temples-secondary-button" onClick={exploreTemples}>
              Explore temples
            </button>
          </div>
        </div>
      </section>

      <section className="temple-directory" id="temple-directory" aria-label="Temple directory">
        <div className="temple-filter-bar">
          <label className="temple-filter-control">
            <span aria-hidden="true">⌕</span>
            <span className="temple-filter-label">Location</span>
            <input
              type="search"
              placeholder="Search a district or town"
              value={locationFilter}
              onChange={(event) => setLocationFilter(event.target.value)}
              aria-label="Filter temples by location"
            />
          </label>
          <label className="temple-filter-control">
            <span aria-hidden="true">✦</span>
            <span className="temple-filter-label">Deity</span>
            <select
              value={deityFilter}
              onChange={(event) => setDeityFilter(event.target.value)}
              aria-label="Filter temples by deity"
            >
              <option value="">All deities</option>
              {deityOptions.map((deity) => <option key={deity} value={deity}>{deity}</option>)}
            </select>
          </label>
          <a className="temple-filter-control temple-benefits-link" href="#temple-benefits">
            <span aria-hidden="true">✧</span> Benefits
          </a>
          <button type="button" className="temple-clear-button" onClick={clearFilters}>
            Clear filters
          </button>
        </div>

        <div className="temple-directory-heading">
          <div>
            <p className="temples-eyebrow">A PLACE TO BEGIN</p>
            <h2>Explore sacred places</h2>
          </div>
          <span>{filteredTemples.length} {filteredTemples.length === 1 ? "temple" : "temples"}</span>
        </div>

        {communityTempleError && (
          <p className="temple-community-status" role="status">{communityTempleError}</p>
        )}
        {isLoadingCommunityTemples && (
          <p className="temple-community-status" role="status">Loading community temple suggestions…</p>
        )}

        {filteredTemples.length > 0 ? (
          <div className="temple-card-grid">
            {filteredTemples.map((temple) => {
              const isFavorite = favorites.includes(temple.id);

              return (
                <article className="temple-card" key={temple.id}>
                  <div className="temple-card-image">
                    <img src={temple.image} alt={`Sacred temple heritage in ${temple.location}`} />
                    <button
                      type="button"
                      className={`temple-favorite-button ${isFavorite ? "is-favorite" : ""}`}
                      onClick={() => toggleFavorite(temple.id)}
                      aria-label={`${isFavorite ? "Remove" : "Add"} ${temple.name} ${isFavorite ? "from" : "to"} favorites`}
                      aria-pressed={isFavorite}
                    >
                      {isFavorite ? "♥" : "♡"}
                    </button>
                  </div>
                  <div className="temple-card-content">
                    <span className="temple-card-deity">
                      {temple.isSuggestion ? "Community suggestion" : `${temple.deity} tradition`}
                    </span>
                    <h3>{temple.name}</h3>
                    <p className="temple-card-location"><span aria-hidden="true">●</span> {temple.location}</p>
                    <p className="temple-card-description">{temple.description}</p>
                    <a
                      className="temple-visit-button"
                      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${temple.name}, ${temple.location}`)}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      View on map <span aria-hidden="true">→</span>
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="temple-empty-state">
            <span aria-hidden="true">⌕</span>
            <h3>No temples match those filters</h3>
            <p>Try a different location or deity.</p>
            <button type="button" className="temple-clear-button" onClick={clearFilters}>Clear filters</button>
          </div>
        )}
      </section>

      <section className="temple-benefits" id="temple-benefits">
        <p className="temples-eyebrow">MAKE THE MOST OF YOUR JOURNEY</p>
        <h2>A little inspiration for your pilgrimage</h2>
        <div className="temple-benefit-grid">
          <article><span aria-hidden="true">⌂</span><h3>Explore heritage</h3><p>Discover the architecture, stories, and living traditions of sacred places.</p></article>
          <article><span aria-hidden="true">✧</span><h3>Plan with intention</h3><p>Save places that inspire you and use map links to plan your visit.</p></article>
          <article><span aria-hidden="true">♡</span><h3>Travel mindfully</h3><p>Learn about local customs and follow temple guidance during your visit.</p></article>
        </div>
      </section>

      {isSuggestionOpen && (
        <div
          className="temple-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeSuggestion();
          }}
        >
          <section className="temple-suggestion-modal" role="dialog" aria-modal="true" aria-labelledby="temple-modal-title">
            <header className="temple-modal-header">
              <div>
                <h2 id="temple-modal-title">Mandir Connect</h2>
                <p>{submitSuccess ? "Thank you for helping us grow our temple directory" : "Add your Temple Details"}</p>
              </div>
              <button type="button" className="temple-modal-close" onClick={closeSuggestion} aria-label="Close dialog" disabled={isSubmitting}>×</button>
            </header>

            {submitSuccess ? (
              <div className="temple-submit-success" role="status">
                <span aria-hidden="true">✓</span>
                <h3>Suggestion received</h3>
                <p>Thank you. Our team will review the temple details before adding them to the directory.</p>
                <button type="button" className="temple-modal-submit" onClick={closeSuggestion}>Done</button>
              </div>
            ) : (
              <form className="temple-suggestion-form" onSubmit={handleSuggestionSubmit}>
                <div className="temple-modal-progress">
                  <span className={suggestionStep === 1 ? "current" : "complete"}>1 <b>Your details</b></span>
                  <i />
                  <span className={suggestionStep === 2 ? "current" : ""}>2 <b>Temple details</b></span>
                </div>

                {suggestionStep === 1 ? (
                  <div className="temple-form-fields">
                    <label>
                      Full Name <em>*</em>
                      <input name="fullName" autoComplete="name" maxLength="150" value={suggestion.fullName} onChange={updateSuggestion} required />
                    </label>
                    <label>
                      Phone <em>*</em>
                      <input name="phone" type="tel" autoComplete="tel" inputMode="tel" pattern="(?:\+?91[\s-]?)?[6-9][0-9]{9}" maxLength="16" value={suggestion.phone} onChange={updateSuggestion} required />
                    </label>
                    <label>
                      State <em>*</em>
                      <select name="state" value={suggestion.state} onChange={updateSuggestion} required>
                        <option value="">-- Select State --</option>
                        {indianStates.map((state) => <option key={state} value={state}>{state}</option>)}
                      </select>
                    </label>
                    <label>
                      City <em>*</em>
                      <input name="city" autoComplete="address-level2" maxLength="100" value={suggestion.city} onChange={updateSuggestion} required />
                    </label>
                    <fieldset className="temple-submitter-types">
                      <legend>You are <em>*</em></legend>
                      <label className={suggestion.submitterType === "devotee" ? "selected" : ""}>
                        <input type="radio" name="submitterType" value="devotee" checked={suggestion.submitterType === "devotee"} onChange={updateSuggestion} />
                        Devotee
                      </label>
                      <label className={suggestion.submitterType === "temple_management" ? "selected" : ""}>
                        <input type="radio" name="submitterType" value="temple_management" checked={suggestion.submitterType === "temple_management"} onChange={updateSuggestion} />
                        Temple Management
                      </label>
                    </fieldset>
                  </div>
                ) : (
                  <div className="temple-form-fields">
                    <label>
                      Temple Name <em>*</em>
                      <input name="templeName" maxLength="200" value={suggestion.templeName} onChange={updateSuggestion} required />
                    </label>
                    <label>
                      Deity
                      <input name="deity" maxLength="150" value={suggestion.deity} onChange={updateSuggestion} />
                    </label>
                    <label>
                      Temple Address
                      <textarea name="templeAddress" rows="3" maxLength="500" value={suggestion.templeAddress} onChange={updateSuggestion} placeholder="Street, area or nearby landmark" />
                    </label>
                    <label>
                      About this temple
                      <textarea name="details" rows="4" maxLength="2000" value={suggestion.details} onChange={updateSuggestion} placeholder="Share a little about its history, timings or traditions" />
                    </label>
                  </div>
                )}

                {submitError && <p className="temple-submit-error" role="alert">{submitError}</p>}

                <footer className="temple-modal-footer">
                  {suggestionStep === 2 && (
                    <button type="button" className="temple-modal-back" onClick={() => setSuggestionStep(1)} disabled={isSubmitting}>Back</button>
                  )}
                  <button type="button" className="temple-modal-cancel" onClick={closeSuggestion} disabled={isSubmitting}>Cancel</button>
                  <button type="submit" className="temple-modal-submit" disabled={isSubmitting}>
                    {isSubmitting ? "Submitting..." : suggestionStep === 1 ? "Next" : "Submit suggestion"}
                  </button>
                </footer>
              </form>
            )}
          </section>
        </div>
      )}
    </main>
  );
};

export default Temples;
