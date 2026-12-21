/* ==========================================================================
   MARIA.DEV — interactions, motion & WebGL
   Runs on plain <script> tags (no build step, works from file://)
   ========================================================================== */
(function () {
  "use strict";

  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const hasGSAP = typeof window.gsap !== "undefined";
  const hasScrollTrigger = hasGSAP && typeof window.ScrollTrigger !== "undefined";

  if (hasScrollTrigger) gsap.registerPlugin(ScrollTrigger);

  /* ---------------------------------------------------------------------
     Luxury 0.9s MA monogram preloader (non-blocking)
     --------------------------------------------------------------------- */
  (function initPreloader() {
    const el = document.getElementById("preloader");
    if (!el) return;

    const started = performance.now();
    let done = false;

    function reveal() {
      if (done) return;
      done = true;

      /* never hold the page longer than ~0.9s in total */
      const wait = Math.max(0, 560 - (performance.now() - started));
      window.setTimeout(function () {
        el.classList.add("is-hidden");
        window.setTimeout(function () {
          el.remove();
        }, 380);
      }, wait);
    }

    if (document.readyState === "complete") reveal();
    else window.addEventListener("load", reveal, { once: true });

    window.setTimeout(reveal, 900);
  })();

  const header = document.getElementById("siteHeader");
  const navToggle = document.getElementById("navToggle");
  const mainNav = document.getElementById("mainNav");
  const scrollBar = document.getElementById("scrollBar");
  const yearEl = document.getElementById("year");
  const glow = document.getElementById("cursorGlow");

  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  /* ---------------------------------------------------------------------
     Scroll state: progress bar, sticky header, nav highlight
     --------------------------------------------------------------------- */
  const sections = Array.from(document.querySelectorAll("main section[id]"));
  const navLinks = Array.from(document.querySelectorAll(".main-nav a[href^='#']"))
    .filter((link) => !link.classList.contains("nav-hire"));

  /* razor-thin emerald → gold reading-depth spine on the right edge */
  const progressSpine = document.createElement("div");
  progressSpine.className = "scroll-spine";
  progressSpine.setAttribute("aria-hidden", "true");
  progressSpine.innerHTML = '<span class="scroll-spine__fill"></span>';
  document.body.appendChild(progressSpine);
  const progressSpineFill = progressSpine.firstElementChild;

  let pageProgress = 0;

  function updateScrollUI() {
    const doc = document.documentElement;
    const max = doc.scrollHeight - window.innerHeight;
    const raw = window.scrollY;
    pageProgress = max > 0 ? Math.min(1, Math.max(0, raw / max)) : 0;

    if (scrollBar) scrollBar.style.width = (pageProgress * 100).toFixed(2) + "%";
    if (progressSpineFill) {
      progressSpineFill.style.transform = "scaleY(" + pageProgress.toFixed(4) + ")";
    }
    if (header) header.classList.toggle("is-scrolled", raw > 24);
  }

  window.addEventListener("scroll", updateScrollUI, { passive: true });
  updateScrollUI();

  /* ---------------------------------------------------------------------
     Live Karachi clock (PKT, UTC+5, no daylight saving)
     --------------------------------------------------------------------- */
  (function initKarachiClock() {
    const clockEl = document.getElementById("pktClock");
    if (!clockEl) return;

    const formatter = (function () {
      try {
        return new Intl.DateTimeFormat("en-GB", {
          timeZone: "Asia/Karachi",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false
        });
      } catch (error) {
        return null;
      }
    })();

    const pad = function (value) {
      return String(value).padStart(2, "0");
    };

    function tick() {
      const now = new Date();

      if (formatter) {
        clockEl.textContent = formatter.format(now);
        return;
      }

      const pkt = new Date(now.getTime() + (now.getTimezoneOffset() + 300) * 60000);
      clockEl.textContent =
        pad(pkt.getHours()) + ":" + pad(pkt.getMinutes()) + ":" + pad(pkt.getSeconds());
    }

    tick();
    window.setInterval(tick, 1000);
  })();

  if ("IntersectionObserver" in window && sections.length) {
    const inBand = new Set();

    function highlightNav(section) {
      const id = "#" + section.id;
      const match = navLinks.find((link) => link.getAttribute("href") === id);
      // Sections without a nav link (e.g. the IDE) keep the previous link lit.
      if (!match) return;

      navLinks.forEach((link) => {
        const active = link === match;
        link.classList.toggle("is-active", active);
        if (active) link.setAttribute("aria-current", "true");
        else link.removeAttribute("aria-current");
      });
    }

    const navObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) inBand.add(entry.target);
          else inBand.delete(entry.target);
        });

        if (!inBand.size) return;

        // Whichever section currently crosses the reading line wins, so two
        // sections touching the band never fight over the highlight.
        const line = window.innerHeight * 0.475;
        let current = null;
        let nearest = null;
        let distance = Infinity;

        inBand.forEach((section) => {
          const rect = section.getBoundingClientRect();
          if (rect.top <= line && rect.bottom >= line) current = section;
          const gap = Math.abs(rect.top - line);
          if (gap < distance) {
            distance = gap;
            nearest = section;
          }
        });

        highlightNav(current || nearest);
      },
      { rootMargin: "-45% 0px -50% 0px", threshold: 0 }
    );

    sections.forEach((section) => navObserver.observe(section));
  }

  /* ---------------------------------------------------------------------
     Mobile navigation
     --------------------------------------------------------------------- */
  function closeNav() {
    if (!header) return;
    header.classList.remove("nav-open");
    document.body.classList.remove("nav-open");
    if (navToggle) {
      navToggle.setAttribute("aria-expanded", "false");
      navToggle.setAttribute("aria-label", "Open menu");
    }
  }

  if (navToggle && header && mainNav) {
    navToggle.addEventListener("click", () => {
      const open = header.classList.toggle("nav-open");
      document.body.classList.toggle("nav-open", open);
      navToggle.setAttribute("aria-expanded", String(open));
      navToggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    });

    mainNav.querySelectorAll("a").forEach((link) => link.addEventListener("click", closeNav));

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") closeNav();
    });

    window.addEventListener("resize", () => {
      if (window.innerWidth > 980) closeNav();
    });
  }

  /* ---------------------------------------------------------------------
     Cursor spotlight
     --------------------------------------------------------------------- */
  if (glow && finePointer && hasGSAP && !prefersReduced) {
    const aura = document.createElement("div");
    aura.className = "cursor-aura";
    aura.setAttribute("aria-hidden", "true");
    document.body.appendChild(aura);

    const moveX = gsap.quickTo(glow, "x", { duration: 0.65, ease: "power3.out" });
    const moveY = gsap.quickTo(glow, "y", { duration: 0.65, ease: "power3.out" });
    const auraX = gsap.quickTo(aura, "x", { duration: 0.16, ease: "power2.out" });
    const auraY = gsap.quickTo(aura, "y", { duration: 0.16, ease: "power2.out" });

    gsap.set(glow, { x: window.innerWidth * 0.5, y: window.innerHeight * 0.35 });
    gsap.set(aura, { x: window.innerWidth * 0.5, y: window.innerHeight * 0.35 });

    window.addEventListener(
      "mousemove",
      (event) => {
        document.body.classList.add("has-cursor");
        moveX(event.clientX);
        moveY(event.clientY);
        auraX(event.clientX);
        auraY(event.clientY);
      },
      { passive: true }
    );

    document.addEventListener("mouseover", (event) => {
      const target = event.target;
      const hot = target instanceof Element && target.closest("a, button, input, textarea, [data-tilt]");
      document.body.classList.toggle("cursor-hot", Boolean(hot));
    });

    document.addEventListener("mouseleave", () => document.body.classList.remove("has-cursor"));
  }

  /* ---------------------------------------------------------------------
     Ambient volumetric glow orbs (decorative, behind the content)
     --------------------------------------------------------------------- */
  if (!prefersReduced) {
    const orbs = document.createElement("div");
    orbs.className = "spatial-orbs";
    orbs.setAttribute("aria-hidden", "true");
    for (let i = 0; i < 3; i += 1) {
      const orb = document.createElement("span");
      orb.className = "spatial-orb";
      orbs.appendChild(orb);
    }
    document.body.insertBefore(orbs, document.body.firstChild);
  }

  /* ---------------------------------------------------------------------
     Magnetic buttons
     --------------------------------------------------------------------- */
  if (hasGSAP && finePointer && !prefersReduced) {
    document.querySelectorAll(".magnetic").forEach((el) => {
      el.addEventListener("mousemove", (event) => {
        const rect = el.getBoundingClientRect();
        gsap.to(el, {
          x: (event.clientX - (rect.left + rect.width / 2)) * 0.16,
          y: (event.clientY - (rect.top + rect.height / 2)) * 0.2,
          duration: 0.4,
          ease: "power2.out",
          overwrite: "auto"
        });
      });

      el.addEventListener("mouseleave", () => {
        gsap.to(el, {
          x: 0,
          y: 0,
          duration: 0.7,
          ease: "elastic.out(1, 0.45)",
          overwrite: "auto"
        });
      });
    });
  }

  /* ---------------------------------------------------------------------
     3D tilt cards
     --------------------------------------------------------------------- */
  if (hasGSAP && finePointer && !prefersReduced) {
    /* Project cards stay FLAT: a live rotateX/rotateY tween moves the action
       buttons between mousedown and mouseup, so the first click can miss its
       target. They keep a CSS-only hover lift instead. Every other [data-tilt]
       card keeps its original 3D tilt untouched. */
    const tiltCards = Array.prototype.slice
      .call(document.querySelectorAll("[data-tilt]"))
      .filter((card) => !card.classList.contains("project-card"));

    tiltCards.forEach((card) => {
      let queued = 0;
      let rotX = 0;
      let rotY = 0;

      const isProject = false;
      const tiltLimit = 5.5;

      const apply = () => {
        queued = 0;
        const move = {
          rotateY: rotY,
          rotateX: rotX,
          z: 18,
          scale: 1.03,
          duration: 0.5,
          ease: "power2.out",
          overwrite: "auto"
        };
        /* project cards inherit the CSS perspective of their grid, so the
           preview and tag layers can genuinely lift along the Z axis */
        if (!isProject) move.transformPerspective = 1200;
        gsap.to(card, move);
      };

      card.addEventListener("mousemove", (event) => {
        const rect = card.getBoundingClientRect();
        const px = (event.clientX - rect.left) / rect.width;
        const py = (event.clientY - rect.top) / rect.height;

        card.style.setProperty("--mx", (px * 100).toFixed(2) + "%");
        card.style.setProperty("--my", (py * 100).toFixed(2) + "%");
        card.style.setProperty("--mouse-x", (px * 100).toFixed(2) + "%");
        card.style.setProperty("--mouse-y", (py * 100).toFixed(2) + "%");

        rotY = (px - 0.5) * tiltLimit * 2;
        rotX = (0.5 - py) * tiltLimit * 2;

        if (!queued) queued = requestAnimationFrame(apply);
      });

      card.addEventListener("mouseleave", () => {
        if (queued) {
          cancelAnimationFrame(queued);
          queued = 0;
        }
        const rest = {
          rotateX: 0,
          rotateY: 0,
          z: 0,
          scale: 1,
          duration: 0.9,
          ease: "power3.out",
          overwrite: "auto"
        };
        if (!isProject) rest.transformPerspective = 1200;
        gsap.to(card, rest);
      });
    });

    /* Project cards keep their cursor-following champagne sheen, but never a
       tilt: writing CSS variables moves nothing, so hit-boxes stay put. */
    document.querySelectorAll(".project-card").forEach((card) => {
      card.addEventListener(
        "mousemove",
        (event) => {
          const rect = card.getBoundingClientRect();
          if (!rect.width || !rect.height) return;
          const px = (event.clientX - rect.left) / rect.width;
          const py = (event.clientY - rect.top) / rect.height;

          card.style.setProperty("--mx", (px * 100).toFixed(2) + "%");
          card.style.setProperty("--my", (py * 100).toFixed(2) + "%");
          card.style.setProperty("--mouse-x", (px * 100).toFixed(2) + "%");
          card.style.setProperty("--mouse-y", (py * 100).toFixed(2) + "%");
        },
        { passive: true }
      );
    });
  }

  /* ---------------------------------------------------------------------
     Scroll reveals + hero entrance
     --------------------------------------------------------------------- */
  if (hasScrollTrigger && !prefersReduced) {
    gsap.utils.toArray("[data-reveal]").forEach((el) => {
      gsap.from(el, {
        y: 28,
        rotateX: 6,
        opacity: 0,
        transformPerspective: 1200,
        transformOrigin: "50% 100%",
        duration: 0.9,
        ease: "power3.out",
        scrollTrigger: { trigger: el, start: "top 92%", once: true }
      });
    });

    /* Card grids glide in as a group, 80ms apart, with no layout shift.
       Skills and creative cards are owned by the scroll-depth engine instead,
       so the two transform systems never fight over the same element. */
    const staggerCards = gsap.utils.toArray(
      ".about-card, .project-card, .edu-card, .contact-row"
    );

    if (staggerCards.length) {
      gsap.set(staggerCards, {
        opacity: 0,
        y: 28,
        rotateX: 6,
        transformPerspective: 1200
      });

      ScrollTrigger.batch(staggerCards, {
        start: "top 92%",
        once: true,
        onEnter: (batch) =>
          gsap.to(batch, {
            opacity: 1,
            y: 0,
            rotateX: 0,
            duration: 0.85,
            stagger: 0.08,
            ease: "power3.out",
            overwrite: "auto"
          })
      });
    }

    const intro = gsap.timeline({ defaults: { ease: "power3.out" } });
    intro
      .from(".hero .badge", { y: 16, opacity: 0, duration: 0.7 })
      .from(".hero-title", { y: 28, opacity: 0, duration: 0.95 }, "-=0.45")
      .from(".hero-role", { y: 16, opacity: 0, duration: 0.7 }, "-=0.6")
      .from(".hero-bio", { y: 16, opacity: 0, duration: 0.7 }, "-=0.55")
      .from(".hero-actions .btn", { y: 16, opacity: 0, duration: 0.6, stagger: 0.1 }, "-=0.5")
      .from(".hero-stack", { y: 12, opacity: 0, duration: 0.6 }, "-=0.45")
      .from(".hero-visual", { opacity: 0, scale: 0.94, duration: 1.3 }, "-=1.05")
      .from(".orb-caption", { opacity: 0, duration: 0.7 }, "-=0.7");
  }

  /* GSAP-free fallback: if the CDNs are blocked, sections still fade up in 3D
     via IntersectionObserver. Skipped on reduced motion and small touch screens. */
  if (
    !hasScrollTrigger &&
    !prefersReduced &&
    window.innerWidth > 720 &&
    "IntersectionObserver" in window
  ) {
    const revealTargets = Array.prototype.slice.call(
      document.querySelectorAll(
        "[data-reveal], .about-card, .project-card, .edu-card, .contact-row"
      )
    );

    if (revealTargets.length) {
      revealTargets.forEach(function (el) {
        el.classList.add("reveal-pending");
      });

      const revealObserver = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (!entry.isIntersecting) return;
            entry.target.classList.add("is-revealed");
            revealObserver.unobserve(entry.target);
          });
        },
        { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
      );

      revealTargets.forEach(function (el) {
        revealObserver.observe(el);
      });
    }
  }

  /* ---------------------------------------------------------------------
     Spatial section headings — crisp 3D angle settling to flat on entry
     --------------------------------------------------------------------- */
  (function initSpatialHeadings() {
    if (prefersReduced || !("IntersectionObserver" in window)) return;

    const titles = Array.prototype.slice.call(
      document.querySelectorAll("main section .section-title")
    );
    if (!titles.length) return;

    titles.forEach(function (title) {
      title.classList.add("spatial-heading");
    });

    const titleObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-inview");
          titleObserver.unobserve(entry.target);
        });
      },
      { rootMargin: "0px 0px -10% 0px", threshold: 0.2 }
    );

    titles.forEach(function (title) {
      titleObserver.observe(title);
    });
  })();

  /* ---------------------------------------------------------------------
     Typing subtitle
     --------------------------------------------------------------------- */
  const typedEl = document.getElementById("typedText");
  const ROLES = [
    "Full-Stack MERN Engineer",
    "Python AI & Automation Builder",
    "ASP.NET Core & C# Developer",
    "Custom WordPress & UI/UX Specialist"
  ];

  if (typedEl) {
    if (prefersReduced) {
      typedEl.textContent = ROLES[0];
    } else {
      let roleIndex = 0;
      let charIndex = 0;
      let deleting = false;

      const step = () => {
        const role = ROLES[roleIndex];
        charIndex = deleting ? charIndex - 1 : charIndex + 1;
        typedEl.textContent = role.slice(0, charIndex);

        let wait = deleting ? 32 : 58 + Math.random() * 34;

        if (!deleting && charIndex === role.length) {
          /* hold the finished role, then erase it */
          deleting = true;
          wait = 1900;
        } else if (deleting && charIndex === 0) {
          deleting = false;
          roleIndex = (roleIndex + 1) % ROLES.length;
          wait = 420;
        }

        window.setTimeout(step, wait);
      };

      window.setTimeout(step, 600);
    }
  }

  /* ---------------------------------------------------------------------
     Project filtering
     --------------------------------------------------------------------- */
  const filterButtons = Array.from(document.querySelectorAll(".filter-btn"));
  // Only the featured grid is filterable; the client grid below always shows.
  const projectCards = Array.from(
    document.querySelectorAll("#projectsGrid .project-card")
  );
  const filterCount = document.getElementById("filterCount");

  function applyFilter(value) {
    let visible = 0;

    projectCards.forEach((card) => {
      const show = value === "all" || card.dataset.category === value;
      card.classList.toggle("is-hidden", !show);
      if (show) visible += 1;
    });

    if (filterCount) {
      filterCount.textContent = visible + (visible === 1 ? " project" : " projects");
    }

    const shown = projectCards.filter((card) => !card.classList.contains("is-hidden"));

    if (hasGSAP && !prefersReduced) {
      gsap.fromTo(
        shown,
        { opacity: 0, y: 16, scale: 0.985 },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.45,
          ease: "power3.out",
          stagger: 0.045,
          overwrite: "auto",
          clearProps: "transform,opacity"
        }
      );
    }

    if (hasScrollTrigger) {
      window.setTimeout(() => ScrollTrigger.refresh(), 500);
    }
  }

  filterButtons.forEach((button) => {
    button.addEventListener("click", () => {
      if (button.classList.contains("is-active")) return;

      filterButtons.forEach((other) => {
        const active = other === button;
        other.classList.toggle("is-active", active);
        other.setAttribute("aria-pressed", String(active));
      });

      applyFilter(button.dataset.filter || "all");
    });
  });

  // Live Demo links are placeholders until a real URL replaces the "#" href.
  document.querySelectorAll("[data-placeholder-link]").forEach((link) => {
    link.addEventListener("click", (event) => {
      if (link.getAttribute("href") === "#") event.preventDefault();
    });
  });

  /* ---------------------------------------------------------------------
     Copy email address
     --------------------------------------------------------------------- */
  const copyBtn = document.getElementById("copyEmail");

  if (copyBtn) {
    const label = copyBtn.querySelector(".copy-btn__label");
    const originalLabel = label ? label.textContent : "Copy";
    let resetTimer = 0;

    const showCopied = (ok) => {
      copyBtn.classList.toggle("is-copied", ok);
      if (label) label.textContent = ok ? "Copied!" : originalLabel;

      window.clearTimeout(resetTimer);
      resetTimer = window.setTimeout(() => {
        copyBtn.classList.remove("is-copied");
        if (label) label.textContent = originalLabel;
      }, 2000);
    };

    copyBtn.addEventListener("click", async () => {
      const email = copyBtn.dataset.email || "mariaqueen120@gmail.com";

      try {
        await navigator.clipboard.writeText(email);
        showCopied(true);
      } catch (error) {
        // Fallback for browsers without the async clipboard API.
        const field = document.createElement("textarea");
        field.value = email;
        field.setAttribute("readonly", "");
        field.style.cssText = "position:fixed;top:-1000px;opacity:0;";
        document.body.appendChild(field);
        field.select();

        let copied = false;
        try {
          copied = document.execCommand("copy");
        } catch (fallbackError) {
          copied = false;
        }

        document.body.removeChild(field);
        showCopied(Boolean(copied));
      }
    });
  }

  /* ---------------------------------------------------------------------
     Contact form (client-side validation)
     --------------------------------------------------------------------- */
  const form = document.getElementById("contactForm");

  if (form) {
    const fields = {
      name: {
        input: document.getElementById("name"),
        message: "Please enter your name."
      },
      email: {
        input: document.getElementById("email"),
        message: "Please enter a valid email address."
      },
      message: {
        input: document.getElementById("message"),
        message: "Please add a short message (10+ characters)."
      }
    };

    const status = document.getElementById("formStatus");
    const submitBtn = document.getElementById("formSubmit");
    const submitLabel = submitBtn ? submitBtn.querySelector(".btn-text") : null;
    const WEB3FORMS_ENDPOINT = "https://api.web3forms.com/submit";
    const WEB3FORMS_ACCESS_KEY = "e406f1e0-9b61-4485-ace8-71ef12bfa735";
    let sending = false;

    const showStatus = (text, type) => {
      if (!status) return;
      status.textContent = text;
      status.classList.remove("is-success", "is-error", "is-visible");
      void status.offsetWidth;
      status.classList.add(type === "error" ? "is-error" : "is-success", "is-visible");
    };

    const hideStatus = () => {
      if (!status) return;
      status.classList.remove("is-visible", "is-success", "is-error");
      status.textContent = "";
    };

    const setLoading = (loading) => {
      sending = loading;
      if (!submitBtn) return;
      submitBtn.classList.toggle("is-loading", loading);
      submitBtn.disabled = loading;
      submitBtn.setAttribute("aria-busy", String(loading));
      if (submitLabel) submitLabel.textContent = loading ? "Sending..." : "Send Message";
    };

    const setError = (key, text) => {
      const field = fields[key];
      if (!field || !field.input) return;
      const wrap = field.input.closest(".field");
      const error = document.getElementById(key + "Error");
      if (wrap) wrap.classList.add("has-error");
      if (error) error.textContent = text;
    };

    const clearError = (key) => {
      const field = fields[key];
      if (!field || !field.input) return;
      const wrap = field.input.closest(".field");
      const error = document.getElementById(key + "Error");
      if (wrap) wrap.classList.remove("has-error");
      if (error) error.textContent = "";
    };

    Object.keys(fields).forEach((key) => {
      const input = fields[key].input;
      if (input) input.addEventListener("input", () => clearError(key));
    });

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (sending) return;

      const name = fields.name.input ? fields.name.input.value.trim() : "";
      const email = fields.email.input ? fields.email.input.value.trim() : "";
      const message = fields.message.input ? fields.message.input.value.trim() : "";
      const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);

      let valid = true;

      if (name.length < 2) {
        setError("name", "Please enter your name.");
        valid = false;
      }
      if (!emailValid) {
        setError("email", "Please enter a valid email address.");
        valid = false;
      }
      if (message.length < 10) {
        setError("message", "Please add a short message (10+ characters).");
        valid = false;
      }

      if (!valid) {
        showStatus("Please check the highlighted fields and try again.", "error");
        return;
      }

      hideStatus();
      setLoading(true);

      try {
        const response = await fetch(WEB3FORMS_ENDPOINT, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json"
          },
          body: JSON.stringify({
            access_key: WEB3FORMS_ACCESS_KEY,
            subject: "New Portfolio Inquiry",
            from_name: "Maria.DEV Portfolio",
            name: name,
            email: email,
            message: message
          })
        });

        const result = await response.json().catch(() => null);

        if (!response.ok || !result || result.success !== true) {
          throw new Error((result && result.message) || "Submission failed");
        }

        form.reset();
        Object.keys(fields).forEach((key) => clearError(key));
        showStatus("Message sent successfully! I will get back to you soon.", "success");
      } catch (error) {
        showStatus(
          "Something went wrong and your message was not sent. Please try again, or email mariaqueen120@gmail.com directly.",
          "error"
        );
        console.error("Contact form submission failed:", error);
      } finally {
        setLoading(false);
      }
    });
  }

  /* ---------------------------------------------------------------------
     WebGL — scroll-driven 3D world, holographic hero core & contact globe
     --------------------------------------------------------------------- */
  function initWebGL() {
    if (typeof THREE === "undefined") return;

    const bgCanvas = document.getElementById("bgCanvas");
    const heroCanvas = document.getElementById("heroCanvas");
    const contactCanvas = document.getElementById("contactCanvas");
    if (!bgCanvas) return;

    const mobileGL = window.matchMedia("(max-width: 768px)");
    function getMaxDpr() {
      return mobileGL.matches ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
    }
    const dpr = getMaxDpr();
    const clock = new THREE.Clock();

    const COLORS = {
      cobalt: 0x10b981,
      cyan: 0xd4af37,
      indigo: 0x34d399,
      ice: 0x6ee7b7
    };

    /* one fixed palette — the site is permanently on the dark emerald/gold theme */
    function themedMaterial(material) {
      return material;
    }

    /* soft circular glow texture: keeps every point cloud round, never a square */
    function makeGlowDotTexture() {
      const size = 128;
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;
      const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
      grad.addColorStop(0, "rgba(255,255,255,1)");
      grad.addColorStop(0.26, "rgba(255,255,255,0.86)");
      grad.addColorStop(0.52, "rgba(255,255,255,0.3)");
      grad.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
      const texture = new THREE.CanvasTexture(canvas);
      if ("colorSpace" in texture && THREE.SRGBColorSpace) texture.colorSpace = THREE.SRGBColorSpace;
      return texture;
    }
    const glowDotTexture = makeGlowDotTexture();

    function lineMaterial(color, opacity) {
      return themedMaterial(
        new THREE.LineBasicMaterial({
          color: color,
          transparent: true,
          opacity: opacity,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        }),
        color,
        opacity
      );
    }

    function glowSprite(size, inner, mid) {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 256;
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;
      const gradient = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
      gradient.addColorStop(0, inner);
      gradient.addColorStop(0.4, mid);
      gradient.addColorStop(1, "rgba(7,10,9, 0)");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 256, 256);

      const texture = new THREE.CanvasTexture(canvas);
      if ("colorSpace" in texture && THREE.SRGBColorSpace) {
        texture.colorSpace = THREE.SRGBColorSpace;
      }
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: texture,
          blending: THREE.AdditiveBlending,
          transparent: true,
          depthWrite: false
        })
      );
      sprite.scale.set(size, size, 1);
      return sprite;
    }

    /* =================================================================
       1. BACKGROUND — multi-layered spatial tunnel that the camera
          travels through as the page is scrolled
       ================================================================= */
    const bgRenderer = new THREE.WebGLRenderer({
      canvas: bgCanvas,
      alpha: true,
      antialias: false,
      powerPreference: "high-performance"
    });
    bgRenderer.setPixelRatio(dpr);
    bgRenderer.setClearColor(0x000000, 0);
    bgRenderer.setSize(window.innerWidth, window.innerHeight, false);

    const bgScene = new THREE.Scene();
    bgScene.fog = new THREE.FogExp2(0x070a09, 0.0034);

    const bgCamera = new THREE.PerspectiveCamera(
      64,
      window.innerWidth / Math.max(1, window.innerHeight),
      0.1,
      560
    );
    bgCamera.position.set(0, 0, 26);

    const world = new THREE.Group();
    bgScene.add(world);

    /* ---- starfield: ring cloud around the travel corridor ---- */
    const STAR_COUNT = 2400;
    const starPositions = new Float32Array(STAR_COUNT * 3);
    const starSeeds = new Float32Array(STAR_COUNT);
    const starSizes = new Float32Array(STAR_COUNT);

    for (let i = 0; i < STAR_COUNT; i += 1) {
      const radius = 16 + Math.random() * 62;
      const angle = Math.random() * Math.PI * 2;
      starPositions[i * 3] = Math.cos(angle) * radius;
      starPositions[i * 3 + 1] = Math.sin(angle) * radius * 0.78;
      starPositions[i * 3 + 2] = 28 - Math.random() * 400;
      starSeeds[i] = Math.random() * 6.283;
      starSizes[i] = 0.6 + Math.random() * 2.5;
    }

    const starGeometry = new THREE.BufferGeometry();
    starGeometry.setAttribute("position", new THREE.BufferAttribute(starPositions, 3));
    starGeometry.setAttribute("aSeed", new THREE.BufferAttribute(starSeeds, 1));
    starGeometry.setAttribute("aSize", new THREE.BufferAttribute(starSizes, 1));

    const starMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: dpr },
        uNear: { value: new THREE.Color(0x10b981) },
        uFar: { value: new THREE.Color(0xd4af37) }
      },
      vertexShader: [
        "uniform float uTime;",
        "uniform float uPixelRatio;",
        "attribute float aSeed;",
        "attribute float aSize;",
        "varying float vTwinkle;",
        "varying float vDepth;",
        "void main() {",
        "  vec4 mv = modelViewMatrix * vec4(position, 1.0);",
        "  gl_Position = projectionMatrix * mv;",
        "  float dist = -mv.z;",
        "  vDepth = clamp(1.0 - dist / 320.0, 0.0, 1.0);",
        "  vTwinkle = 0.5 + 0.5 * sin(uTime * 1.4 + aSeed * 3.0);",
        "  gl_PointSize = clamp(aSize * uPixelRatio * (48.0 / max(dist, 1.0)), 0.8, 7.0 * uPixelRatio);",
        "}"
      ].join("\n"),
      fragmentShader: [
        "uniform vec3 uNear;",
        "uniform vec3 uFar;",
        "varying float vTwinkle;",
        "varying float vDepth;",
        "void main() {",
        "  float d = length(gl_PointCoord - vec2(0.5));",
        "  if (d > 0.5) discard;",
        "  float a = 1.0 - smoothstep(0.0, 0.5, d);",
        "  a *= (0.3 + vDepth * 0.9) * (0.6 + vTwinkle * 0.65);",
        "  vec3 col = mix(uNear, uFar, vDepth);",
        "  gl_FragColor = vec4(col, a);",
        "}"
      ].join("\n"),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    world.add(new THREE.Points(starGeometry, starMaterial));

    /* ---- cyber grid floor & ceiling ---- */
    function buildGridGeometry() {
      const points = [];
      const near = 34;
      const far = -420;
      const step = 10;
      const halfWidth = 110;

      for (let z = near; z >= far; z -= step) {
        points.push(-halfWidth, -27, z, halfWidth, -27, z);
      }
      for (let x = -halfWidth; x <= halfWidth; x += step) {
        points.push(x, -27, near, x, -27, far);
      }

      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
      return geometry;
    }

    const floorGrid = new THREE.LineSegments(buildGridGeometry(), lineMaterial(COLORS.cobalt, 0.2));
    world.add(floorGrid);

    const ceilingGrid = new THREE.LineSegments(buildGridGeometry(), lineMaterial(COLORS.indigo, 0.1));
    ceilingGrid.position.y = 54;
    world.add(ceilingGrid);

    /* ---- floating crystal polyhedrons at scroll depths ---- */
    const crystalGeometryPool = [
      new THREE.IcosahedronGeometry(1, 0),
      new THREE.OctahedronGeometry(1, 0),
      new THREE.DodecahedronGeometry(1, 0),
      new THREE.TetrahedronGeometry(1, 0)
    ];

    const crystals = [];

    for (let i = 0; i < 14; i += 1) {
      const shape = crystalGeometryPool[i % crystalGeometryPool.length];
      const color = [COLORS.cyan, COLORS.cobalt, COLORS.indigo][i % 3];
      const group = new THREE.Group();

      group.add(new THREE.LineSegments(new THREE.WireframeGeometry(shape), lineMaterial(color, 0.4)));

      const core = new THREE.Mesh(
        shape,
        themedMaterial(
          new THREE.MeshBasicMaterial({
            color: color,
            transparent: true,
            opacity: 0.07,
            blending: THREE.AdditiveBlending,
            depthWrite: false
          }),
          color,
          0.07
        )
      );
      core.scale.setScalar(0.74);
      group.add(core);

      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(1.7, 0.01, 5, 96),
        lineMaterial(COLORS.ice, 0.3)
      );
      halo.rotation.x = Math.PI * 0.44;
      group.add(halo);

      const side = i % 2 === 0 ? 1 : -1;
      group.position.set(
        side * (8 + Math.random() * 18),
        (Math.random() - 0.45) * 18,
        -20 - i * 22 - Math.random() * 12
      );
      group.scale.setScalar(0.85 + Math.random() * 1.85);
      group.userData = {
        spinX: 0.05 + Math.random() * 0.12,
        spinY: (0.07 + Math.random() * 0.16) * side,
        haloSpin: (0.2 + Math.random() * 0.4) * side,
        bobPhase: Math.random() * 6.283,
        bobAmp: 0.5 + Math.random() * 1.2,
        baseY: group.position.y
      };

      world.add(group);
      crystals.push(group);
    }

    /* ---- glowing portal rings the camera flies through ---- */
    const portals = [];

    for (let i = 0; i < 7; i += 1) {
      const radius = 12 + Math.random() * 10;
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(radius, 0.035, 6, 168),
        lineMaterial(i % 2 === 0 ? COLORS.cyan : COLORS.indigo, 0.15)
      );
      ring.position.set(
        (Math.random() - 0.5) * 8,
        (Math.random() - 0.5) * 8,
        -42 - i * 50
      );
      ring.rotation.z = Math.random() * Math.PI;
      ring.userData.spin = (Math.random() - 0.5) * 0.12;
      world.add(ring);
      portals.push(ring);
    }

    /* ---- distant volumetric nebula ---- */
    const nebula = glowSprite(120, "rgba(16,185,129, 0.5)", "rgba(212,175,55, 0.14)");
    if (nebula) {
      nebula.position.set(0, 4, -190);
      world.add(nebula);
    }

    /* ---- camera-locked cyber-globe: wireframe shell, glowing nodes and
            long constellation chords that read through the whole page ---- */
    const beacon = new THREE.Group();
    bgScene.add(beacon);

    const globeGeometry = new THREE.IcosahedronGeometry(24, 1);
    beacon.add(
      new THREE.LineSegments(
        new THREE.WireframeGeometry(globeGeometry),
        lineMaterial(COLORS.cobalt, 0.16)
      )
    );

    const globeNodes = [];
    const seenNodes = {};
    const nodeRaw = globeGeometry.attributes.position;
    for (let i = 0; i < nodeRaw.count; i += 1) {
      const vx = Math.round(nodeRaw.getX(i) * 100) / 100;
      const vy = Math.round(nodeRaw.getY(i) * 100) / 100;
      const vz = Math.round(nodeRaw.getZ(i) * 100) / 100;
      const key = vx + ":" + vy + ":" + vz;
      if (seenNodes[key]) continue;
      seenNodes[key] = true;
      globeNodes.push(new THREE.Vector3(vx, vy, vz));
    }

    const nodePositions = new Float32Array(globeNodes.length * 3);
    globeNodes.forEach((node, index) => {
      nodePositions[index * 3] = node.x;
      nodePositions[index * 3 + 1] = node.y;
      nodePositions[index * 3 + 2] = node.z;
    });

    const nodeGeometry = new THREE.BufferGeometry();
    nodeGeometry.setAttribute("position", new THREE.BufferAttribute(nodePositions, 3));

    beacon.add(
      new THREE.Points(
        nodeGeometry,
        themedMaterial(
          new THREE.PointsMaterial({
            color: COLORS.ice,
            size: 1.25,
            map: glowDotTexture,
            transparent: true,
            opacity: 0.75,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            sizeAttenuation: true
          }),
          COLORS.ice,
          0.75
        )
      )
    );

    /* constellation chords cutting across the globe */
    const chordVertices = [];
    for (let a = 0; a < globeNodes.length; a += 1) {
      for (let b = a + 1; b < globeNodes.length; b += 1) {
        const gap = globeNodes[a].distanceTo(globeNodes[b]);
        if (gap < 20 || gap > 34 || (a + b) % 5 !== 0) continue;
        chordVertices.push(
          globeNodes[a].x, globeNodes[a].y, globeNodes[a].z,
          globeNodes[b].x, globeNodes[b].y, globeNodes[b].z
        );
      }
    }

    const chordGeometry = new THREE.BufferGeometry();
    chordGeometry.setAttribute("position", new THREE.Float32BufferAttribute(chordVertices, 3));
    beacon.add(new THREE.LineSegments(chordGeometry, lineMaterial(COLORS.ice, 0.42)));

    /* ---- drifting constellation network of glowing emerald & gold nodes ---- */
    const constellation = new THREE.Group();
    world.add(constellation);

    const constellationNodes = [];
    for (let i = 0; i < 120; i += 1) {
      constellationNodes.push(
        new THREE.Vector3(
          (Math.random() - 0.5) * 58,
          -15 + Math.random() * 32,
          26 - Math.random() * 212
        )
      );
    }

    const netNodePositions = new Float32Array(constellationNodes.length * 3);
    constellationNodes.forEach((node, i) => {
      netNodePositions[i * 3] = node.x;
      netNodePositions[i * 3 + 1] = node.y;
      netNodePositions[i * 3 + 2] = node.z;
    });

    const netNodeGeometry = new THREE.BufferGeometry();
    netNodeGeometry.setAttribute("position", new THREE.BufferAttribute(netNodePositions, 3));

    constellation.add(
      new THREE.Points(
        netNodeGeometry,
        new THREE.PointsMaterial({
          color: COLORS.cobalt,
          size: 1.15,
          map: glowDotTexture,
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          sizeAttenuation: true
        })
      )
    );

    constellation.add(
      new THREE.Points(
        netNodeGeometry,
        new THREE.PointsMaterial({
          color: COLORS.cyan,
          size: 0.75,
          map: glowDotTexture,
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          sizeAttenuation: true
        })
      )
    );

    /* connect nearby nodes into soft constellation lines */
    const netVertices = [];
    for (let a = 0; a < constellationNodes.length; a += 1) {
      let links = 0;
      for (let b = a + 1; b < constellationNodes.length && links < 2; b += 1) {
        if (constellationNodes[a].distanceTo(constellationNodes[b]) > 21) continue;
        netVertices.push(
          constellationNodes[a].x, constellationNodes[a].y, constellationNodes[a].z,
          constellationNodes[b].x, constellationNodes[b].y, constellationNodes[b].z
        );
        links += 1;
      }
    }

    const netGeometry = new THREE.BufferGeometry();
    netGeometry.setAttribute("position", new THREE.Float32BufferAttribute(netVertices, 3));
    constellation.add(new THREE.LineSegments(netGeometry, lineMaterial(COLORS.ice, 0.3)));

    /* ---- developer syntax badges drifting along the scroll path ---- */
    function makeSymbolTexture(label, tint) {
      const size = 128;
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;

      const halo = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
      halo.addColorStop(0, tint + "66");
      halo.addColorStop(0.6, tint + "1f");
      halo.addColorStop(1, tint + "00");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = tint;
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.42;
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, 42, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = 1;
      ctx.fillStyle = tint;
      ctx.font = "600 34px Menlo, Consolas, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, size / 2, size / 2 + 2);

      const texture = new THREE.CanvasTexture(canvas);
      if ("colorSpace" in texture && THREE.SRGBColorSpace) texture.colorSpace = THREE.SRGBColorSpace;
      return texture;
    }

    const devSymbols = [];
    ["</>", "{ }", "01", "=>", "git", "fn()", "[]", "&&"].forEach((label, index) => {
      const texture = makeSymbolTexture(label, index % 2 === 0 ? "#10b981" : "#d4af37");
      if (!texture) return;
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: texture,
          transparent: true,
          opacity: 0.3,
          depthWrite: false,
          blending: THREE.AdditiveBlending
        })
      );
      const scale = 2.1 + ((index * 37) % 10) / 10 * 1.5;
      sprite.scale.set(scale, scale, 1);
      sprite.position.set(
        (index % 2 === 0 ? -1 : 1) * (5.5 + ((index * 53) % 10) / 10 * 7),
        -4 + ((index * 71) % 10) / 10 * 13,
        8 - index * 22 - ((index * 19) % 10)
      );
      world.add(sprite);
      devSymbols.push({
        sprite: sprite,
        baseY: sprite.position.y,
        phase: index * 0.9,
        drift: 0.4 + ((index * 29) % 10) / 10 * 0.5
      });
    });

    /* ---- slowly rotating wireframe polyhedrons in emerald & gold ---- */
    const devPolyhedra = [];
    [
      new THREE.OctahedronGeometry(2.1, 0),
      new THREE.IcosahedronGeometry(1.6, 0),
      new THREE.OctahedronGeometry(1.2, 0),
      new THREE.IcosahedronGeometry(2.3, 0),
      new THREE.OctahedronGeometry(1.7, 0)
    ].forEach((geometry, index) => {
      const group = new THREE.Group();
      group.add(
        new THREE.LineSegments(
          new THREE.WireframeGeometry(geometry),
          lineMaterial(index % 2 === 0 ? COLORS.cobalt : COLORS.cyan, 0.34)
        )
      );
      group.position.set(
        (index % 2 === 0 ? -1 : 1) * (8 + ((index * 41) % 10) / 10 * 9),
        -5 + ((index * 67) % 10) / 10 * 14,
        4 - (index + 1) * 38
      );
      world.add(group);
      devPolyhedra.push({
        group: group,
        spinX: 0.05 + ((index * 23) % 10) / 10 * 0.08,
        spinY: 0.06 + ((index * 31) % 10) / 10 * 0.09,
        baseY: group.position.y,
        phase: index * 1.3
      });
    });

    /* ---- oversized wireframe torus knot drifting off to one side ---- */
    const monolith = new THREE.Mesh(
      new THREE.TorusKnotGeometry(9.5, 2.1, 150, 18, 2, 3),
      themedMaterial(
        new THREE.MeshBasicMaterial({
          color: COLORS.cyan,
          wireframe: true,
          transparent: true,
          opacity: 0.16,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        }),
        COLORS.cyan,
        0.16
      )
    );
    bgScene.add(monolith);

    /* =================================================================
       2. HERO — stylized 3D developer girl coding on a laptop, with
          floating language-icon particles and light motes
       ================================================================= */
    let heroRenderer = null;
    let heroScene = null;
    let heroCamera = null;
    let heroGroup = null;
    let girlGroup = null;
    let laptopGroup = null;
    let screenLight = null;
    let screenFlicker = 0;
    let particles = [];
    let emitterOrigin = null;
    let heroReady = false;
    let heroInView = true;
    let heroLookX = 0;

    if (heroCanvas) {
      heroRenderer = new THREE.WebGLRenderer({
        canvas: heroCanvas,
        alpha: true,
        antialias: true,
        powerPreference: "high-performance"
      });
      heroRenderer.setPixelRatio(getMaxDpr());
      heroRenderer.setClearColor(0x000000, 0);

      heroScene = new THREE.Scene();
      heroCamera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
      heroCamera.position.set(0, 0, 12.4);
      heroCamera.lookAt(0, 0.55, 0);

      heroScene.add(new THREE.AmbientLight(0x064e3b, 2.2));

      const keyLight = new THREE.DirectionalLight(0xd4af37, 2.6);
      keyLight.position.set(5, 4, 6);
      heroScene.add(keyLight);

      const fillLight = new THREE.DirectionalLight(0x34d399, 2);
      fillLight.position.set(-6, -3, 4);
      heroScene.add(fillLight);

      heroGroup = new THREE.Group();
      heroScene.add(heroGroup);

      const halo = glowSprite(8.6, "rgba(52,211,153, 0.55)", "rgba(16,185,129, 0.22)");
      if (halo) {
        halo.position.z = -2;
        heroGroup.add(halo);
        heroGroup.userData.halo = halo;
      }

      // ---- stylized developer girl: doll-like face, typing at the laptop ----
      girlGroup = new THREE.Group();
      girlGroup.scale.setScalar(1.3);
      girlGroup.position.y = -0.15;
      heroGroup.add(girlGroup);

      const skinMat = new THREE.MeshStandardMaterial({ color: 0xf6cdaf, roughness: 0.45, metalness: 0.02 });
      const skinWarm = new THREE.MeshStandardMaterial({ color: 0xefb99a, roughness: 0.5, metalness: 0.02 });
      const hairMat = new THREE.MeshStandardMaterial({ color: 0x231711, roughness: 0.52, metalness: 0.14 });
      const hairSheen = new THREE.MeshStandardMaterial({ color: 0x35241a, roughness: 0.38, metalness: 0.22 });
      const hoodieMat = new THREE.MeshStandardMaterial({ color: 0x0f3d2e, roughness: 0.8, metalness: 0.06, emissive: 0x064e3b, emissiveIntensity: 0.12 });
      const lapelMat = new THREE.MeshStandardMaterial({ color: 0x155b44, roughness: 0.62, metalness: 0.14, emissive: 0x0b3b2c, emissiveIntensity: 0.22 });
      const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.28, metalness: 0.92 });
      const emeraldMat = new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.3, metalness: 0.5, emissive: 0x10b981, emissiveIntensity: 0.38 });
      const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xfdf8f4, roughness: 0.12, metalness: 0.06 });
      const irisMat = new THREE.MeshStandardMaterial({ color: 0x2b1a12, roughness: 0.1, metalness: 0.35 });
      const lashMat = new THREE.MeshStandardMaterial({ color: 0x120c09, roughness: 0.35, metalness: 0.1 });
      const blushMat = new THREE.MeshStandardMaterial({ color: 0xf08a8a, roughness: 1, metalness: 0, transparent: true, opacity: 0.4 });
      const lipMat = new THREE.MeshStandardMaterial({ color: 0xc8697a, roughness: 0.35, metalness: 0.1 });
      const laptopMat = new THREE.MeshStandardMaterial({ color: 0x0c1611, roughness: 0.35, metalness: 0.6, emissive: 0x047857, emissiveIntensity: 0.35 });
      const glossMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

      // smooth tapered limb between two points
      function makeLimb(from, to, rTop, rBottom, mat) {
        const dir = new THREE.Vector3().subVectors(to, from);
        const length = Math.max(0.001, dir.length());
        const limb = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, length, 18, 1, false), mat);
        limb.position.copy(from).add(to).multiplyScalar(0.5);
        limb.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
        return limb;
      }

      /* ---- sculpted doll head ---- */
      const head = new THREE.Group();
      head.position.set(0, 1.58, 0);
      girlGroup.add(head);

      const skull = new THREE.Mesh(new THREE.SphereGeometry(0.5, 40, 32), skinMat);
      skull.scale.set(0.95, 1.06, 0.97);
      head.add(skull);

      const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.26, 24, 18), skinMat);
      jaw.scale.set(1.12, 0.72, 1);
      jaw.position.set(0, -0.28, 0.03);
      head.add(jaw);

      // big expressive eyes with catch-lights and lashes
      for (let side = -1; side <= 1; side += 2) {
        const eye = new THREE.Group();
        eye.position.set(side * 0.17, 0.02, 0.412);
        head.add(eye);

        const white = new THREE.Mesh(new THREE.SphereGeometry(0.088, 24, 18), eyeWhiteMat);
        white.scale.set(1, 1.12, 0.5);
        eye.add(white);

        const iris = new THREE.Mesh(new THREE.SphereGeometry(0.055, 20, 16), irisMat);
        iris.position.set(0, -0.004, 0.032);
        iris.scale.set(1, 1.06, 0.45);
        eye.add(iris);

        const catchLight = new THREE.Mesh(new THREE.SphereGeometry(0.017, 12, 10), glossMat);
        catchLight.position.set(side * -0.021, 0.031, 0.06);
        eye.add(catchLight);

        const catchLight2 = new THREE.Mesh(new THREE.SphereGeometry(0.009, 10, 8), glossMat);
        catchLight2.position.set(side * 0.02, -0.026, 0.056);
        eye.add(catchLight2);

        const lash = new THREE.Mesh(new THREE.TorusGeometry(0.089, 0.011, 8, 22, Math.PI), lashMat);
        lash.position.set(0, 0.008, 0.045);
        eye.add(lash);

        const brow = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.013, 0.015), hairMat);
        brow.position.set(0, 0.118, 0.033);
        brow.rotation.z = side * -0.12;
        eye.add(brow);
      }

      // rosy blush
      for (let side = -1; side <= 1; side += 2) {
        const blush = new THREE.Mesh(new THREE.SphereGeometry(0.075, 18, 14), blushMat);
        blush.scale.set(1.1, 0.62, 0.32);
        blush.position.set(side * 0.235, -0.095, 0.395);
        blush.rotation.y = side * 0.75;
        head.add(blush);
      }

      // small sculpted nose
      const nose = new THREE.Mesh(new THREE.SphereGeometry(0.033, 16, 12), skinWarm);
      nose.scale.set(0.9, 0.8, 0.75);
      nose.position.set(0, -0.055, 0.474);
      head.add(nose);

      // soft friendly smile
      const smile = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.0095, 8, 22, Math.PI * 0.85), lipMat);
      smile.position.set(0, -0.146, 0.458);
      smile.rotation.z = Math.PI;
      smile.rotation.x = -0.12;
      head.add(smile);

      /* ---- layered dark hair with side bangs + high ponytail ---- */
      const hairCap = new THREE.Mesh(
        new THREE.SphereGeometry(0.525, 40, 28, Math.PI / 2 + 0.75, Math.PI * 2 - 1.5, 0, Math.PI * 0.82),
        hairMat
      );
      hairCap.scale.set(1.02, 1.02, 1.01);
      head.add(hairCap);

      const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.4, 28, 22), hairMat);
      hairBack.scale.set(0.9, 1, 0.65);
      hairBack.position.set(0, -0.12, -0.3);
      head.add(hairBack);

      // soft sweep of hair over the forehead
      const fringe = new THREE.Mesh(
        new THREE.SphereGeometry(0.532, 34, 22, Math.PI / 2 - 0.95, 1.9, 0, Math.PI * 0.31),
        hairSheen
      );
      fringe.scale.set(1.01, 1.01, 1);
      head.add(fringe);

      for (let side = -1; side <= 1; side += 2) {
        const bang = new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 18), hairMat);
        bang.scale.set(0.55, 1.2, 0.55);
        bang.position.set(side * 0.34, 0, 0.24);
        bang.rotation.z = side * 0.26;
        head.add(bang);

        const strand = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.5, 8, 12), hairSheen);
        strand.position.set(side * 0.36, -0.3, 0.14);
        strand.rotation.z = side * 0.1;
        head.add(strand);
      }

      const ponyCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.42, -0.28),
        new THREE.Vector3(0.06, 0.24, -0.5),
        new THREE.Vector3(0.16, -0.08, -0.56),
        new THREE.Vector3(0.2, -0.44, -0.42)
      ]);
      const ponytail = new THREE.Mesh(new THREE.TubeGeometry(ponyCurve, 48, 0.125, 12, false), hairMat);
      head.add(ponytail);
      const ponyTip = new THREE.Mesh(new THREE.SphereGeometry(0.125, 20, 16), hairMat);
      ponyTip.position.set(0.2, -0.44, -0.42);
      head.add(ponyTip);
      const hairTie = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.022, 10, 24), goldMat);
      hairTie.position.set(0, 0.42, -0.28);
      hairTie.rotation.x = Math.PI / 2.4;
      head.add(hairTie);

      /* ---- slim gold-rimmed glasses ---- */
      for (let side = -1; side <= 1; side += 2) {
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.011, 8, 28), goldMat);
        rim.position.set(side * 0.17, 0.02, 0.468);
        rim.rotation.y = side * 0.16;
        head.add(rim);

        head.add(
          makeLimb(
            new THREE.Vector3(side * 0.17, 0.02, 0.45),
            new THREE.Vector3(side * 0.44, 0.05, -0.06),
            0.008,
            0.008,
            goldMat
          )
        );
      }

      const bridge = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.2, 10), goldMat);
      bridge.rotation.z = Math.PI / 2;
      bridge.position.set(0, 0.03, 0.474);
      head.add(bridge);

      /* ---- emerald & gold wireless headphones ---- */
      const hpBand = new THREE.Mesh(
        new THREE.TorusGeometry(0.6, 0.032, 10, 48, Math.PI),
        new THREE.MeshStandardMaterial({ color: 0x1b1b1b, roughness: 0.35, metalness: 0.65 })
      );
      hpBand.position.set(0, 0.04, 0);
      head.add(hpBand);

      for (let side = -1; side <= 1; side += 2) {
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.09, 20), emeraldMat);
        cup.rotation.z = Math.PI / 2;
        cup.position.set(side * 0.585, 0.02, 0);
        head.add(cup);

        const cupRing = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.014, 8, 24), goldMat);
        cupRing.rotation.y = Math.PI / 2;
        cupRing.position.set(side * 0.632, 0.02, 0);
        head.add(cupRing);
      }

      /* ---- fitted blazer torso, collar, shoulders ---- */
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.115, 0.2, 16), skinMat);
      neck.position.set(0, 1.04, 0);
      girlGroup.add(neck);

      const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.27, 0.95, 32, 1, false), hoodieMat);
      torso.position.set(0, 0.5, 0);
      girlGroup.add(torso);

      for (let side = -1; side <= 1; side += 2) {
        const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.19, 24, 18), hoodieMat);
        shoulder.scale.set(1, 0.88, 0.95);
        shoulder.position.set(side * 0.35, 0.86, 0.01);
        girlGroup.add(shoulder);
      }

      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.2, 0.13, 20, 1, true), lapelMat);
      collar.position.set(0, 1.02, 0);
      girlGroup.add(collar);

      // clean blazer lapels running down the chest, with slim gold piping
      for (let side = -1; side <= 1; side += 2) {
        girlGroup.add(
          makeLimb(
            new THREE.Vector3(side * 0.02, 0.95, 0.4),
            new THREE.Vector3(side * 0.19, 0.5, 0.33),
            0.045,
            0.028,
            lapelMat
          )
        );
        girlGroup.add(
          makeLimb(
            new THREE.Vector3(side * 0.005, 0.94, 0.43),
            new THREE.Vector3(side * 0.17, 0.51, 0.36),
            0.015,
            0.011,
            goldMat
          )
        );
      }

      /* ---- smooth tapered arms folded down onto the keyboard ---- */
      [
        [new THREE.Vector3(-0.36, 0.86, 0.02), new THREE.Vector3(-0.45, 0.42, 0.26), new THREE.Vector3(-0.27, 0.08, 0.6)],
        [new THREE.Vector3(0.36, 0.86, 0.02), new THREE.Vector3(0.45, 0.42, 0.26), new THREE.Vector3(0.27, 0.08, 0.6)]
      ].forEach((points) => {
        const top = points[0];
        const elbow = points[1];
        const wrist = points[2];
        girlGroup.add(makeLimb(top, elbow, 0.085, 0.062, hoodieMat));
        girlGroup.add(makeLimb(elbow, wrist, 0.06, 0.045, hoodieMat));

        const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 8, 18), goldMat);
        cuff.position.copy(wrist);
        cuff.quaternion.setFromUnitVectors(
          new THREE.Vector3(0, 1, 0),
          new THREE.Vector3().subVectors(wrist, elbow).normalize()
        );
        girlGroup.add(cuff);
      });

      /* ---- articulated hands hovering over the keys ---- */
      const handL = new THREE.Group();
      handL.position.set(-0.225, 0.03, 0.635);
      girlGroup.add(handL);

      const handR = new THREE.Group();
      handR.position.set(0.225, 0.03, 0.635);
      girlGroup.add(handR);

      const fingersL = [];
      const fingersR = [];

      [
        [handL, -1, fingersL],
        [handR, 1, fingersR]
      ].forEach((entry) => {
        const hand = entry[0];
        const side = entry[1];
        const store = entry[2];

        const palm = new THREE.Mesh(new THREE.SphereGeometry(0.095, 20, 16), skinMat);
        palm.scale.set(1.05, 0.55, 1.25);
        hand.add(palm);

        const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.017, 0.05, 6, 10), skinMat);
        thumb.position.set(side * -0.09, -0.005, 0.02);
        thumb.rotation.z = side * 0.7;
        hand.add(thumb);

        for (let f = 0; f < 4; f += 1) {
          const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.055, 6, 10), skinMat);
          finger.position.set(-0.055 + f * 0.037, 0.004, 0.105);
          finger.rotation.x = Math.PI / 2.15;
          hand.add(finger);
          store.push(finger);
        }
      });

      // laptop
      laptopGroup = new THREE.Group();
      girlGroup.add(laptopGroup);
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.06, 1.0), laptopMat);
      base.position.set(0, -0.12, 0.55);
      laptopGroup.add(base);
      const lid = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.95, 0.05), laptopMat);
      lid.position.set(0, 0.4, 0.08);
      lid.rotation.x = -0.32;
      laptopGroup.add(lid);
      const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(1.38, 0.82),
        new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })
      );
      screen.position.set(0, 0.42, 0.11);
      screen.rotation.x = -0.32;
      laptopGroup.add(screen);

      // floating platform
      const platform = new THREE.Mesh(
        new THREE.CylinderGeometry(1.1, 1.25, 0.06, 40),
        new THREE.MeshStandardMaterial({ color: 0x0c1611, roughness: 0.4, metalness: 0.7, emissive: 0x047857, emissiveIntensity: 0.25, transparent: true, opacity: 0.85 })
      );
      platform.position.set(0, -0.62, 0.1);
      girlGroup.add(platform);
      const platformRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.18, 0.012, 8, 120),
        new THREE.MeshBasicMaterial({ color: 0xd4af37, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending })
      );
      platformRing.position.set(0, -0.58, 0.1);
      platformRing.rotation.x = Math.PI / 2;
      girlGroup.add(platformRing);

      // screen light
      screenLight = new THREE.PointLight(0x10b981, 2.2, 6, 2);
      screenLight.position.set(0, 0.55, 0.6);
      girlGroup.add(screenLight);
      const goldLight = new THREE.PointLight(0xd4af37, 1.4, 6, 2);
      goldLight.position.set(0.6, 0.9, 0.9);
      girlGroup.add(goldLight);

      // ---- particle emitter: language icons + light motes ----
      const ICON_URLS = [
        "https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/python/python-original.svg",
        "https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/javascript/javascript-original.svg",
        "https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/react/react-original.svg",
        "https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/nodejs/nodejs-original.svg",
        "https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/mongodb/mongodb-original.svg",
        "https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/dot-net/dot-net-original.svg",
        "https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/csharp/csharp-original.svg",
        "https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/flutter/flutter-original.svg",
        "https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/wordpress/wordpress-plain.svg",
        "https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/html5/html5-original.svg",
        "https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/css3/css3-original.svg",
        "https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/tailwindcss/tailwindcss-original.svg",
        "https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/mysql/mysql-original.svg",
        "https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/git/git-original.svg"
      ];

      function makeBadgeTexture(img) {
        const c = document.createElement("canvas");
        c.width = c.height = 128;
        const ctx = c.getContext("2d");
        if (!ctx) return null;
        const g = ctx.createRadialGradient(64, 64, 10, 64, 64, 64);
        g.addColorStop(0, "rgba(16,185,129,0.0)");
        g.addColorStop(0.55, "rgba(16,185,129,0.25)");
        g.addColorStop(1, "rgba(212,175,55,0.0)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 128, 128);
        ctx.beginPath();
        ctx.arc(64, 64, 46, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(7,10,9,0.55)";
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = "rgba(16,185,129,0.7)";
        ctx.stroke();
        if (img) {
          ctx.drawImage(img, 24, 24, 80, 80);
        }
        const tex = new THREE.CanvasTexture(c);
        if ("colorSpace" in tex && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
        return tex;
      }

      const badgeTextures = ICON_URLS.map(() => null);
      ICON_URLS.forEach((url, i) => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => {
          const tex = makeBadgeTexture(img);
          badgeTextures[i] = tex;
          particles.forEach((p) => {
            if (p.iconIndex === i && p.sprite.material.map !== tex) {
              p.sprite.material.map = tex;
              p.sprite.material.needsUpdate = true;
            }
          });
        };
        img.src = url;
      });

      const moteCanvas = document.createElement("canvas");
      moteCanvas.width = moteCanvas.height = 64;
      const mctx = moteCanvas.getContext("2d");
      if (mctx) {
        const mg = mctx.createRadialGradient(32, 32, 0, 32, 32, 32);
        mg.addColorStop(0, "rgba(255,255,255,1)");
        mg.addColorStop(0.35, "rgba(255,255,255,0.6)");
        mg.addColorStop(1, "rgba(255,255,255,0)");
        mctx.fillStyle = mg;
        mctx.fillRect(0, 0, 64, 64);
      }
      const moteTex = new THREE.CanvasTexture(moteCanvas);
      if ("colorSpace" in moteTex && THREE.SRGBColorSpace) moteTex.colorSpace = THREE.SRGBColorSpace;

      emitterOrigin = new THREE.Vector3(0, 0.85, 0.45);
      const PARTICLE_COUNT = 46;
      const ICON_COUNT = 14;

      for (let i = 0; i < PARTICLE_COUNT; i += 1) {
        const isIcon = i < ICON_COUNT * 2;
        const iconIndex = isIcon ? (i % ICON_COUNT) : -1;
        const spriteMat = new THREE.SpriteMaterial({
          map: iconIndex >= 0 && badgeTextures[iconIndex] ? badgeTextures[iconIndex] : moteTex,
          color: iconIndex >= 0 ? 0xffffff : i % 2 === 0 ? 0x10b981 : 0xd4af37,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          blending: THREE.AdditiveBlending
        });
        const sprite = new THREE.Sprite(spriteMat);
        const scale = iconIndex >= 0 ? 0.42 : 0.08 + Math.random() * 0.06;
        sprite.scale.setScalar(scale);
        heroGroup.add(sprite);
        particles.push({
          sprite,
          iconIndex,
          isIcon,
          phase: Math.random(),
          life: Math.random(),
          maxLife: 2.6 + Math.random() * 1.6,
          vx: (Math.random() - 0.5) * 0.6,
          vy: 0.6 + Math.random() * 0.7,
          vz: 0.2 + Math.random() * 0.5,
          scale
        });
      }

      particles.forEach((p) => {
        p.life = Math.random() * p.maxLife;
        p.sprite.position.copy(emitterOrigin);
        p.sprite.position.x += (Math.random() - 0.5) * 0.3;
        p.sprite.position.z += (Math.random() - 0.5) * 0.3;
      });

      girlGroup.userData.head = head;
      girlGroup.userData.handL = handL;
      girlGroup.userData.handR = handR;
      girlGroup.userData.fingersL = fingersL;
      girlGroup.userData.fingersR = fingersR;
      girlGroup.userData.screen = screen;
      girlGroup.userData.platformRing = platformRing;
      girlGroup.userData.laptop = laptopGroup;

      heroReady = true;
    }

    /* =================================================================
       3. CONTACT — rotating wireframe globe pulsing behind the form
       ================================================================= */
    let contactRenderer = null;
    let contactScene = null;
    let contactCamera = null;
    let contactGroup = null;
    let contactInView = false;

    if (contactCanvas) {
      contactRenderer = new THREE.WebGLRenderer({
        canvas: contactCanvas,
        alpha: true,
        antialias: true,
        powerPreference: "high-performance"
      });
      contactRenderer.setPixelRatio(getMaxDpr());
      contactRenderer.setClearColor(0x000000, 0);

      contactScene = new THREE.Scene();
      contactCamera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
      contactCamera.position.set(0, 0, 8.6);

      contactGroup = new THREE.Group();
      contactScene.add(contactGroup);

      const glow = glowSprite(11, "rgba(212,175,55, 0.32)", "rgba(16,185,129, 0.12)");
      if (glow) {
        glow.position.z = -1.5;
        contactGroup.add(glow);
      }

      contactGroup.add(
        new THREE.LineSegments(
          new THREE.WireframeGeometry(new THREE.SphereGeometry(2.45, 28, 18)),
          lineMaterial(COLORS.cyan, 0.24)
        )
      );

      contactGroup.add(
        new THREE.LineSegments(
          new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(1.82, 1)),
          lineMaterial(COLORS.indigo, 0.32)
        )
      );

      const equator = new THREE.Mesh(
        new THREE.TorusGeometry(2.47, 0.009, 6, 180),
        lineMaterial(COLORS.ice, 0.55)
      );
      equator.rotation.x = Math.PI / 2;
      contactGroup.add(equator);

      const tiltRing = new THREE.Mesh(
        new THREE.TorusGeometry(2.86, 0.007, 6, 180),
        lineMaterial(COLORS.cobalt, 0.4)
      );
      tiltRing.rotation.x = Math.PI * 0.38;
      tiltRing.rotation.y = Math.PI * 0.14;
      contactGroup.add(tiltRing);

      const dotCount = 340;
      const dotPositions = new Float32Array(dotCount * 3);
      for (let i = 0; i < dotCount; i += 1) {
        const phi = Math.acos(2 * Math.random() - 1);
        const theta = Math.random() * Math.PI * 2;
        const radius = 2.46;
        dotPositions[i * 3] = Math.sin(phi) * Math.cos(theta) * radius;
        dotPositions[i * 3 + 1] = Math.cos(phi) * radius;
        dotPositions[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * radius;
      }
      const dotGeometry = new THREE.BufferGeometry();
      dotGeometry.setAttribute("position", new THREE.BufferAttribute(dotPositions, 3));
      contactGroup.add(
        new THREE.Points(
          dotGeometry,
          themedMaterial(
            new THREE.PointsMaterial({
              color: COLORS.ice,
              size: 0.05,
              transparent: true,
              opacity: 0.85,
              depthWrite: false,
              blending: THREE.AdditiveBlending
            }),
            COLORS.ice,
            0.85
          )
        )
      );
    }

    /* =================================================================
       4. Sizing, pointer, scroll & render loop
       ================================================================= */
    let heroSize = 0;
    let contactSize = 0;

    /* the girl sits on the right of the hero on desktop, centred underneath
       the copy on narrow screens */
    const HERO_GIRL_X = 3.2;

    function applyHeroFraming() {
      const wide = window.innerWidth > 1024;
      const targetX = wide ? HERO_GIRL_X : 0;
      if (girlGroup) girlGroup.position.x = targetX;
      if (heroGroup && heroGroup.userData.halo) heroGroup.userData.halo.position.x = targetX;
      if (emitterOrigin) emitterOrigin.x = targetX;
      heroLookX = wide ? HERO_GIRL_X - 1.2 : 0;
      if (heroCamera) heroCamera.lookAt(heroLookX, 0.55, 0);
    }

    function sizeHero() {
      if (!heroRenderer || !heroCanvas) return;
      const frameEl = heroCanvas.parentElement;
      if (!frameEl) return;
      const size = Math.round(Math.max(1, Math.min(frameEl.clientWidth, frameEl.clientHeight)));
      if (Math.abs(size - heroSize) < 1) return;
      heroSize = size;
      heroRenderer.setPixelRatio(getMaxDpr());
      heroRenderer.setSize(size, size, false);
      heroCamera.aspect = 1;
      heroCamera.updateProjectionMatrix();
    }

    function sizeContact() {
      if (!contactRenderer || !contactCanvas) return;
      const width = Math.round(Math.max(1, contactCanvas.clientWidth));
      if (Math.abs(width - contactSize) < 1) return;
      contactSize = width;
      contactRenderer.setPixelRatio(getMaxDpr());
      contactRenderer.setSize(width, width, false);
      contactCamera.aspect = 1;
      contactCamera.updateProjectionMatrix();
    }

    function resize() {
      const width = window.innerWidth;
      const height = Math.max(1, window.innerHeight);

      const nextDpr = getMaxDpr();
      bgRenderer.setPixelRatio(nextDpr);
      bgRenderer.setSize(width, height, false);
      bgCamera.aspect = width / height;
      bgCamera.updateProjectionMatrix();
      starMaterial.uniforms.uPixelRatio.value = nextDpr;

      sizeHero();
      sizeContact();
      applyHeroFraming();
    }

    window.addEventListener("resize", resize);
    resize();

    /* paint the first frame immediately so the canvas is never blank on load */
    if (heroRenderer && heroScene && heroCamera) {
      heroRenderer.render(heroScene, heroCamera);
    }
    bgRenderer.render(bgScene, bgCamera);

    if (heroCanvas && heroCanvas.parentElement && "ResizeObserver" in window) {
      const heroFrameObserver = new ResizeObserver(() => sizeHero());
      heroFrameObserver.observe(heroCanvas.parentElement);
    }

    if (contactCanvas && "ResizeObserver" in window) {
      const contactObserver = new ResizeObserver(() => sizeContact());
      contactObserver.observe(contactCanvas);
    }

    let loopPaused = false;
    let rafId = 0;

    function resumeLoop() {
      if (!loopPaused) return;
      loopPaused = false;
      if (clock && typeof clock.oldTime === "number") {
        clock.oldTime = performance.now();
      }
      rafId = requestAnimationFrame(frame);
    }

    if (heroCanvas && "IntersectionObserver" in window) {
      const heroObserver = new IntersectionObserver(
        (entries) => {
          heroInView = entries[0].isIntersecting;
          if (heroInView) resumeLoop();
        },
        { threshold: 0.01 }
      );
      heroObserver.observe(heroCanvas);
    }

    if (contactCanvas && "IntersectionObserver" in window) {
      const contactObserver = new IntersectionObserver(
        (entries) => {
          contactInView = entries[0].isIntersecting;
          if (contactInView) resumeLoop();
        },
        { threshold: 0.01 }
      );
      contactObserver.observe(contactCanvas);
    }

    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };

    window.addEventListener(
      "pointermove",
      (event) => {
        pointer.tx = (event.clientX / window.innerWidth) * 2 - 1;
        pointer.ty = (event.clientY / window.innerHeight) * 2 - 1;
      },
      { passive: true }
    );

    const scrollState = { value: 0 };

    function readScroll() {
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      scrollState.value = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
    }

    window.addEventListener("scroll", readScroll, { passive: true });
    readScroll();

    /* ---- dual-input engine: mouse parallax + scroll / touch depth ---- */
    const scrollMotion = { y: window.scrollY, velocity: 0, touch: 0, touchY: 0 };

    window.addEventListener(
      "scroll",
      function () {
        const y = window.scrollY;
        scrollMotion.velocity = y - scrollMotion.y;
        scrollMotion.y = y;
      },
      { passive: true }
    );

    window.addEventListener(
      "touchmove",
      function (event) {
        const touch = event.touches[0];
        if (!touch) return;

        const dy = touch.clientY - (scrollMotion.touchY || touch.clientY);
        scrollMotion.touchY = touch.clientY;
        scrollMotion.touch = Math.max(-1, Math.min(1, dy / 26));

        /* a finger drag also steers the parallax where there is no cursor */
        pointer.tx = (touch.clientX / window.innerWidth) * 2 - 1;
        pointer.ty = (touch.clientY / window.innerHeight) * 2 - 1;
      },
      { passive: true }
    );

    const heroBaseZ = 12.4;
    const startZ = 26;
    let camZ = startZ;
    let frameCount = 0;

    /* ---- cinematic scroll flight: damped camera + ambient tone shift ---- */
    const emeraldLight = new THREE.Color(0x10b981);
    const champagneLight = new THREE.Color(0xd4af37);
    const fogEmerald = new THREE.Color(0x04120d);
    const fogChampagne = new THREE.Color(0x14100a);
    const flight = { progress: 0 };

    function frame() {
      frameCount += 1;
      const time = clock.getElapsedTime();

      starMaterial.uniforms.uTime.value = time;

      pointer.x += (pointer.tx - pointer.x) * 0.05;
      pointer.y += (pointer.ty - pointer.y) * 0.05;

      /* scroll / drag energy decays each frame, then feeds depth + roll */
      scrollMotion.velocity *= 0.9;
      scrollMotion.touch *= 0.9;
      const scrollEnergy = Math.min(
        1,
        Math.abs(scrollMotion.velocity) / 34 + Math.abs(scrollMotion.touch)
      );

      /* window.scrollY is damped into one flight progress, so the camera glides
         from the hero to the contact section instead of snapping with the bar */
      flight.progress += (scrollState.value - flight.progress) * 0.055;
      const journey = Math.min(1, Math.max(0, flight.progress));
      const eased = journey * journey * (3 - 2 * journey);

      /* ambient tone breathes emerald -> champagne gold -> emerald again */
      const tone = 0.5 - 0.5 * Math.cos(eased * Math.PI * 2);
      starMaterial.uniforms.uNear.value.copy(emeraldLight).lerp(champagneLight, tone * 0.85);
      starMaterial.uniforms.uFar.value.copy(champagneLight).lerp(emeraldLight, tone * 0.55);
      floorGrid.material.color.copy(emeraldLight).lerp(champagneLight, tone * 0.7);
      ceilingGrid.material.color.copy(emeraldLight).lerp(champagneLight, tone * 0.45);
      bgScene.fog.color.copy(fogEmerald).lerp(fogChampagne, tone);
      if (nebula) nebula.material.opacity = 0.62 + tone * 0.26;

      const targetZ = startZ - eased * 330;
      camZ += (targetZ - camZ) * 0.075;

      bgCamera.position.z = camZ - scrollEnergy * 4.5;
      bgCamera.position.x =
        pointer.x * 2.8 + Math.sin(time * 0.13) * 0.9 + Math.sin(eased * Math.PI) * 1.6;
      bgCamera.position.y =
        -pointer.y * 1.9 +
        Math.cos(time * 0.17) * 0.6 -
        Math.sin(eased * Math.PI) * 2.2 +
        eased * 1.1;
      bgCamera.lookAt(
        pointer.x * 3.6,
        -pointer.y * 2.4 + eased * 1.6,
        camZ - 60
      );
      bgCamera.rotateZ(
        pointer.x * 0.015 +
        scrollEnergy * 0.04 +
        Math.sin(eased * Math.PI) * 0.055 +
        Math.max(-1, Math.min(1, scrollMotion.velocity / 46)) * 0.022
      );

      for (let i = 0; i < crystals.length; i += 1) {
        const crystal = crystals[i];
        const data = crystal.userData;
        crystal.rotation.x += data.spinX * 0.008;
        crystal.rotation.y += data.spinY * 0.008;
        crystal.position.y = data.baseY + Math.sin(time * 0.55 + data.bobPhase) * data.bobAmp;
      }

      for (let i = 0; i < portals.length; i += 1) {
        portals[i].rotation.z += portals[i].userData.spin * 0.004;
      }

      /* the grid crawls forward, so scroll + time read as travel */
      const gridShift = (time * 2.2) % 10;
      floorGrid.position.z = gridShift;
      ceilingGrid.position.z = gridShift;

      /* the big globe rides just ahead of the camera the whole way down */
      beacon.position.z = camZ - 76;
      beacon.position.y = 3 + Math.sin(time * 0.2) * 1.6;
      constellation.rotation.y = Math.sin(time * 0.07) * 0.06 + scrollEnergy * 0.14;
      constellation.position.y = Math.sin(time * 0.13) * 0.8 - scrollEnergy * 0.3;

      // developer badges breathing in the depth of the scene
      for (let i = 0; i < devSymbols.length; i += 1) {
        const symbol = devSymbols[i];
        symbol.sprite.position.y = symbol.baseY + Math.sin(time * 0.42 + symbol.phase) * symbol.drift;
        symbol.sprite.material.opacity = 0.29 + Math.sin(time * 0.7 + symbol.phase) * 0.06;
      }

      // wireframe polyhedrons drifting and turning
      for (let i = 0; i < devPolyhedra.length; i += 1) {
        const solid = devPolyhedra[i];
        solid.group.rotation.x += solid.spinX * 0.016;
        solid.group.rotation.y += solid.spinY * 0.016;
        solid.group.position.y = solid.baseY + Math.sin(time * 0.35 + solid.phase) * 0.9;
      }
      beacon.rotation.y = time * 0.06 + scrollState.value * 1.5;
      beacon.rotation.x = Math.sin(time * 0.12) * 0.14 + pointer.y * 0.18;
      beacon.rotation.z = time * 0.02;

      monolith.position.set(-40 + Math.sin(time * 0.1) * 4, 9, camZ - 195);
      monolith.rotation.y = time * 0.22;
      monolith.rotation.x = time * 0.13;

      if (heroReady && heroRenderer && heroInView) {
        if (frameCount % 30 === 0) sizeHero();

        heroGroup.rotation.y =
          pointer.x * 0.3 + Math.sin(time * 0.16) * 0.06 + scrollEnergy * 0.16;
        heroGroup.rotation.x = pointer.y * 0.22 - scrollEnergy * 0.05;
        heroGroup.position.x = pointer.x * 0.28;
        heroGroup.scale.setScalar(1 + Math.sin(time * 1.15) * 0.012);

        const heroScroll = Math.min(scrollState.value * 4, 1.4);
        heroCamera.position.z = heroBaseZ + heroScroll * 1.6 + scrollEnergy * 0.9;
        heroCamera.position.y = -heroScroll * 0.9;
        heroCamera.lookAt(heroLookX, 0.55, 0);

        if (girlGroup) {
          const ud = girlGroup.userData;

          // gentle breathing + subtle idle sway
          girlGroup.position.y = -0.15 + Math.sin(time * 1.05) * 0.05;
          girlGroup.rotation.z = Math.sin(time * 0.63) * 0.012;

          // head nod as she codes
          if (ud.head) {
            ud.head.rotation.x = Math.sin(time * 0.85) * 0.045 + 0.06;
            ud.head.rotation.y = Math.sin(time * 0.41) * 0.11;
            ud.head.rotation.z = Math.sin(time * 0.52) * 0.025;
            ud.head.position.y = 1.58 + Math.sin(time * 0.85) * 0.012;
          }

          // continuous typing: hands alternate and the fingers tap the keys
          if (ud.handL && ud.handR) {
            const tap = Math.sin(time * 12);
            ud.handL.position.y = 0.03 + Math.max(0, tap) * 0.05;
            ud.handR.position.y = 0.03 + Math.max(0, -tap) * 0.05;

            if (ud.fingersL) {
              for (let f = 0; f < ud.fingersL.length; f += 1) {
                ud.fingersL[f].position.y = 0.004 + Math.sin(time * 12 + f * 0.95) * 0.013;
              }
            }
            if (ud.fingersR) {
              for (let f = 0; f < ud.fingersR.length; f += 1) {
                ud.fingersR[f].position.y = 0.004 + Math.sin(time * 12 + Math.PI + f * 0.95) * 0.013;
              }
            }
          }

          // orbiting platform ring
          if (ud.platformRing) ud.platformRing.rotation.z = time * 0.4;

          // soft screen flicker lighting her face
          if (ud.screen) {
            const flicker = 0.76 + Math.sin(time * 6.7) * 0.05 + Math.sin(time * 3.3) * 0.04;
            ud.screen.material.opacity = flicker;
            if (screenLight) screenLight.intensity = 1.5 + flicker * 1.1;
          }

          // language icons + motes rising in an arc from the screen
          if (emitterOrigin) for (let i = 0; i < particles.length; i += 1) {
            const p = particles[i];
            const t = (time * 0.42 + p.phase) % 1;
            const arc = Math.sin(t * Math.PI * 0.85);

            p.sprite.position.x = emitterOrigin.x + p.vx * t * 3.4 + Math.sin(t * 5 + p.phase * 6) * 0.22;
            p.sprite.position.y = emitterOrigin.y + p.vy * t * 4.2 - 1.1 * t * t;
            p.sprite.position.z = emitterOrigin.z + p.vz * t * 2.2 + arc * 0.5;

            p.sprite.material.opacity = Math.sin(Math.PI * Math.min(1, t * 1.02)) * 0.92;
            p.sprite.scale.setScalar(p.scale * (0.8 + t * 0.5));
          }
        }

        heroRenderer.render(heroScene, heroCamera);
      }

      if (contactRenderer && contactInView) {
        if (frameCount % 30 === 0) sizeContact();
        contactGroup.rotation.y = time * 0.14;
        contactGroup.rotation.x = Math.sin(time * 0.22) * 0.12;
        contactGroup.scale.setScalar(1 + Math.sin(time * 1.05) * 0.025);
        contactRenderer.render(contactScene, contactCamera);
      }

      if (heroInView || frameCount % 2 === 0) {
        bgRenderer.render(bgScene, bgCamera);
      }

      /* pause the full WebGL loop when neither the hero nor the contact
         canvas is visible, so phones stay cool while scrolling the page */
      if (heroInView || contactInView) {
        rafId = requestAnimationFrame(frame);
      } else {
        loopPaused = true;
      }
    }

    if (prefersReduced) {
      starMaterial.uniforms.uTime.value = 1.2;
      if (heroReady) heroRenderer.render(heroScene, heroCamera);
      if (contactRenderer) contactRenderer.render(contactScene, contactCamera);
      bgRenderer.render(bgScene, bgCamera);
      window.addEventListener("resize", () => {
        if (heroReady) heroRenderer.render(heroScene, heroCamera);
        if (contactRenderer) contactRenderer.render(contactScene, contactCamera);
        bgRenderer.render(bgScene, bgCamera);
      });
      return;
    }

    rafId = requestAnimationFrame(frame);
  }

  /* ---------------------------------------------------------------------
     3D Tech Stack: magnetic cursor tilt + sine-wave depth ripple + spotlight
     --------------------------------------------------------------------- */
  (function initTechStack3D() {
    const grid = document.querySelector(".tech-grid");
    if (!grid) return;
    const badges = Array.from(grid.querySelectorAll(".tech-badge"));
    if (!badges.length) return;

    /* CSS owns every badge transform now (infinite 3D float / rotation), so no
       inline transform is ever written here — the badges never freeze. */
    const reduceMotion = prefersReduced;
    const state = badges.map((el, i) => ({
      el,
      index: i,
      cx: 0,
      cy: 0,
      lit: false
    }));

    let mouseX = 0;
    let mouseY = 0;
    let inside = false;
    const RADIUS = 230;

    function measure() {
      const gr = grid.getBoundingClientRect();
      state.forEach((s) => {
        const r = s.el.getBoundingClientRect();
        s.cx = r.left + r.width / 2 - gr.left;
        s.cy = r.top + r.height / 2 - gr.top;
      });
    }
    measure();
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, { passive: true });
    if ("ResizeObserver" in window) {
      new ResizeObserver(measure).observe(grid);
    }

    grid.addEventListener("mouseenter", () => { inside = true; });
    grid.addEventListener("mouseleave", () => {
      inside = false;
      state.forEach((s) => {
        s.el.classList.remove("is-lit");
        s.lit = false;
      });
    });
    grid.addEventListener("mousemove", (event) => {
      const gr = grid.getBoundingClientRect();
      mouseX = event.clientX - gr.left;
      mouseY = event.clientY - gr.top;
    });

    function frame() {
      state.forEach((s) => {
        let shouldBeLit = false;

        if (inside && !reduceMotion) {
          const dx = mouseX - s.cx;
          const dy = mouseY - s.cy;
          if (Math.hypot(dx, dy) < RADIUS) shouldBeLit = true;
        }

        if (shouldBeLit !== s.lit) {
          s.el.classList.toggle("is-lit", shouldBeLit);
          s.lit = shouldBeLit;
        }
      });

      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  })();

  /* ---------------------------------------------------------------------
     Scroll-driven 3D depth — metrics strip, skills cards, creative cards
     --------------------------------------------------------------------- */
  (function initScrollDepthCards() {
    if (prefersReduced) return;

    const cards = Array.prototype.slice.call(
      document.querySelectorAll(".metrics-strip, .skill-card, .creative-card")
    );
    if (!cards.length) return;

    const items = cards.map(function (card, index) {
      const seed = ((index % 5) - 2) * 0.035;
      return {
        card: card,
        seed: card.classList.contains("creative-card") ? -seed : seed,
        lag: (index % 5) * 0.018,
        hold: false,
        rx: 0,
        ry: 0,
        tz: 0,
        sc: 1
      };
    });

    let raf = 0;
    let scrolling = false;
    let scrollTimer = 0;

    function compute(item) {
      const rect = item.card.getBoundingClientRect();
      const vh = window.innerHeight || 1;
      const mid = vh * 0.5;
      const span = mid + rect.height * 0.5;

      let t = (rect.top + rect.height * 0.5 - mid) / span;
      t = Math.max(-1, Math.min(1, t + item.seed));

      /* t > 0 → the card sits below the viewport centre, i.e. still coming in
         from the bottom; t < 0 → it has already passed the centre line. */
      if (t > 0) {
        const k = t;
        return { rx: 14 * k, ry: -4 * k, tz: -30 * k, sc: 1 - 0.05 * k };
      }

      /* scrolling past the top: leaning gently forward */
      const k = -t;
      return { rx: -8 * k, ry: 3.4 * k, tz: -15 * k, sc: 1 - 0.015 * k };
    }

    function step() {
      let settling = false;

      for (let i = 0; i < items.length; i += 1) {
        const item = items[i];
        const target = compute(item);
        const ease = 0.16 - item.lag;

        item.rx += (target.rx - item.rx) * ease;
        item.ry += (target.ry - item.ry) * ease;
        item.tz += (target.tz - item.tz) * ease;
        item.sc += (target.sc - item.sc) * ease;

        if (
          Math.abs(target.rx - item.rx) > 0.02 ||
          Math.abs(target.tz - item.tz) > 0.05 ||
          Math.abs(target.sc - item.sc) > 0.0004
        ) {
          settling = true;
        }

        writeItem(item);
      }

      return settling;
    }

    function frame() {
      const settling = step();
      if (scrolling || settling) raf = window.requestAnimationFrame(frame);
      else raf = 0;
    }

    function writeItem(item) {
      /* while a card is hovered, GSAP's pointer tilt owns its transform */
      if (item.hold) return;
      item.card.style.transform =
        "perspective(1200px) translate3d(0, 0, " + item.tz.toFixed(2) +
        "px) rotateX(" + item.rx.toFixed(2) + "deg) rotateY(" + item.ry.toFixed(2) +
        "deg) scale(" + item.sc.toFixed(4) + ")";
    }

    /* paint the correct depth immediately, then let the loop ease from there */
    function prime() {
      for (let i = 0; i < items.length; i += 1) {
        const item = items[i];
        const target = compute(item);
        item.rx = target.rx;
        item.ry = target.ry;
        item.tz = target.tz;
        item.sc = target.sc;
        writeItem(item);
      }
    }

    function kick() {
      if (!raf) raf = window.requestAnimationFrame(frame);
    }

    window.addEventListener(
      "scroll",
      function () {
        scrolling = true;
        window.clearTimeout(scrollTimer);
        scrollTimer = window.setTimeout(function () {
          scrolling = false;
        }, 160);

        /* write on the scroll event itself, so depth stays correct even when
           requestAnimationFrame is throttled; the loop then eases to rest */
        step();
        kick();
      },
      { passive: true }
    );

    window.addEventListener("resize", function () {
      prime();
      kick();
    });

    prime();

    items.forEach(function (item) {
      item.card.addEventListener("pointerenter", function () {
        item.hold = true;
      });

      item.card.addEventListener("pointerleave", function () {
        window.setTimeout(function () {
          item.hold = false;
          kick();
        }, 620);
      });
    });

    kick();
  })();

  /* ---------------------------------------------------------------------
     Ask Maria AI — dynamic, local, CV-grounded assistant
     --------------------------------------------------------------------- */
  (function initAskMariaAi() {
    const root = document.getElementById("mariaAi");
    const toggle = document.getElementById("mariaAiToggle");
    const panel = document.getElementById("mariaAiPanel");
    const log = document.getElementById("mariaAiLog");
    const form = document.getElementById("mariaAiForm");
    const input = document.getElementById("mariaAiInput");
    const chips = document.getElementById("mariaAiChips");
    const closeBtn = document.getElementById("mariaAiClose");

    if (!root || !toggle || !panel || !log || !form || !input) return;

    /* ---- Live DOM knowledge extraction ---- */
    const liveProjects = [];
    document.querySelectorAll("#projectsGrid .project-card").forEach(function (card) {
      const title = (card.querySelector("h3") || {}).textContent || "";
      const sub = (card.querySelector(".project-sub") || {}).textContent || "";
      const desc = (card.querySelector(".project-desc") || {}).textContent || "";
      const tags = Array.prototype.slice.call(card.querySelectorAll(".tags li")).map(function (li) {
        return (li.textContent || "").trim();
      }).filter(Boolean);
      if (title.trim()) {
        liveProjects.push({ title: title.trim(), sub: sub.trim(), desc: desc.trim(), tags: tags });
      }
    });

    const liveTech = Array.prototype.slice.call(document.querySelectorAll(".tech-badge")).map(function (b) {
      return (b.textContent || "").trim();
    }).filter(Boolean);

    /* ---- Rich knowledge base (always in sync with the page) ---- */
    const FACTS = {
      name: "Maria Ashraf",
      phone: "0327 3880100",
      email: "mariaqueen120@gmail.com",
      github: "MariaMuhammadAshraf",
      linkedin: "maria-arbiani",
      location: "Karachi, PK (PKT, UTC+5)",
      education: "3-year ADSE (Advanced Software Engineering) diploma at Aptech, plus St. Lawrence Govt Girls College",
      experience: [
        "WordPress Intern at Wolke Consultancy — live client websites, custom themes, ACF content, responsive fixes and UI performance.",
        "Jr. Custom Developer at Prime Technology — Elementor builds, theme customisation and frontend polish across breakpoints."
      ]
    };

    const GREETING =
      "Hi, I’m Maria’s assistant ✨ Ask me anything about her projects, tech stack, AI work, experience, education, availability or how to hire her.";

    const FALLBACK =
      "I can answer about Maria’s projects, tech stack, AI skills, experience at Wolke Consultancy and Prime Technology, her Aptech ADSE diploma, live demos, or hiring in Karachi / remote. Try a chip below or ask in your own words.";

    function norm(q) {
      return " " + String(q || "").toLowerCase().replace(/[^a-z0-9+#.\s]/g, " ").replace(/\s+/g, " ") + " ";
    }

    function findProject(name) {
      const low = String(name || "").toLowerCase();
      return liveProjects.find(function (p) {
        const t = p.title.toLowerCase();
        return t.indexOf(low) !== -1 || low.indexOf(t) !== -1;
      });
    }

    function projectText(p, name) {
      const title = p ? p.title : name;
      const sub = p ? p.sub : "";
      const desc = p ? p.desc : "";
      const tags = p && p.tags && p.tags.length ? "Stack: " + p.tags.join(", ") + "." : "";
      const video = /petzilla|help desk/i.test(title) ? "Full video walkthrough available on the card." : "GitHub repo linked on the card.";
      return (title + (sub ? " — " + sub : "") + "\n" + desc + (tags ? "\n" + tags : "") + "\nLive demo on the card. " + video).trim();
    }

    const PROJECT_ACTIONS = [
      { label: "View Projects ↓", type: "projects" },
      { label: "Contact Maria ↓", type: "contact" }
    ];

    function projectsBuild() {
      let text;
      if (liveProjects.length) {
        const lines = liveProjects.map(function (p) { return "• " + p.title + " — " + p.sub; });
        text = "Featured projects:\n" + lines.join("\n") + "\n\nEach card has a Live Demo; PetZilla & Help Desk also have full video walkthroughs. Ask me about any one for details.";
      } else {
        text = "Top full-stack builds:\n• EventSphere — MERN event platform\n• Service Management System — multi-role MERN booking\n• PetZilla — ASP.NET C# pet adoption with AI chatbot\n• Online Help Desk — ASP.NET MVC + SQL Server ticketing\n• AutoTutor — AI learning platform\n• Moonlight Festivals — cultural discovery platform";
      }
      return { text: text, actions: PROJECT_ACTIONS.slice() };
    }

    function stackBuild() {
      const techLine = liveTech.length ? "\nBadges on the page: " + liveTech.join(", ") + "." : "";
      return {
        text: "Core stack: MERN (MongoDB, Express, React, Node.js), Python for AI & automation, ASP.NET / C# with SQL Server, Flutter + Dart, and WordPress with custom themes & ACF.\nFrontend: HTML5, CSS3, Tailwind, Bootstrap. Data & tooling: MySQL, Git/GitHub." + techLine,
        actions: [{ label: "View Projects ↓", type: "projects" }]
      };
    }

    function aiBuild() {
      return {
        text: "AI work: PetZilla’s AI chatbot + preference-based pet matching, and AutoTutor, an AI learning platform. Python is her main language for AI & automation experiments; she builds practical AI features real products need.",
        actions: [{ label: "View Projects ↓", type: "projects" }]
      };
    }

    function eduBuild() {
      return {
        text: "Education: " + FACTS.education + ". St. Lawrence Govt Girls College alongside. Covers software engineering, web & app development, databases and AI fundamentals.",
        actions: [{ label: "Contact Maria ↓", type: "contact" }]
      };
    }

    function expBuild() {
      return {
        text: "Experience:\n• " + FACTS.experience[0] + "\n• " + FACTS.experience[1],
        actions: [{ label: "Contact Maria ↓", type: "contact" }]
      };
    }

    function wpBuild() {
      return {
        text: "WordPress is a client-delivery strength: custom themes, ACF-driven editable content, Elementor builds and responsive fixes, proven on live client sites at Wolke Consultancy and Prime Technology. WooCommerce/PHP also in her toolkit.",
        actions: [{ label: "View Projects ↓", type: "projects" }, { label: "Contact Maria ↓", type: "contact" }]
      };
    }

    function flutterBuild() {
      const p = findProject("LaptopHarbor");
      return {
        text: "Flutter work: " + (p ? projectText(p, "LaptopHarbor") : "LaptopHarbor, a cross-platform Flutter storefront with product catalogues, responsive breakpoints and cart state — one Dart codebase for mobile and web."),
        actions: [{ label: "View Projects ↓", type: "projects" }]
      };
    }

    function aspNetBuild() {
      return {
        text: "ASP.NET / C# projects: PetZilla (AI pet adoption) and the Online Help Desk Management System — both ASP.NET MVC on SQL Server with role-based dashboards and audited ticket workflows.",
        actions: [{ label: "View Projects ↓", type: "projects" }]
      };
    }

    function hireBuild() {
      return {
        text: "Available for full-stack and UI/UX roles — based in " + FACTS.location + ", open to remote.\nEmail: " + FACTS.email + "\nWhatsApp: +92 " + FACTS.phone + "\nGitHub: github.com/" + FACTS.github + "\nLinkedIn: linkedin.com/in/" + FACTS.linkedin + "\nOr use the contact form and she’ll reply directly. Freelance quotes & timelines on request.",
        actions: [{ label: "Contact Maria ↓", type: "contact" }, { label: "Copy Email", type: "copyEmail" }]
      };
    }

    function cvBuild() {
      return {
        text: "You can download her one-page CV from the hero buttons (“Download CV”), or ask her directly at " + FACTS.email + ".",
        actions: [{ label: "Copy Email", type: "copyEmail" }]
      };
    }

    function videoBuild() {
      return {
        text: "PetZilla and Online Help Desk cards each have a “Watch Full Demo ▶” button that opens a full-size glass player with controls; the cards themselves show a click-to-play preview.",
        actions: [{ label: "View Projects ↓", type: "projects" }]
      };
    }

    function uiuxBuild() {
      return {
        text: "UI/UX & branding: responsive, glassmorphic interfaces, Tailwind/Bootstrap, animation and 3D touches. Maria delivers polished frontends across breakpoints (Prime Technology, Wolke Consultancy).",
        actions: [{ label: "View Projects ↓", type: "projects" }, { label: "Contact Maria ↓", type: "contact" }]
      };
    }

    function projectSpecificBuild(name) {
      const p = findProject(name);
      return { text: projectText(p, name), actions: PROJECT_ACTIONS.slice() };
    }

    const INTENTS = [
      { id: "greeting", keys: ["hi", "hello", "hey", "salam", "assalam", "greetings", "good morning", "good evening", "howdy"], build: function () { return { text: "Hi there! 👋 I’m Maria’s AI assistant. I can tell you about her projects, tech stack, AI work, experience, education, or how to hire her. What would you like to know?", actions: [{ label: "View Projects ↓", type: "projects" }, { label: "Contact Maria ↓", type: "contact" }] }; } },
      { id: "projects", keys: ["project", "projects", "portfolio", "work", "built", "demo", "demos", "case", "showcase"], build: projectsBuild },
      { id: "eventsphere", keys: ["eventsphere", "event sphere", "event management", "event platform"], build: function () { return projectSpecificBuild("EventSphere"); } },
      { id: "service", keys: ["service management", "service platform", "booking platform"], build: function () { return projectSpecificBuild("Service Management System"); } },
      { id: "petzilla", keys: ["petzilla", "pet adoption", "pet chatbot", "pet matching"], build: function () { return projectSpecificBuild("PetZilla"); } },
      { id: "helpdesk", keys: ["help desk", "helpdesk", "ticketing", "support platform", "help desk management"], build: function () { return projectSpecificBuild("Online Help Desk Management System"); } },
      { id: "autotutor", keys: ["autotutor", "auto tutor", "tutoring", "study assistant", "ai tutor"], build: function () { return projectSpecificBuild("AutoTutor"); } },
      { id: "moonlight", keys: ["moonlight", "festivals", "cultural discovery"], build: function () { return projectSpecificBuild("Moonlight Festivals"); } },
      { id: "stack", keys: ["stack", "tech", "skills", "technology", "technologies", "language", "languages", "mern", "react", "node", "mongodb", "express", "frontend", "backend", "full stack", "fullstack"], build: stackBuild },
      { id: "ai", keys: ["ai", "artificial", "machine", "chatbot", "automation", "python", "ml", "learning", "intelligent"], build: aiBuild },
      { id: "education", keys: ["education", "study", "diploma", "aptech", "adse", "degree", "college", "learn", "university"], build: eduBuild },
      { id: "experience", keys: ["experience", "job", "intern", "wolke", "prime", "company", "worked", "career", "role history"], build: expBuild },
      { id: "wordpress", keys: ["wordpress", "acf", "cms", "elementor", "php", "woocommerce"], build: wpBuild },
      { id: "flutter", keys: ["flutter", "dart", "mobile", "cross platform", "cross-platform"], build: flutterBuild },
      { id: "aspnet", keys: ["asp", "aspnet", ".net", "c#", "csharp", "sql server", "dotnet", "asp.net"], build: aspNetBuild },
      { id: "hire", keys: ["hire", "contact", "email", "whatsapp", "available", "availability", "remote", "karachi", "location", "timezone", "freelance", "role", "quote", "timeline", "pricing", "budget", "rate", "contract", "hireable"], build: hireBuild },
      { id: "cv", keys: ["cv", "resume", "download"], build: cvBuild },
      { id: "video", keys: ["video", "videos", "recording", "walkthrough", "demo video"], build: videoBuild },
      { id: "uiux", keys: ["ui", "ux", "design", "branding", "interface", "responsive", "glassmorphic"], build: uiuxBuild }
    ];

    function scoreIntent(intent, text) {
      let score = 0;
      intent.keys.forEach(function (key) {
        const k = key.toLowerCase();
        if (text.indexOf(k) !== -1) score += (k.indexOf(" ") !== -1 ? 2 : 1);
      });
      return score;
    }

    function answerFor(question) {
      const text = norm(question);
      let scored = INTENTS.map(function (intent) {
        return { intent: intent, score: scoreIntent(intent, text) };
      }).filter(function (x) { return x.score > 0; }).sort(function (a, b) { return b.score - a.score; });

      if (scored.length > 1) {
        scored = scored.filter(function (x) { return x.intent.id !== "greeting"; });
      }

      if (!scored.length) {
        return { text: FALLBACK, actions: [{ label: "View Projects ↓", type: "projects" }, { label: "Contact Maria ↓", type: "contact" }] };
      }

      const top = scored.slice(0, 3);
      const results = top.map(function (x) { return x.intent.build(question); });

      const uniqueTexts = [];
      results.forEach(function (r) {
        if (uniqueTexts.indexOf(r.text) === -1) uniqueTexts.push(r.text);
      });

      const actionsMap = {};
      const actions = [];
      results.forEach(function (r) {
        (r.actions || []).forEach(function (a) {
          const key = a.label + "|" + a.type;
          if (!actionsMap[key]) { actionsMap[key] = true; actions.push(a); }
        });
      });

      return { text: uniqueTexts.join("\n\n"), actions: actions };
    }

    let closeTimer = 0;

    function addMessage(text, who, actions) {
      const bubble = document.createElement("div");
      bubble.className = "maria-ai__msg maria-ai__msg--" + who;
      const textEl = document.createElement("div");
      textEl.className = "maria-ai__msg-text";
      textEl.textContent = text;
      bubble.appendChild(textEl);
      if (actions && actions.length) {
        const row = document.createElement("div");
        row.className = "maria-ai__actions";
        actions.forEach(function (a) {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "maria-ai__action";
          btn.textContent = a.label;
          btn.dataset.action = a.type;
          if (a.value) btn.dataset.value = a.value;
          row.appendChild(btn);
        });
        bubble.appendChild(row);
      }
      log.appendChild(bubble);
      log.scrollTop = log.scrollHeight;
    }

    function showTyping() {
      const bubble = document.createElement("div");
      bubble.className = "maria-ai__msg maria-ai__msg--bot maria-ai__typing";
      bubble.innerHTML = '<span class="maria-ai__typing-label">Maria AI is typing</span><span class="maria-ai__dots"><i></i><i></i><i></i></span>';
      log.appendChild(bubble);
      log.scrollTop = log.scrollHeight;
      return bubble;
    }

    function runAction(type) {
      if (type === "projects") {
        const el = document.getElementById("projects");
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      } else if (type === "contact") {
        const el = document.getElementById("contact");
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      } else if (type === "copyEmail") {
        const email = FACTS.email;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(email).catch(function () {});
        } else {
          const ta = document.createElement("textarea");
          ta.value = email;
          ta.style.position = "fixed";
          ta.style.opacity = "0";
          document.body.appendChild(ta);
          ta.select();
          try { document.execCommand("copy"); } catch (e) {}
          ta.remove();
        }
      }
    }

    log.addEventListener("click", function (event) {
      const btn = event.target && event.target.closest ? event.target.closest(".maria-ai__action") : null;
      if (!btn) return;
      runAction(btn.dataset.action);
    });

    function ask(raw) {
      const question = String(raw || "").trim();
      if (!question) return;

      addMessage(question, "user");
      input.value = "";

      const typing = showTyping();
      window.setTimeout(function () {
        typing.remove();
        const result = answerFor(question);
        addMessage(result.text, "bot", result.actions);
      }, 450);
    }

    function openPanel() {
      window.clearTimeout(closeTimer);
      if (!log.children.length) addMessage(GREETING, "bot", [{ label: "View Projects ↓", type: "projects" }, { label: "Contact Maria ↓", type: "contact" }]);
      panel.hidden = false;
      void panel.offsetWidth;
      panel.classList.add("is-open");
      toggle.setAttribute("aria-expanded", "true");
      window.setTimeout(function () {
        input.focus({ preventScroll: true });
      }, 70);
    }

    function closePanel() {
      panel.classList.remove("is-open");
      toggle.setAttribute("aria-expanded", "false");
      window.clearTimeout(closeTimer);
      closeTimer = window.setTimeout(function () {
        if (!panel.classList.contains("is-open")) panel.hidden = true;
      }, 280);
    }

    toggle.addEventListener("click", function () {
      if (panel.hidden) openPanel();
      else closePanel();
    });

    if (closeBtn) closeBtn.addEventListener("click", closePanel);

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      ask(input.value);
    });

    if (chips) {
      chips.addEventListener("click", function (event) {
        const button = event.target.closest("button[data-prompt]");
        if (button) ask(button.dataset.prompt);
      });
    }

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && !panel.hidden) closePanel();
    });

    document.addEventListener("pointerdown", function (event) {
      if (panel.hidden) return;
      if (event.target instanceof Element && event.target.closest("#mariaAi")) return;
      closePanel();
    }, { passive: true });
  })();

  /* ---------------------------------------------------------------------
     Tap / click feedback — 3D card lift + language-logo burst
     --------------------------------------------------------------------- */
  (function initTapBurst() {
    if (prefersReduced) return;

    const TARGETS = ".project-card, .exp-card, .creative-card, .btn-primary";
    const ICONS = [
      "python/python-original.svg",
      "react/react-original.svg",
      "javascript/javascript-original.svg",
      "csharp/csharp-original.svg",
      "flutter/flutter-original.svg",
      "wordpress/wordpress-plain.svg"
    ].map(function (path) {
      return "https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/" + path;
    });

    let lastBurst = 0;

    function highlight(card) {
      card.classList.add("is-bursting");
      window.clearTimeout(card.__burstTimer);
      card.__burstTimer = window.setTimeout(function () {
        card.classList.remove("is-bursting");
      }, 640);
    }

    function spawnBurst(x, y) {
      const wrap = document.createElement("div");
      wrap.className = "icon-burst";
      wrap.setAttribute("aria-hidden", "true");

      for (let i = 0; i < 6; i += 1) {
        const angle = (-160 + i * 28) * (Math.PI / 180);
        const distance = 52 + Math.random() * 46;
        const img = document.createElement("img");

        img.className = "icon-burst__item";
        img.src = ICONS[i % ICONS.length];
        img.alt = "";
        img.width = 24;
        img.height = 24;
        img.style.setProperty("--x", x + "px");
        img.style.setProperty("--y", y + "px");
        img.style.setProperty("--bx", (Math.cos(angle) * distance).toFixed(1) + "px");
        img.style.setProperty("--by", (Math.sin(angle) * distance).toFixed(1) + "px");
        img.style.setProperty("--rot", (i % 2 ? -26 : 26) + "deg");
        img.style.setProperty("--delay", i * 26 + "ms");
        wrap.appendChild(img);
      }

      document.body.appendChild(wrap);
      window.setTimeout(function () {
        wrap.remove();
      }, 1300);
    }

    /* press feedback fires immediately (mouse or finger) … */
    document.addEventListener(
      "pointerdown",
      function (event) {
        const target = event.target instanceof Element ? event.target.closest(TARGETS) : null;
        if (target) highlight(target);
      },
      { passive: true }
    );

    /* … while the burst only fires on a real tap/click, never on a drag-scroll */
    document.addEventListener(
      "click",
      function (event) {
        const target = event.target instanceof Element ? event.target.closest(TARGETS) : null;
        if (!target) return;

        const now = performance.now();
        if (now - lastBurst < 240) return;
        lastBurst = now;

        spawnBurst(event.clientX, event.clientY);
      },
      { passive: true }
    );
  })();

  /* ---------------------------------------------------------------------
     Technical toolkit: click a hexagon for its 3D code-identity tag
     --------------------------------------------------------------------- */
  (function initTechIdentityTags() {
    const grid = document.querySelector(".tech-grid");
    if (!grid) return;

    const badges = Array.prototype.slice.call(grid.querySelectorAll(".tech-badge"));
    if (!badges.length) return;

    /* signature snippet + role for each hexagon, keyed by its visible label */
    const DATA = {
      "Python": ["def train_ai():", "AI & Automation"],
      "JavaScript": ["async () => {}", "ES6+ Core Logic"],
      "React.js": ["<App state={live} />", "Component UI"],
      "Node.js": ["app.use('/api')", "REST Runtime"],
      "MongoDB": ["db.collection.find()", "NoSQL Document DB"],
      "ASP.NET": ["[ApiController]", ".NET Enterprise Web"],
      "C#": ["public async Task<>", "OOP Backend"],
      "Flutter": ["Widget build(ctx)", "Cross-Platform App"],
      "WordPress": ["<?php get_field(); ?>", "Custom CMS & ACF"],
      "HTML5": ["<!DOCTYPE html>", "Semantic Structure"],
      "CSS3": ["@keyframes 3d {}", "Spatial Styling"],
      "Tailwind": ["class=\"flex-1 glass\"", "Utility UI Engine"],
      "MySQL": ["SELECT * FROM db;", "Relational Queries"],
      "Git": ["git commit -m \"v1\"", "Version Control"]
    };

    const tag = document.createElement("div");
    tag.className = "tech-tag";
    tag.id = "techTag";
    tag.hidden = true;
    tag.setAttribute("role", "tooltip");
    tag.innerHTML =
      '<span class="tech-tag__eyebrow"><span class="tech-tag__dot" aria-hidden="true"></span>Signature</span>' +
      '<code class="tech-tag__code"></code>' +
      '<span class="tech-tag__role"></span>' +
      '<span class="tech-tag__pointer" aria-hidden="true"></span>';

    /* The pill is a child of the active hexagon, so it inherits the badge's
       layout and can never be left behind by the floating animation. */

    const codeEl = tag.querySelector(".tech-tag__code");
    const roleEl = tag.querySelector(".tech-tag__role");

    let current = null;
    let hideTimer = 0;

    /* CSS centres the pill over the hexagon; this only nudges it back inside
       the viewport on narrow screens, and flips it below when the top edge
       would be cut off. */
    function positionTag() {
      if (!current) return;

      const margin = 8;
      const vw = document.documentElement.clientWidth;
      const vh = window.innerHeight;
      const badgeRect = current.el.getBoundingClientRect();

      tag.style.setProperty("--tag-shift", "0px");
      tag.classList.remove("tech-tag--below");

      /* the active badge is scaled, so a local pixel of shift is magnified on
         screen — measure the real rect and correct twice to be safe */
      for (let pass = 0; pass < 2; pass += 1) {
        const rect = tag.getBoundingClientRect();
        const localWidth = tag.offsetWidth || rect.width || 1;
        const factor = rect.width ? rect.width / localWidth : 1;
        let correction = 0;

        if (rect.left < margin) correction = margin - rect.left;
        else if (rect.right > vw - margin) correction = vw - margin - rect.right;

        if (!correction) break;

        const existing =
          parseFloat(getComputedStyle(tag).getPropertyValue("--tag-shift")) || 0;
        tag.style.setProperty(
          "--tag-shift",
          (existing + correction / factor).toFixed(1) + "px"
        );
      }

      const finalRect = tag.getBoundingClientRect();
      if (
        finalRect.top < margin &&
        badgeRect.bottom + 14 + finalRect.height < vh - margin
      ) {
        tag.classList.add("tech-tag--below");
      }
    }

    function closeTag() {
      if (!current) return;

      const prev = current;
      current = null;
      tag.classList.remove("is-open");
      prev.el.classList.remove("is-active");
      prev.el.setAttribute("aria-expanded", "false");

      window.clearTimeout(hideTimer);
      hideTimer = window.setTimeout(function () {
        if (!current) tag.hidden = true;
      }, 320);
    }

    function openTag(entry) {
      if (current && current.el !== entry.el) {
        current.el.classList.remove("is-active");
        current.el.setAttribute("aria-expanded", "false");
      }

      current = entry;
      window.clearTimeout(hideTimer);
      codeEl.textContent = entry.code;
      roleEl.textContent = entry.role;
      entry.el.classList.add("is-active");
      entry.el.setAttribute("aria-expanded", "true");

      if (tag.parentNode !== entry.el) entry.el.appendChild(tag);
      tag.hidden = false;
      tag.style.setProperty("--tag-shift", "0px");
      /* flush layout so switching between badges replays the pop */
      void tag.offsetWidth;
      tag.classList.add("is-open");
      /* measure only once the opened transform is in effect */
      positionTag();
    }

    const entries = badges.map(function (el) {
      const label = el.querySelector(".tech-badge__name");
      const name = label ? label.textContent.trim() : "";
      const pair = DATA[name];

      el.setAttribute("tabindex", "0");
      el.setAttribute("role", "button");
      el.setAttribute("aria-haspopup", "true");
      el.setAttribute("aria-expanded", "false");
      el.setAttribute("aria-label", name + (pair ? " — " + pair[1] : "") + ": show code identity tag");

      return {
        el: el,
        code: pair ? pair[0] : name,
        role: pair ? pair[1] : "Engineering Stack"
      };
    });

    function toggle(entry) {
      if (current && current.el === entry.el) {
        closeTag();
        return;
      }
      openTag(entry);
    }

    entries.forEach(function (entry) {
      entry.el.addEventListener("click", function () {
        toggle(entry);
      });

      entry.el.addEventListener("keydown", function (event) {
        if (event.key === "Enter" || event.key === " " || event.key === "Spacebar") {
          event.preventDefault();
          toggle(entry);
        }
      });
    });

    document.addEventListener("click", function (event) {
      if (!current) return;
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (target.closest(".tech-badge") || target.closest(".tech-tag")) return;
      closeTag();
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && current) closeTag();
    });

    window.addEventListener("resize", function () {
      if (current) positionTag();
    });
  })();

  /* ---------------------------------------------------------------------
     Command palette (Ctrl K / Cmd K)
     --------------------------------------------------------------------- */
  (function initCommandPalette() {
    const rootEl = document.getElementById("palette");
    const trigger = document.getElementById("paletteTrigger");
    const keysEl = document.getElementById("paletteKeys");
    const input = document.getElementById("paletteInput");
    const list = document.getElementById("paletteList");
    const empty = document.getElementById("paletteEmpty");

    if (!rootEl || !trigger || !input || !list) return;

    const apple = /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent);
    if (keysEl) keysEl.textContent = apple ? "⌘K" : "Ctrl K";

    const GITHUB = "https://github.com/MariaMuhammadAshraf";
    const WHATSAPP = "https://wa.me/923273880100";

    const ICONS = {
      jump: '<path d="M5 12h14M13 6l6 6-6 6" />',
      code: '<path d="m9 7-5 5 5 5M15 7l5 5-5 5" />',
      download: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14" />',
      github: '<path d="M9 19c-4 1.4-4-2.2-6-2.7m12 5.2v-3.4a2.9 2.9 0 0 0-.9-2.3c2.8-.3 4.9-1.4 4.9-5.9a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12 12 0 0 0-6.2 0C5.5 2.2 4.4 2.5 4.4 2.5a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 3 8.9c0 4.5 2.1 5.6 4.9 5.9a2.9 2.9 0 0 0-.9 2.3v3.4" />',
      chat: '<path d="M21 11.6a8 8 0 0 1-8.6 8 8.8 8.8 0 0 1-3.4-.8L4 20.5l1.7-4.6a8 8 0 0 1-1.1-4A8 8 0 0 1 12.6 4h.4a8 8 0 0 1 8 7.6Z" />',
      play: '<path d="M8 5.5v13l11-6.5-11-6.5Z" />',
      mail: '<rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="m4 7 8 6 8-6" />',
      flow: '<rect x="3" y="3" width="7" height="7" rx="1.6" /><rect x="14" y="3" width="7" height="7" rx="1.6" /><rect x="8.5" y="14" width="7" height="7" rx="1.6" /><path d="M6.5 10v2.5h11V10M12 12.5V14" />'
    };

    const EMAIL = "mariaqueen120@gmail.com";

    /* The card buttons own the video modal, so reuse them instead of
       duplicating its state machine here. */
    function playDemo(src) {
      const trigger = document.querySelector(
        '[data-video-demo][data-video-src="' + src + '"]'
      );
      if (!trigger) {
        jumpTo("projects");
        return;
      }
      trigger.click();
    }

    function jumpTo(id) {
      const target = document.getElementById(id);
      if (!target) return;
      target.scrollIntoView({ behavior: prefersReduced ? "auto" : "smooth", block: "start" });
      if (window.history && window.history.replaceState) {
        window.history.replaceState(null, "", "#" + id);
      }
    }

    function downloadCv() {
      const link = document.createElement("a");
      link.href = "Maria_Muhammad_Ashraf_CV.pdf";
      link.download = "Maria_Muhammad_Ashraf_CV.pdf";
      link.rel = "noopener";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }

    const actions = [
      {
        group: "Jump to",
        label: "Featured Projects",
        hint: "Full-stack systems & AI case studies",
        icon: "jump",
        terms: "projects work mern aspnet case study portfolio",
        run: function () { jumpTo("projects"); }
      },
      {
        group: "Jump to",
        label: "3D Tech Ecosystem",
        hint: "Interactive 3D workstation & orbiting languages",
        icon: "jump",
        terms: "3d tech ecosystem laptop workstation orbiting languages interactive webgl",
        run: function () { jumpTo("laptop-3d-showcase"); }
      },
      {
        group: "Jump to",
        label: "Tech Stack",
        hint: "Skills, tools & hexagonal badges",
        icon: "jump",
        terms: "skills stack tech badges tools languages",
        run: function () { jumpTo("skills"); }
      },
      {
        group: "Jump to",
        label: "Engineering Deliverables",
        hint: "5-pillar 3D planning & architecture ribbon",
        icon: "flow",
        terms: "deliverables engineering planning architecture ribbon 3d pillars process",
        run: function () { jumpTo("deliverables-3d-stage"); }
      },
      {
        group: "Jump to",
        label: "Client Websites",
        hint: "Live WordPress builds for clients",
        icon: "jump",
        terms: "client websites wordpress live agency shipped",
        run: function () { jumpTo("client-work"); }
      },
      {
        group: "Jump to",
        label: "Certifications & Credentials",
        hint: "DigiSkills.pk verified certificates & IDs",
        icon: "jump",
        terms: "certifications credentials certificates digiskills verified ids training learning pdf",
        run: function () { jumpTo("certifications-3d"); }
      },
      {
        group: "Actions",
        label: "Download CV",
        hint: "One-page PDF résumé",
        icon: "download",
        terms: "cv resume pdf download hiring recruiter",
        run: downloadCv
      },
      {
        group: "Actions",
        label: "GitHub",
        hint: "github.com/MariaMuhammadAshraf",
        icon: "github",
        terms: "github git repos code open source",
        run: function () { window.open(GITHUB, "_blank", "noopener"); }
      },
      {
        group: "Actions",
        label: "Message on WhatsApp",
        hint: "+92 327 3880100",
        icon: "chat",
        terms: "whatsapp message chat contact phone hire",
        run: function () { window.open(WHATSAPP, "_blank", "noopener"); }
      },
      {
        group: "Actions",
        label: "Email Maria",
        hint: EMAIL,
        icon: "mail",
        terms: "email mail contact reach message hire recruiter",
        run: function () { window.location.href = "mailto:" + EMAIL; }
      },
      {
        group: "Jump to",
        label: "About",
        hint: "Background, focus & approach",
        icon: "jump",
        terms: "about me bio story profile introduction",
        run: function () { jumpTo("about"); }
      },
      {
        group: "Jump to",
        label: "Experience",
        hint: "Roles, internships & creative work",
        icon: "jump",
        terms: "experience work timeline internship career history",
        run: function () { jumpTo("experience"); }
      },
      {
        group: "Jump to",
        label: "Contact",
        hint: "Form, email, WhatsApp & location",
        icon: "jump",
        terms: "contact get in touch reach email form location karachi",
        run: function () { jumpTo("contact"); }
      },
      {
        group: "Video demos",
        label: "CareerMind AI & SkillSwap — full demo",
        hint: "Python & React AI career mentor walkthrough",
        icon: "play",
        terms: "careermind ai skillswap career mentor python react video demo recording walkthrough",
        run: function () { playDemo("./careermind.mp4"); }
      },
      {
        group: "Video demos",
        label: "PetZilla — full demo",
        hint: "AI pet adoption walkthrough",
        icon: "play",
        terms: "petzilla pet adoption ai chatbot video demo recording walkthrough",
        run: function () { playDemo("./petzilla-demo.mp4"); }
      },
      {
        group: "Video demos",
        label: "Online Help Desk — full demo",
        hint: "Ticket & support platform walkthrough",
        icon: "play",
        terms: "help desk helpdesk ticketing support aspnet video demo recording walkthrough",
        run: function () { playDemo("./helpdesk-demo.mp4"); }
      },
      {
        group: "Video demos",
        label: "AutoTutor AI — full demo",
        hint: "AI tutoring & study assistant walkthrough",
        icon: "play",
        terms: "autotutor auto tutor ai tutoring study assistant video demo recording walkthrough",
        run: function () { playDemo("./autotutor.mp4.mp4"); }
      },
      {
        group: "Video demos",
        label: "LaptopHarbor — full demo",
        hint: "Flutter cross-platform store walkthrough",
        icon: "play",
        terms: "laptopharbor laptop harbor flutter ecommerce store video demo recording walkthrough",
        run: function () { playDemo("./laptopharbor.mp4"); }
      }
    ];

    let results = [];
    let active = -1;
    let lastFocus = null;
    let closeTimer = 0;

    function setActive(index) {
      active = index;
      const buttons = Array.prototype.slice.call(list.querySelectorAll(".palette__item"));

      buttons.forEach(function (button, i) {
        button.classList.toggle("is-active", i === index);
        button.setAttribute("aria-selected", i === index ? "true" : "false");
      });

      const current = buttons[index];
      if (!current) {
        input.removeAttribute("aria-activedescendant");
        return;
      }

      input.setAttribute("aria-activedescendant", current.id);

      const box = list.getBoundingClientRect();
      const item = current.getBoundingClientRect();
      if (item.top < box.top) list.scrollTop -= box.top - item.top + 8;
      else if (item.bottom > box.bottom) list.scrollTop += item.bottom - box.bottom + 8;
    }

    function render(query) {
      const needle = query.trim().toLowerCase();

      results = actions.filter(function (action) {
        if (!needle) return true;
        return (action.label + " " + action.hint + " " + action.terms).toLowerCase().indexOf(needle) > -1;
      });

      list.innerHTML = "";
      let group = "";

      results.forEach(function (action, index) {
        if (action.group !== group) {
          group = action.group;
          const heading = document.createElement("li");
          heading.className = "palette__group";
          heading.setAttribute("role", "presentation");
          heading.textContent = group;
          list.appendChild(heading);
        }

        const row = document.createElement("li");
        row.setAttribute("role", "presentation");

        const button = document.createElement("button");
        button.type = "button";
        button.className = "palette__item";
        button.id = "palette-item-" + index;
        button.dataset.index = String(index);
        button.setAttribute("role", "option");
        button.setAttribute("aria-selected", "false");
        button.innerHTML =
          '<span class="palette__ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
          ICONS[action.icon] +
          "</svg></span>" +
          '<span class="palette__label"><strong></strong><span></span></span>' +
          '<span class="palette__enter" aria-hidden="true">↵</span>';

        button.querySelector(".palette__label strong").textContent = action.label;
        button.querySelector(".palette__label span").textContent = action.hint;

        row.appendChild(button);
        list.appendChild(row);
      });

      if (empty) empty.hidden = results.length > 0;
      setActive(results.length ? 0 : -1);
    }

    function run(index) {
      const action = results[index];
      if (!action) return;
      close();
      window.setTimeout(action.run, 60);
    }

    function open() {
      window.clearTimeout(closeTimer);
      lastFocus = document.activeElement;
      rootEl.hidden = false;
      input.value = "";
      render("");
      document.body.classList.add("palette-open");
      window.requestAnimationFrame(function () {
        rootEl.classList.add("is-open");
      });
      input.focus({ preventScroll: true });
    }

    function close() {
      if (rootEl.hidden) return;
      rootEl.classList.remove("is-open");
      document.body.classList.remove("palette-open");
      closeTimer = window.setTimeout(function () {
        rootEl.hidden = true;
      }, 300);
      if (lastFocus && typeof lastFocus.focus === "function") {
        lastFocus.focus({ preventScroll: true });
      }
    }

    trigger.addEventListener("click", function () {
      if (rootEl.hidden) open();
      else close();
    });

    input.addEventListener("input", function () {
      render(input.value);
    });

    list.addEventListener("click", function (event) {
      const button = event.target.closest(".palette__item");
      if (button) run(Number(button.dataset.index));
    });

    list.addEventListener("mousemove", function (event) {
      const button = event.target.closest(".palette__item");
      if (!button) return;
      const index = Number(button.dataset.index);
      if (index !== active) setActive(index);
    });

    rootEl.addEventListener("click", function (event) {
      if (event.target.hasAttribute("data-palette-close")) close();
    });

    document.addEventListener("keydown", function (event) {
      const meta = event.metaKey || event.ctrlKey;

      if (meta && (event.key === "k" || event.key === "K")) {
        event.preventDefault();
        if (rootEl.hidden) open();
        else close();
        return;
      }

      if (rootEl.hidden) return;

      if (event.key === "Escape") {
        event.preventDefault();
        close();
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        setActive(results.length ? (active + 1) % results.length : -1);
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        setActive(results.length ? (active - 1 + results.length) % results.length : -1);
      } else if (event.key === "Home") {
        event.preventDefault();
        setActive(results.length ? 0 : -1);
      } else if (event.key === "End") {
        event.preventDefault();
        setActive(results.length ? results.length - 1 : -1);
      } else if (event.key === "Enter" && active >= 0) {
        event.preventDefault();
        run(active);
      } else if (event.key === "Tab") {
        const focusables = rootEl.querySelectorAll("input, button");
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    });
  })();

  /* ---------------------------------------------------------------------
     Video demo modal (PetZilla & Help Desk recorded walkthroughs)
     --------------------------------------------------------------------- */
  /* ---------------------------------------------------------------------
     System architecture quick view (3-tier flow + role highlights)
     --------------------------------------------------------------------- */
  (function initArchitectureModal() {
    const rootEl = document.getElementById("archModal");
    const titleEl = document.getElementById("archModalTitle");
    const subEl = document.getElementById("archModalSub");
    const flowEl = document.getElementById("archFlow");
    const rolesEl = document.getElementById("archRoles");
    const notesEl = document.getElementById("archNotes");
    const stackEl = document.getElementById("archStack");
    const triggers = Array.prototype.slice.call(document.querySelectorAll("[data-arch]"));

    if (!rootEl || !flowEl || !rolesEl || !notesEl || !triggers.length) return;

    const PROJECTS = {
      eventsphere: {
        title: "EventSphere — System Blueprint",
        sub: "Three role-separated portals on a MERN stack: React client → Express API → MongoDB.",
        tiers: [
          {
            step: "1 · Frontend Layer",
            name: "React Frontend",
            tech: "React 19 · Vite · React Router · Axios",
            points: ["Role-aware routing & guarded views", "Admin, Exhibitor and Attendee dashboards", "Responsive event discovery and booking UI"]
          },
          {
            step: "2 · Backend & API Logic",
            name: "Express REST API",
            tech: "Node.js · Express · JWT · bcrypt",
            points: ["Auth and role middleware on every route", "Event, booth and booking services", "One API contract shared by all three portals"]
          },
          {
            step: "3 · Database & AI Integration",
            name: "MongoDB",
            tech: "MongoDB Atlas · Mongoose schemas",
            points: ["Users, events, booths and bookings", "References link attendees to events", "Indexed queries for listings and filters"]
          }
        ],
        roles: [
          "<strong>Admin panel</strong> — approve exhibitors, publish events and oversee every booking.",
          "<strong>Exhibitor panel</strong> — manage booth profile, showcase offerings and track visitor interest.",
          "<strong>Attendee panel</strong> — browse events, register and keep bookings in one place."
        ],
        notes: [
          "JWT sessions with hashed passwords and server-side role checks.",
          "Three dashboards, one API — a new portal reuses the same service layer.",
          "Shipped as a static Vite build plus a Node API deployment."
        ],
        stack: "React · Vite · Node.js · Express · MongoDB · JWT · Vercel"
      },
      "service-management": {
        title: "Service Management System — System Blueprint",
        sub: "A multi-role service marketplace: React client → Express logic → MongoDB records.",
        tiers: [
          {
            step: "1 · Frontend Layer",
            name: "React Frontend",
            tech: "React · React Router · Axios · CSS",
            points: ["Separate Admin, User and Provider shells", "Booking flows with live status", "Mobile-first responsive layouts"]
          },
          {
            step: "2 · Backend & API Logic",
            name: "Express REST API",
            tech: "Node.js · Express · JWT role guards",
            points: ["Service and booking endpoints", "Provider approval workflow", "Protected routes per role"]
          },
          {
            step: "3 · Database & AI Integration",
            name: "MongoDB",
            tech: "MongoDB Atlas · Mongoose models",
            points: ["Users, providers, services, bookings", "Status history for each request", "Aggregations for dashboards"]
          }
        ],
        roles: [
          "<strong>Admin panel</strong> — approve providers, curate categories and monitor all bookings.",
          "<strong>User panel</strong> — search services, book a provider and follow request status.",
          "<strong>Provider panel</strong> — publish services, accept jobs and manage availability."
        ],
        notes: [
          "One authentication layer issues role-scoped sessions for all three panels.",
          "Booking status transitions are enforced in the API, not the browser.",
          "Deployed frontend and API separately for independent releases."
        ],
        stack: "React · Node.js · Express · MongoDB · JWT · Vercel"
      },
      petzilla: {
        title: "PetZilla — System Blueprint",
        sub: "ASP.NET MVC pet adoption platform with an AI chatbot and preference-based matching.",
        tiers: [
          {
            step: "1 · Frontend Layer",
            name: "Razor Views",
            tech: "ASP.NET MVC views · Bootstrap · JavaScript",
            points: ["Pet catalogue with filters and galleries", "Adoption application forms", "Chat widget docked across pages"]
          },
          {
            step: "2 · Backend & API Logic",
            name: "ASP.NET MVC · C#",
            tech: "C# controllers · AI chatbot + matching service",
            points: ["Adoption workflow and validation", "Chatbot guidance for applicants", "Smart matching on lifestyle answers"]
          },
          {
            step: "3 · Database & AI Integration",
            name: "SQL Server",
            tech: "SQL Server · Entity Framework",
            points: ["Pets, users, listings and applications", "Relational lookups via EF", "Stored adoption history"]
          }
        ],
        roles: [
          "<strong>Admin panel</strong> — manage pets, users, listings and adoption approvals.",
          "<strong>Adopter panel</strong> — browse and filter pets, apply, and ask the AI assistant for guidance.",
          "<strong>Shelter / NGO panel</strong> — publish pets and review incoming applications."
        ],
        notes: [
          "AI assistant answers adoption questions and recommends suitable pets.",
          "Matching scores compare applicant preferences with pet attributes.",
          "Server-rendered MVC keeps the workflow simple to host and maintain."
        ],
        stack: "ASP.NET MVC · C# · SQL Server · Entity Framework · AI chatbot"
      },
      helpdesk: {
        title: "Online Help Desk — System Blueprint",
        sub: "Enterprise ticketing with role-based queues across ASP.NET MVC and SQL Server.",
        tiers: [
          {
            step: "1 · Frontend Layer",
            name: "Razor Views",
            tech: "ASP.NET MVC views · Bootstrap · jQuery",
            points: ["Ticket dashboard with status badges", "Ticket detail, replies and attachments", "Admin reporting screens"]
          },
          {
            step: "2 · Backend & API Logic",
            name: "ASP.NET MVC · C#",
            tech: "C# controllers · Forms auth · workflow rules",
            points: ["Ticket lifecycle and escalation", "Assignment and priority rules", "Role-scoped access to queues"]
          },
          {
            step: "3 · Database & AI Integration",
            name: "SQL Server",
            tech: "SQL Server · EF · audit tables",
            points: ["Tickets, replies, users and categories", "Activity log per ticket", "Reporting queries for workload"]
          }
        ],
        roles: [
          "<strong>Admin panel</strong> — assign tickets, configure categories and review resolution reports.",
          "<strong>Support agent panel</strong> — work the queue, reply and close or escalate issues.",
          "<strong>Employee panel</strong> — raise a ticket, follow progress and reopen if needed."
        ],
        notes: [
          "Every status change is written to an audit trail for accountability.",
          "Priority and category routing keep urgent tickets visible first.",
          "Relational schema keeps reporting fast without a separate warehouse."
        ],
        stack: "ASP.NET MVC · C# · SQL Server · Bootstrap · Entity Framework"
      },
      laptopharbor: {
        title: "LaptopHarbor — System Blueprint",
        sub: "A Flutter storefront: widget layer → state and services → catalogue data.",
        tiers: [
          {
            step: "1 · Frontend Layer",
            name: "Flutter Widgets",
            tech: "Flutter · Dart · responsive layouts",
            points: ["Product grid, filters and detail pages", "Reusable cards and price blocks", "Breakpoints for phone, tablet and desktop"]
          },
          {
            step: "2 · Backend & API Logic",
            name: "State & Service Layer",
            tech: "Dart state management · cart + routing services",
            points: ["Cart and wishlist state", "Navigation and deep links", "Catalogue and search logic"]
          },
          {
            step: "3 · Database & AI Integration",
            name: "Catalogue & Persistence",
            tech: "Product models · JSON catalogue · local storage",
            points: ["Typed product and brand models", "Local persistence for cart state", "Swap-ready data source for an API"]
          }
        ],
        roles: [
          "<strong>Shopper experience</strong> — browse laptops, filter by spec and build a cart.",
          "<strong>Catalogue admin</strong> — maintain products, specs and pricing data.",
          "<strong>Cross-platform delivery</strong> — one Dart codebase serves mobile and web."
        ],
        notes: [
          "Single codebase targets mobile and web from the same widget tree.",
          "Componentised cards and detail views keep new categories cheap to add.",
          "The data source is isolated so a real backend can replace JSON later."
        ],
        stack: "Flutter · Dart · responsive UI · local persistence"
      }
    };

    let lastFocus = null;
    let closeTimer = 0;

    function fillList(el, items) {
      el.innerHTML = "";
      items.forEach(function (item) {
        const li = document.createElement("li");
        li.innerHTML = item;
        el.appendChild(li);
      });
    }

    function render(project) {
      titleEl.textContent = project.title;
      subEl.textContent = project.sub;
      flowEl.innerHTML = "";

      project.tiers.forEach(function (tier) {
        const item = document.createElement("li");
        item.className = "arch-tier";
        item.innerHTML =
          '<span class="arch-tier__step"></span>' +
          '<p class="arch-tier__name"></p>' +
          '<p class="arch-tier__tech"></p>' +
          '<ul class="arch-tier__points"></ul>';

        item.querySelector(".arch-tier__step").textContent = tier.step;
        item.querySelector(".arch-tier__name").textContent = tier.name;
        item.querySelector(".arch-tier__tech").textContent = tier.tech;
        item.querySelector(".arch-tier__points").innerHTML = tier.points
          .map(function (point) {
            return "<li>" + point + "</li>";
          })
          .join("");

        flowEl.appendChild(item);
      });

      fillList(rolesEl, project.roles);
      fillList(notesEl, project.notes);
      stackEl.textContent = "Stack — " + project.stack;
    }

    function open(key) {
      const project = PROJECTS[key];
      if (!project) return;

      window.clearTimeout(closeTimer);
      lastFocus = document.activeElement;
      render(project);
      rootEl.hidden = false;
      document.body.classList.add("arch-open");
      void rootEl.offsetWidth;
      rootEl.classList.add("is-open");

      const closeBtn = rootEl.querySelector(".arch-modal__close");
      if (closeBtn) closeBtn.focus({ preventScroll: true });
    }

    function close() {
      if (rootEl.hidden) return;

      rootEl.classList.remove("is-open");
      document.body.classList.remove("arch-open");
      closeTimer = window.setTimeout(function () {
        rootEl.hidden = true;
      }, 340);

      if (lastFocus && typeof lastFocus.focus === "function") {
        lastFocus.focus({ preventScroll: true });
      }
    }

    triggers.forEach(function (button) {
      button.addEventListener("click", function (event) {
        /* let Live Demo / GitHub links and videos handle their own clicks */
        if (event.target.closest("a, video")) return;
        /* one click, one modal: never let a parent card handler interfere */
        event.preventDefault();
        event.stopPropagation();
        open(button.dataset.arch);
      });
    });

    rootEl.addEventListener("click", function (event) {
      if (event.target === rootEl || event.target.hasAttribute("data-arch-close")) {
        close();
      }
    });

    document.addEventListener("keydown", function (event) {
      if (rootEl.hidden) return;

      if (event.key === "Escape") {
        event.preventDefault();
        close();
        return;
      }

      if (event.key !== "Tab") return;

      const focusables = Array.prototype.slice
        .call(rootEl.querySelectorAll("button"))
        .filter(function (el) {
          return !el.disabled && el.tabIndex !== -1;
        });

      if (!focusables.length) return;

      const first = focusables[0];
      const last = focusables[focusables.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });
  })();

  (function initVideoModal() {
    const rootEl = document.getElementById("videoModal");
    const player = document.getElementById("videoModalPlayer");
    const titleEl = document.getElementById("videoModalTitle");
    const triggers = Array.prototype.slice.call(
      document.querySelectorAll("[data-video-demo]")
    );

    if (!rootEl || !player || !titleEl || !triggers.length) return;

    let lastFocus = null;
    let closeTimer = 0;

    function open(src, title) {
      if (!src) return;
      window.clearTimeout(closeTimer);
      lastFocus = document.activeElement;

      if (player.getAttribute("src") !== src) player.setAttribute("src", src);
      titleEl.textContent = title || "Project video demo";

      rootEl.hidden = false;
      document.body.classList.add("video-open");
      /* flush the hidden state so the glass panel animates in */
      void rootEl.offsetWidth;
      rootEl.classList.add("is-open");

      const playing = player.play();
      if (playing && typeof playing.catch === "function") {
        playing.catch(function () {});
      }

      const closeBtn = rootEl.querySelector(".video-modal__close");
      if (closeBtn) closeBtn.focus({ preventScroll: true });
    }

    function close() {
      if (rootEl.hidden) return;

      /* never let audio keep playing behind a closed modal */
      player.pause();
      try {
        player.currentTime = 0;
      } catch (error) {
        /* the stream may not be seekable yet */
      }

      rootEl.classList.remove("is-open");
      document.body.classList.remove("video-open");
      closeTimer = window.setTimeout(function () {
        rootEl.hidden = true;
      }, 340);

      if (lastFocus && typeof lastFocus.focus === "function") {
        lastFocus.focus({ preventScroll: true });
      }
    }

    triggers.forEach(function (button) {
      button.addEventListener("click", function (event) {
        /* a link or a video inside the card keeps its own click behaviour */
        if (event.target.closest("a, video")) return;
        /* one click, one modal: never let a parent card handler interfere */
        event.preventDefault();
        event.stopPropagation();
        open(button.dataset.videoSrc, button.dataset.videoTitle);
      });
    });

    rootEl.addEventListener("click", function (event) {
      if (event.target === rootEl || event.target.hasAttribute("data-video-close")) {
        close();
      }
    });

    document.addEventListener("keydown", function (event) {
      if (rootEl.hidden) return;

      if (event.key === "Escape") {
        event.preventDefault();
        close();
        return;
      }

      if (event.key !== "Tab") return;

      const focusables = Array.prototype.slice
        .call(rootEl.querySelectorAll("button, video"))
        .filter(function (el) {
          return !el.disabled && el.tabIndex !== -1;
        });

      if (!focusables.length) return;

      const first = focusables[0];
      const last = focusables[focusables.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });
  })();

  try {
    initWebGL();
  } catch (error) {
    document.body.classList.add("no-webgl");
    if (window.console && console.warn) {
      console.warn("3D scene unavailable:", error);
    }
  }
})();

/* -----------------------------------------------------------------------
   LIVE 3D CARD WAVE — scroll-linked float + tilt on the 4 About cards.
   Writes CSS variables only, so the resting curve, hover states and the
   obsidian-gold surface stay untouched.
   --------------------------------------------------------------------- */
(function initCardWaveMotion() {
  const cards = Array.from(document.querySelectorAll(".about-cards .about-card"));
  if (!cards.length) return;

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (reducedMotion.matches) return;

  const MAX_FLOAT = 14;
  const MAX_TILT_X = 10;
  const MAX_TILT_Y = 3.2;
  const PHASE = Math.PI * 0.5;
  let viewportHeight = window.innerHeight || 800;
  let ticking = false;

  cards.forEach((card, index) => {
    card.style.willChange = "transform";
    card.dataset.wavePhase = index % 2 === 0 ? "0" : "1";
  });

  function update() {
    ticking = false;
    viewportHeight = window.innerHeight || viewportHeight;

    for (let i = 0; i < cards.length; i += 1) {
      const card = cards[i];
      const rect = card.getBoundingClientRect();

      if (rect.bottom < -240 || rect.top > viewportHeight + 240) continue;

      const center = rect.top + rect.height / 2;
      const raw = (viewportHeight / 2 - center) / (viewportHeight * 0.75);
      const progress = Math.max(-1, Math.min(1, raw));
      const phase = card.dataset.wavePhase === "1" ? PHASE : 0;

      const floatY = Math.sin(progress * Math.PI + phase) * MAX_FLOAT;
      const tiltX = progress * MAX_TILT_X;
      const tiltY = Math.cos(progress * 2.4 + phase) * MAX_TILT_Y;

      card.style.setProperty("--wave-y", floatY.toFixed(2) + "px");
      card.style.setProperty("--wave-rx", tiltX.toFixed(2) + "deg");
      card.style.setProperty("--wave-ry", tiltY.toFixed(2) + "deg");
    }
  }

  function requestUpdate() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(update);
  }

  window.addEventListener("scroll", requestUpdate, { passive: true });
  window.addEventListener(
    "resize",
    function () {
      viewportHeight = window.innerHeight || viewportHeight;
      requestUpdate();
    },
    { passive: true }
  );

  requestUpdate();
})();

/* -----------------------------------------------------------------------
   3D LAPTOP SHOWCASE — a levitating laptop sculpture with 12 orbiting
   language badges. Every texture is painted on an HTML5 canvas at runtime
   (no external assets), so the badges always render. The scene is fully
   transparent, pauses when off screen and stays static for reduced motion.
   --------------------------------------------------------------------- */
(function initLaptop3DShowcase() {
  const canvas = document.getElementById("laptop3dCanvas");
  if (!canvas || typeof THREE === "undefined") return;

  const section = document.getElementById("laptop-3d-showcase") || canvas;
  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const GOLD = 0xd4af37;
  const EMERALD = 0x10b981;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas: canvas,
      alpha: true,
      antialias: true
    });
  } catch (error) {
    return;
  }

  renderer.setPixelRatio(window.matchMedia("(max-width: 768px)").matches ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setClearColor(0x000000, 0);
  if ("outputColorSpace" in renderer && THREE.SRGBColorSpace) {
    renderer.outputColorSpace = THREE.SRGBColorSpace;
  }

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
  camera.position.set(0, 2.2, 5.6);
  camera.lookAt(0, 1.65, 0);

  /* ---------------- emerald + gold lighting ---------------- */
  scene.add(new THREE.AmbientLight(0x93a8a0, 1.0));

  const keyLight = new THREE.DirectionalLight(0xffe9b0, 2.2);
  keyLight.position.set(3.4, 4.2, 4.6);
  scene.add(keyLight);

  const emeraldLight = new THREE.PointLight(EMERALD, 26, 12, 2);
  emeraldLight.position.set(-3.2, 1.8, 2.4);
  scene.add(emeraldLight);

  const goldRim = new THREE.PointLight(GOLD, 20, 14, 2);
  goldRim.position.set(2.6, 2.8, -3.2);
  scene.add(goldRim);

  function makeTexture(canvasEl) {
    const texture = new THREE.CanvasTexture(canvasEl);
    if ("colorSpace" in texture && THREE.SRGBColorSpace) {
      texture.colorSpace = THREE.SRGBColorSpace;
    }
    const maxAniso = renderer.capabilities && renderer.capabilities.getMaxAnisotropy
      ? renderer.capabilities.getMaxAnisotropy()
      : 4;
    texture.anisotropy = Math.min(8, maxAniso);
    return texture;
  }

  function roundRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }

  /* ---------------- keyboard deck texture ---------------- */
  function makeKeyboardTexture() {
    const w = 512;
    const h = 360;
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d");
    if (!ctx) return null;

    ctx.fillStyle = "rgba(5, 12, 10, 0.96)";
    roundRect(ctx, 0, 0, w, h, 26);
    ctx.fill();

    const cols = 12;
    const rows = 4;
    const padX = 34;
    const padY = 24;
    const gap = 6;
    const kw = (w - padX * 2 - gap * (cols - 1)) / cols;
    const kh = 32;

    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        const x = padX + col * (kw + gap);
        const y = padY + row * (kh + gap);

        ctx.fillStyle = "rgba(10, 24, 19, 0.95)";
        roundRect(ctx, x, y, kw, kh, 5);
        ctx.fill();

        ctx.lineWidth = 1.3;
        ctx.strokeStyle = "rgba(16, 185, 129, 0.5)";
        ctx.stroke();

        ctx.fillStyle = "rgba(212, 175, 55, 0.8)";
        ctx.fillRect(x + kw * 0.3, y + kh * 0.46, kw * 0.4, 1.8);
      }
    }

    /* spacebar + trackpad strip so the deck reads as a real laptop */
    ctx.fillStyle = "rgba(10, 24, 19, 0.9)";
    roundRect(ctx, padX + kw * 2.2, h - 74, kw * 7.6, 24, 5);
    ctx.fill();
    ctx.strokeStyle = "rgba(16, 185, 129, 0.45)";
    ctx.lineWidth = 1.3;
    ctx.stroke();

    ctx.fillStyle = "rgba(12, 28, 23, 0.9)";
    roundRect(ctx, w / 2 - kw * 2.1, h - 38, kw * 4.2, 26, 6);
    ctx.fill();
    ctx.strokeStyle = "rgba(212, 175, 55, 0.32)";
    ctx.stroke();

    return makeTexture(c);
  }

  /* ---------------- holographic UI card texture ---------------- */
  function makeHoloPanelTexture() {
    const w = 256;
    const h = 160;
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d");
    if (!ctx) return null;

    ctx.clearRect(0, 0, w, h);

    ctx.strokeStyle = "rgba(155, 236, 197, 0.85)";
    ctx.lineWidth = 2.5;
    roundRect(ctx, 5, 5, w - 10, h - 10, 16);
    ctx.stroke();

    ctx.fillStyle = "rgba(212, 175, 55, 0.9)";
    ctx.fillRect(24, 26, 74, 6);
    ctx.fillStyle = "rgba(155, 236, 197, 0.55)";
    ctx.fillRect(24, 42, 116, 4);

    const bars = [0.42, 0.66, 0.5, 0.82, 0.58, 0.72];
    bars.forEach(function (value, i) {
      const barWidth = 22;
      const x = 24 + i * (barWidth + 10);
      const barHeight = value * 62;
      ctx.fillStyle = i % 2 === 0 ? "rgba(16, 185, 129, 0.85)" : "rgba(243, 211, 122, 0.8)";
      ctx.fillRect(x, h - 30 - barHeight, barWidth, barHeight);
    });

    ctx.strokeStyle = "rgba(155, 236, 197, 0.3)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(24, h - 30);
    ctx.lineTo(w - 24, h - 30);
    ctx.stroke();

    return makeTexture(c);
  }

  /* ---------------- screen display texture ---------------- */
  function makeDisplayTexture() {
    const w = 1024;
    const h = 640;
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d");
    if (!ctx) return null;

    const bg = ctx.createLinearGradient(0, 0, w * 0.45, h);
    bg.addColorStop(0, "#03120d");
    bg.addColorStop(0.55, "#062018");
    bg.addColorStop(1, "#020b09");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const glow = ctx.createRadialGradient(w * 0.3, h * 0.4, 0, w * 0.3, h * 0.4, w * 0.6);
    glow.addColorStop(0, "rgba(16, 185, 129, 0.3)");
    glow.addColorStop(0.55, "rgba(16, 185, 129, 0.08)");
    glow.addColorStop(1, "rgba(16, 185, 129, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    /* editor chrome */
    ["#D4AF37", "#34D399", "rgba(155, 236, 197, 0.45)"].forEach(function (color, i) {
      ctx.beginPath();
      ctx.arc(74 + i * 30, 62, 8, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    });

    ctx.font = "500 22px 'JetBrains Mono', ui-monospace, Consolas, monospace";
    ctx.fillStyle = "rgba(212, 175, 55, 0.72)";
    ctx.fillText("~/maria/engine • main", 190, 70);

    /* golden </> mark */
    ctx.font = "700 132px 'JetBrains Mono', ui-monospace, Consolas, monospace";
    ctx.fillStyle = "#F3D37A";
    ctx.shadowColor = "rgba(212, 175, 55, 0.85)";
    ctx.shadowBlur = 32;
    ctx.fillText("</>", 72, 226);
    ctx.shadowBlur = 0;

    /* golden + mint code lines */
    const lines = [
      "const maria = {",
      "  stack: ['MERN', 'Python', 'ASP.NET'],",
      "  focus: 'full-stack systems',",
      "  ships: 'production'",
      "};",
      "deploy(maria);"
    ];
    ctx.font = "500 29px 'JetBrains Mono', ui-monospace, Consolas, monospace";
    lines.forEach(function (line, i) {
      ctx.fillStyle = i === 0 || i === 4 ? "#F3D37A" : "rgba(155, 236, 197, 0.92)";
      ctx.fillText(line, 78, 306 + i * 42);
    });

    /* signature strip */
    ctx.strokeStyle = "rgba(212, 175, 55, 0.34)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(78, h - 104);
    ctx.lineTo(w - 78, h - 104);
    ctx.stroke();

    try {
      ctx.letterSpacing = "6px";
    } catch (error) {
      /* letterSpacing is optional */
    }
    ctx.font = "700 27px 'Inter', 'Segoe UI', Arial, sans-serif";
    ctx.fillStyle = "#D4AF37";
    ctx.shadowColor = "rgba(212, 175, 55, 0.6)";
    ctx.shadowBlur = 16;
    ctx.fillText("MARIA ASHRAF • DEV ENGINE", 78, h - 52);
    ctx.shadowBlur = 0;
    try {
      ctx.letterSpacing = "0px";
    } catch (error) {
      /* noop */
    }

    /* glass reflection sweep */
    const sweep = ctx.createLinearGradient(0, 0, w, h);
    sweep.addColorStop(0, "rgba(255, 255, 255, 0.05)");
    sweep.addColorStop(0.35, "rgba(255, 255, 255, 0)");
    sweep.addColorStop(1, "rgba(255, 255, 255, 0.02)");
    ctx.fillStyle = sweep;
    ctx.fillRect(0, 0, w, h);

    return makeTexture(c);
  }

  /* ---------------- orbiting badge medallions ---------------- */
  function iconBox(image, box) {
    const iw = image.naturalWidth || image.width || 1;
    const ih = image.naturalHeight || image.height || 1;
    const ratio = iw / ih;
    let width = box;
    let height = box;

    if (ratio >= 1) height = box / ratio;
    else width = box * ratio;

    return { width: width, height: height };
  }

  function drawIcon(ctx, image, cx, cy, box) {
    const dims = iconBox(image, box);
    ctx.drawImage(image, cx - dims.width / 2, cy - dims.height / 2, dims.width, dims.height);
  }

  /* WordPress ships as a black glyph, so it is recoloured champagne gold */
  function drawTintedIcon(ctx, image, cx, cy, box, color) {
    const dims = iconBox(image, box);
    const layerSize = Math.max(2, Math.ceil(box));
    const layer = document.createElement("canvas");
    layer.width = layer.height = layerSize;
    const lctx = layer.getContext("2d");

    if (!lctx) {
      drawIcon(ctx, image, cx, cy, box);
      return;
    }

    lctx.drawImage(image, 0, 0, layerSize, layerSize);
    lctx.globalCompositeOperation = "source-in";
    lctx.fillStyle = color;
    lctx.fillRect(0, 0, layerSize, layerSize);

    ctx.drawImage(layer, cx - dims.width / 2, cy - dims.height / 2, dims.width, dims.height);
  }

  /* the medallion base is painted first, then the real logo replaces it */
  function paintMedallion(ctx, entry, icon) {
    const size = ctx.canvas.width || 256;
    const cx = size / 2;
    const cy = size / 2;
    const r = size * 0.4;

    ctx.clearRect(0, 0, size, size);

    /* luminous frosted-glass backing */
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    const glass = ctx.createRadialGradient(cx, cy - r * 0.5, r * 0.08, cx, cy, r);
    glass.addColorStop(0, "rgba(64, 112, 97, 0.98)");
    glass.addColorStop(0.38, "rgba(31, 64, 55, 0.97)");
    glass.addColorStop(0.72, "rgba(14, 36, 30, 0.97)");
    glass.addColorStop(1, "rgba(7, 18, 14, 0.97)");
    ctx.fillStyle = glass;
    ctx.fill();

    /* frosted sheen across the top half */
    const sheen = ctx.createLinearGradient(cx, cy - r, cx, cy + r * 0.25);
    sheen.addColorStop(0, "rgba(255, 255, 255, 0.24)");
    sheen.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = sheen;
    ctx.fill();

    /* outer champagne gold halo */
    const ring = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    ring.addColorStop(0, "#F3D37A");
    ring.addColorStop(0.45, "#D4AF37");
    ring.addColorStop(1, "#F8EFC9");
    ctx.lineWidth = 7;
    ctx.strokeStyle = ring;
    ctx.shadowColor = "rgba(212, 175, 55, 0.9)";
    ctx.shadowBlur = 22;
    ctx.stroke();
    ctx.shadowBlur = 0;

    /* inner emerald halo */
    ctx.beginPath();
    ctx.arc(cx, cy, r - 11, 0, Math.PI * 2);
    ctx.lineWidth = 3.4;
    ctx.strokeStyle = "rgba(16, 185, 129, 0.95)";
    ctx.shadowColor = "rgba(16, 185, 129, 0.9)";
    ctx.shadowBlur = 14;
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.beginPath();
    ctx.arc(cx, cy, r - 17, 0, Math.PI * 2);
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = "rgba(243, 211, 122, 0.45)";
    ctx.stroke();

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r - 6, 0, Math.PI * 2);
    ctx.clip();

    if (icon) {
      /* soft emerald halo so every logo reads on the dark medallion */
      const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      halo.addColorStop(0, "rgba(155, 236, 197, 0.24)");
      halo.addColorStop(0.45, "rgba(16, 185, 129, 0.16)");
      halo.addColorStop(1, "rgba(16, 185, 129, 0)");
      ctx.fillStyle = halo;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

      const box = size * 0.52;
      if (entry && entry.tint) drawTintedIcon(ctx, icon, cx, cy, box, entry.tint);
      else drawIcon(ctx, icon, cx, cy, box);
    } else {
      /* offline / blocked-CDN fallback */
      ctx.fillStyle = "#F6EFD8";
      ctx.font = "700 44px 'Inter', 'Segoe UI', Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.shadowColor = "rgba(0, 0, 0, 0.85)";
      ctx.shadowBlur = 8;
      ctx.fillText(entry.label, cx, cy + 2, r * 1.4);
      ctx.shadowBlur = 0;
    }

    ctx.restore();
  }

  /* ---------------- holographic pedestal ---------------- */
  const pedestal = new THREE.Group();
  pedestal.position.set(0, 0.45, 0);
  scene.add(pedestal);

  const pedestalGlowTexture = (function () {
    const s = 256;
    const c = document.createElement("canvas");
    c.width = c.height = s;
    const ctx = c.getContext("2d");
    if (!ctx) return null;

    const grad = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    grad.addColorStop(0, "rgba(16, 185, 129, 0.45)");
    grad.addColorStop(0.55, "rgba(16, 185, 129, 0.16)");
    grad.addColorStop(0.82, "rgba(212, 175, 55, 0.1)");
    grad.addColorStop(1, "rgba(212, 175, 55, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, s, s);

    return makeTexture(c);
  })();

  const pedestalGlow = new THREE.Mesh(
    new THREE.CircleGeometry(2.1, 96),
    new THREE.MeshBasicMaterial({
      map: pedestalGlowTexture || null,
      color: pedestalGlowTexture ? 0xffffff : EMERALD,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    })
  );
  pedestalGlow.rotation.x = -Math.PI / 2;
  pedestal.add(pedestalGlow);

  const ringEmerald = new THREE.Mesh(
    new THREE.RingGeometry(1.52, 1.68, 128),
    new THREE.MeshBasicMaterial({
      color: EMERALD,
      transparent: true,
      opacity: 0.5,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    })
  );
  ringEmerald.rotation.x = -Math.PI / 2;
  ringEmerald.position.y = 0.01;
  pedestal.add(ringEmerald);

  const ringGold = new THREE.Mesh(
    new THREE.RingGeometry(1.9, 1.97, 128),
    new THREE.MeshBasicMaterial({
      color: GOLD,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    })
  );
  ringGold.rotation.x = -Math.PI / 2;
  ringGold.position.y = 0.012;
  pedestal.add(ringGold);

  /* dashed gold arc halo so the pedestal reads as a live holo base */
  const pedestalDashes = new THREE.Group();
  pedestal.add(pedestalDashes);

  const dashMaterial = new THREE.MeshBasicMaterial({
    color: 0xf3d37a,
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  const DASH_COUNT = 16;
  for (let i = 0; i < DASH_COUNT; i += 1) {
    const arc = new THREE.Mesh(
      new THREE.RingGeometry(
        1.72,
        1.79,
        12,
        1,
        (i / DASH_COUNT) * Math.PI * 2,
        0.16
      ),
      dashMaterial
    );
    arc.rotation.x = -Math.PI / 2;
    arc.position.y = 0.014;
    pedestalDashes.add(arc);
  }

  const laptop = new THREE.Group();
  laptop.position.set(0, 0.95, 0);
  laptop.rotation.y = -0.18;
  laptop.scale.setScalar(1.18);
  scene.add(laptop);

  const shellMaterial = new THREE.MeshStandardMaterial({
    color: 0x0b1512,
    metalness: 0.72,
    roughness: 0.3,
    emissive: 0x06110d,
    emissiveIntensity: 0.55
  });

  const goldLineMaterial = new THREE.LineBasicMaterial({
    color: GOLD,
    transparent: true,
    opacity: 0.7
  });

  const goldMetal = new THREE.MeshStandardMaterial({
    color: GOLD,
    metalness: 0.98,
    roughness: 0.18,
    emissive: GOLD,
    emissiveIntensity: 0.3
  });

  const base = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.1, 1.8), shellMaterial);
  laptop.add(base);

  const baseTrim = new THREE.LineSegments(new THREE.EdgesGeometry(base.geometry), goldLineMaterial);
  laptop.add(baseTrim);

  /* champagne gold metallic rim around the base deck */
  const baseRimLong = new THREE.BoxGeometry(2.62, 0.055, 0.055);
  const baseRimShort = new THREE.BoxGeometry(0.055, 0.055, 1.68);
  [0.9, -0.9].forEach(function (z) {
    const rim = new THREE.Mesh(baseRimLong, goldMetal);
    rim.position.set(0, 0.02, z);
    laptop.add(rim);
  });
  [1.3, -1.3].forEach(function (x) {
    const rim = new THREE.Mesh(baseRimShort, goldMetal);
    rim.position.set(x, 0.02, 0);
    laptop.add(rim);
  });

  const keyboardTexture = makeKeyboardTexture();
  if (keyboardTexture) {
    const keys = new THREE.Mesh(
      new THREE.PlaneGeometry(2.34, 1.46),
      new THREE.MeshStandardMaterial({
        map: keyboardTexture,
        emissiveMap: keyboardTexture,
        emissive: 0x10b981,
        emissiveIntensity: 0.45,
        metalness: 0.35,
        roughness: 0.5,
        transparent: true
      })
    );
    keys.rotation.x = -Math.PI / 2;
    keys.position.set(0, 0.058, 0.06);
    laptop.add(keys);
  }

  /* emerald backlight spill from the deck onto the gold rim */
  const deckLight = new THREE.PointLight(0x10b981, 9, 4.5, 2);
  deckLight.position.set(0, 0.42, 0.1);
  laptop.add(deckLight);

  /* floating holographic UI cards above the keyboard */
  const holoTexture = makeHoloPanelTexture();
  const holoPanels = [];

  function addHoloPanel(x, y, z, width, height, opacity, tint) {
    if (!holoTexture) return;

    const material = new THREE.MeshBasicMaterial({
      map: holoTexture,
      color: tint,
      transparent: true,
      opacity: opacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide
    });
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
    panel.position.set(x, y, z);
    panel.rotation.y = -0.22;
    laptop.add(panel);

    holoPanels.push({
      mesh: panel,
      baseY: y,
      baseOpacity: opacity,
      phase: holoPanels.length * 1.3
    });
  }

  addHoloPanel(0.5, 0.74, 0.3, 0.68, 0.42, 0.7, 0x9becc5);
  addHoloPanel(-0.6, 0.63, 0.34, 0.48, 0.3, 0.52, 0xf3d37a);
  addHoloPanel(-0.1, 0.92, 0.08, 0.34, 0.22, 0.4, 0x9becc5);

  /* hinged screen, tilted back 18deg */
  const hinge = new THREE.Group();
  hinge.position.set(0, 0.05, -0.9);
  hinge.rotation.x = THREE.MathUtils.degToRad(-18);
  laptop.add(hinge);

  const displayTexture = makeDisplayTexture();
  const faceMaterial = new THREE.MeshBasicMaterial({
    map: displayTexture || null,
    color: displayTexture ? 0xffffff : 0x0d241d,
    toneMapped: false
  });

  const screen = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 1.65, 0.08),
    [shellMaterial, shellMaterial, shellMaterial, shellMaterial, faceMaterial, shellMaterial]
  );
  screen.position.set(0, 0.825, 0);
  hinge.add(screen);

  const screenTrim = new THREE.LineSegments(
    new THREE.EdgesGeometry(screen.geometry),
    new THREE.LineBasicMaterial({ color: GOLD, transparent: true, opacity: 0.62 })
  );
  screenTrim.position.copy(screen.position);
  hinge.add(screenTrim);

  /* champagne gold metallic rim around the lid */
  const lidRimLong = new THREE.BoxGeometry(2.62, 0.05, 0.05);
  const lidRimShort = new THREE.BoxGeometry(0.05, 1.6, 0.05);
  [1.66, -0.01].forEach(function (y) {
    const rim = new THREE.Mesh(lidRimLong, goldMetal);
    rim.position.set(0, y, 0.045);
    hinge.add(rim);
  });
  [1.3, -1.3].forEach(function (x) {
    const rim = new THREE.Mesh(lidRimShort, goldMetal);
    rim.position.set(x, 0.825, 0.045);
    hinge.add(rim);
  });

  /* soft emerald glow cast by the screen onto the deck */
  const screenLight = new THREE.PointLight(0x34d399, 8, 4, 2);
  screenLight.position.set(0, 1.3, 0.5);
  hinge.add(screenLight);

  /* ---------------- 12 orbiting language logos ---------------- */
  const DEVICON_BASE = "https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/";
  const BADGES = [
    { label: "Python", icon: "python/python-original.svg" },
    { label: "JS", icon: "javascript/javascript-original.svg" },
    { label: "React", icon: "react/react-original.svg" },
    { label: "Node", icon: "nodejs/nodejs-original.svg" },
    { label: "Mongo", icon: "mongodb/mongodb-original.svg" },
    { label: "ASP.NET", icon: "dot-net/dot-net-original.svg" },
    { label: "C#", icon: "csharp/csharp-original.svg" },
    { label: "Flutter", icon: "flutter/flutter-original.svg" },
    { label: "WP", icon: "wordpress/wordpress-plain.svg", tint: "#F3D37A" },
    { label: "HTML5", icon: "html5/html5-original.svg" },
    { label: "CSS3", icon: "css3/css3-original.svg" },
    { label: "MySQL", icon: "mysql/mysql-original.svg" }
  ];
  const BADGE_SIZE = 256;

  const badgeGroup = new THREE.Group();
  badgeGroup.position.set(0, 1.6, 0);
  scene.add(badgeGroup);

  const badges = BADGES.map(function (entry, index) {
    const canvasEl = document.createElement("canvas");
    canvasEl.width = canvasEl.height = BADGE_SIZE;
    const ctx = canvasEl.getContext("2d");
    if (!ctx) return null;

    paintMedallion(ctx, entry, null);

    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: makeTexture(canvasEl),
        transparent: true,
        depthWrite: false,
        depthTest: true
      })
    );
    /* true perspective depth: badges behind the laptop are depth-tested out */
    sprite.scale.set(0.56, 0.56, 1);
    badgeGroup.add(sprite);

    return {
      sprite: sprite,
      texture: sprite.material.map,
      ctx: ctx,
      entry: entry,
      speed: 0.22 + (index % 3) * 0.04,
      phase: (index / BADGES.length) * Math.PI * 2,
      radius: 2.5 + (index % 4) * 0.22,
      tilt: (index % 2 === 0 ? 1 : -1) * (0.36 + (index % 3) * 0.13),
      bob: index * 1.7
    };
  }).filter(Boolean);

  /* real original Devicon logos are painted onto the medallions once decoded;
     if the CDN is blocked the crisp text medallion simply stays. */
  badges.forEach(function (badge) {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.decoding = "async";
    image.onload = function () {
      if (!image.naturalWidth && !image.width) return;
      paintMedallion(badge.ctx, badge.entry, image);
      badge.texture.needsUpdate = true;
    };
    image.onerror = function () {
      /* offline fallback already painted */
    };
    image.src = DEVICON_BASE + badge.entry.icon;
  });

  function placeBadges(t) {
    for (let i = 0; i < badges.length; i += 1) {
      const badge = badges[i];
      const angle = t * badge.speed + badge.phase;
      const x = Math.cos(angle) * badge.radius;
      const zRing = Math.sin(angle) * badge.radius * 0.82;
      const yRing = -zRing * Math.sin(badge.tilt);
      const z = zRing * Math.cos(badge.tilt);

      badge.sprite.position.set(
        x,
        yRing + Math.sin(t * 0.75 + badge.bob) * 0.05,
        z
      );

      /* depth scaling: logos swinging toward the camera grow and shine brighter */
      const front = (z / (badge.radius * 0.82) + 1) / 2;
      const size = 0.5 + front * 0.12;
      badge.sprite.scale.set(size, size, 1);
      badge.sprite.material.opacity = 0.6 + front * 0.4;
      badge.sprite.material.color.setScalar(0.72 + front * 0.28);
    }
  }

  placeBadges(0);

  /* ---------------- pointer tilt ---------------- */
  const pointer = { x: 0, y: 0 };
  const pointerTarget = { x: 0, y: 0 };

  canvas.addEventListener(
    "pointermove",
    function (event) {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      pointerTarget.x = Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width) * 2 - 1));
      pointerTarget.y = Math.max(-1, Math.min(1, ((event.clientY - rect.top) / rect.height) * 2 - 1));
    },
    { passive: true }
  );

  function resetPointer() {
    pointerTarget.x = 0;
    pointerTarget.y = 0;
  }

  canvas.addEventListener("pointerleave", resetPointer, { passive: true });
  canvas.addEventListener("pointercancel", resetPointer, { passive: true });

  /* ---------------- render loop ---------------- */
  function draw(t) {
    if (!prefersReduced) {
      pointer.x += (pointerTarget.x - pointer.x) * 0.06;
      pointer.y += (pointerTarget.y - pointer.y) * 0.06;

      laptop.position.y = 0.95 + Math.sin(t * 0.9) * 0.055;
      laptop.rotation.y = -0.18 + Math.sin(t * 0.4) * 0.16 + pointer.x * 0.38;
      laptop.rotation.x = Math.sin(t * 0.55) * 0.02 - pointer.y * 0.14;
      badgeGroup.rotation.y = Math.sin(t * 0.22) * 0.1;

      placeBadges(t);

      /* holo pedestal breathing + rotating dashes */
      pedestalDashes.rotation.y = t * 0.5;
      pedestal.scale.setScalar(1 + Math.sin(t * 1.1) * 0.015);
      pedestalGlow.material.opacity = 0.42 + Math.sin(t * 1.2) * 0.08;
      ringEmerald.material.opacity = 0.42 + Math.sin(t * 1.6) * 0.12;
      ringGold.material.opacity = 0.34 + Math.sin(t * 1.6 + 1.1) * 0.1;

      for (let i = 0; i < holoPanels.length; i += 1) {
        const panel = holoPanels[i];
        panel.mesh.position.y = panel.baseY + Math.sin(t * 0.9 + panel.phase) * 0.035;
        panel.mesh.material.opacity =
          panel.baseOpacity * (0.78 + Math.sin(t * 1.4 + panel.phase) * 0.22);
        panel.mesh.rotation.z = Math.sin(t * 0.6 + panel.phase) * 0.045;
      }
    }

    renderer.render(scene, camera);
  }

  let frameId = 0;
  let isOnScreen = false;

  function loop(now) {
    frameId = window.requestAnimationFrame(loop);
    draw(now * 0.001);
  }

  function start() {
    if (frameId || prefersReduced) return;
    frameId = window.requestAnimationFrame(loop);
  }

  function stop() {
    if (!frameId) return;
    window.cancelAnimationFrame(frameId);
    frameId = 0;
  }

  function resize() {
    const width = canvas.clientWidth || 780;
    const height = canvas.clientHeight || 380;
    const aspect = width / height || 1;

    renderer.setPixelRatio(window.matchMedia("(max-width: 768px)").matches ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(width, height, false);

    camera.aspect = aspect;
    const needed = 3.5 / (Math.tan(THREE.MathUtils.degToRad(22.5)) * aspect);
    camera.position.z = Math.max(5.6, needed);
    /* lifted slightly so the backlit keyboard deck and pedestal read clearly */
    camera.position.y = 1.9;
    camera.lookAt(0, 1.65, 0);
    camera.updateProjectionMatrix();

    draw(0);
  }

  if ("ResizeObserver" in window) {
    const resizeObserver = new ResizeObserver(function () {
      resize();
    });
    resizeObserver.observe(canvas);
  }

  window.addEventListener("resize", resize, { passive: true });

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          isOnScreen = entry.isIntersecting;
          if (isOnScreen && !document.hidden) start();
          else stop();
        });
      },
      { threshold: 0.05 }
    );
    observer.observe(section);
  } else {
    isOnScreen = true;
    start();
  }

  document.addEventListener("visibilitychange", function () {
    if (document.hidden) stop();
    else if (isOnScreen) start();
  });

  resize();
})();

/* ------------------------------------------------------------------------
   Technical toolkit: real 3D pointer / touch tilt on every hexagon card
   ------------------------------------------------------------------------ */
(function initHexPointerTilt() {
  const grid = document.querySelector(".tech-grid");
  if (!grid) return;

  const badges = Array.prototype.slice.call(grid.querySelectorAll(".tech-badge"));
  if (!badges.length) return;

  const reduceMotion =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduceMotion) return;

  const MAX_TILT = 16;
  const LIFT = 18;

  badges.forEach(function (badge) {
    function tilt(event) {
      const rect = badge.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      /* -1 … 1 across each axis of the hexagon */
      let px = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      let py = ((event.clientY - rect.top) / rect.height) * 2 - 1;
      px = Math.max(-1, Math.min(1, px));
      py = Math.max(-1, Math.min(1, py));

      badge.style.transform =
        "rotateX(" + (-py * MAX_TILT).toFixed(2) + "deg) " +
        "rotateY(" + (px * MAX_TILT).toFixed(2) + "deg) " +
        "translateZ(" + LIFT + "px)";
      badge.classList.add("is-tilting");
    }

    function reset() {
      badge.style.transform = "";
      badge.classList.remove("is-tilting");
    }

    badge.addEventListener("pointermove", tilt, { passive: true });
    badge.addEventListener("pointerdown", tilt, { passive: true });
    badge.addEventListener("pointerleave", reset);
    badge.addEventListener("pointercancel", reset);
  });
})();

/* ------------------------------------------------------------------------
   Technical toolkit: category filter pills above the hexagon grid
   ------------------------------------------------------------------------ */
(function initTechCategoryFilter() {
  const bar = document.querySelector(".tech-filters");
  const grid = document.querySelector(".tech-grid");
  if (!bar || !grid) return;

  const buttons = Array.prototype.slice.call(bar.querySelectorAll(".tech-filter"));
  const badges = Array.prototype.slice.call(grid.querySelectorAll(".tech-badge"));
  if (!buttons.length || !badges.length) return;

  function apply(filter) {
    badges.forEach(function (badge) {
      const categories = (badge.getAttribute("data-category") || "").split(/\s+/);
      const match = filter === "all" || categories.indexOf(filter) !== -1;

      badge.classList.toggle("is-matched", filter !== "all" && match);
      badge.classList.toggle("is-dimmed", !match);

      if (!match) {
        badge.style.transform = "";
        badge.classList.remove("is-tilting");
      }
    });

    buttons.forEach(function (button) {
      const on = button.getAttribute("data-filter") === filter;
      button.classList.toggle("is-active", on);
      button.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  buttons.forEach(function (button) {
    button.addEventListener("click", function () {
      apply(button.getAttribute("data-filter") || "all");
    });
  });
})();

/* ------------------------------------------------------------------------
   Footer finale: compact holographic emerald & gold availability globe
   ------------------------------------------------------------------------ */
(function initFooterGlobe() {
  const canvas = document.getElementById("footerGlobeCanvas");
  if (!canvas || typeof THREE === "undefined") return;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true });
  } catch (error) {
    return;
  }

  renderer.setPixelRatio(window.matchMedia("(max-width: 768px)").matches ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(150, 150, false);
  renderer.setClearAlpha(0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 50);
  camera.position.set(0, 0.4, 4.3);
  camera.lookAt(0, 0, 0);

  const globe = new THREE.Group();
  scene.add(globe);

  const sphere = new THREE.Mesh(
    new THREE.SphereGeometry(1.15, 18, 18),
    new THREE.MeshBasicMaterial({
      color: 0x10b981,
      wireframe: true,
      transparent: true,
      opacity: 0.55
    })
  );
  globe.add(sphere);

  /* tilted champagne gold orbital ring */
  const orbit = new THREE.Group();
  orbit.rotation.x = Math.PI / 2.7;
  orbit.rotation.z = -0.32;
  scene.add(orbit);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(1.48, 0.025, 12, 64),
    new THREE.MeshBasicMaterial({ color: 0xd4af37 })
  );
  orbit.add(ring);

  /* two glowing gold nodes riding the orbit */
  const nodes = [];
  const nodeGeometry = new THREE.SphereGeometry(0.075, 12, 12);
  const haloGeometry = new THREE.SphereGeometry(0.17, 12, 12);

  for (let i = 0; i < 2; i += 1) {
    const node = new THREE.Mesh(
      nodeGeometry,
      new THREE.MeshBasicMaterial({ color: 0xf3d37a })
    );
    node.add(
      new THREE.Mesh(
        haloGeometry,
        new THREE.MeshBasicMaterial({
          color: 0xd4af37,
          transparent: true,
          opacity: 0.22,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      )
    );
    orbit.add(node);
    nodes.push(node);
  }

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let onScreen = true;
  let raf = 0;

  function draw(time) {
    const t = (time || 0) / 1000;

    globe.rotation.y = t * 0.45;

    nodes.forEach(function (node, index) {
      const angle = t * 0.95 + index * Math.PI;
      node.position.set(Math.cos(angle) * 1.48, Math.sin(angle) * 1.48, 0);
    });

    renderer.render(scene, camera);
  }

  function loop(time) {
    draw(time);
    raf = window.requestAnimationFrame(loop);
  }

  function start() {
    if (reduceMotion || raf) return;
    raf = window.requestAnimationFrame(loop);
  }

  function stop() {
    if (!raf) return;
    window.cancelAnimationFrame(raf);
    raf = 0;
  }

  draw(0);

  if (reduceMotion) return;

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          onScreen = entry.isIntersecting;
          if (onScreen && !document.hidden) start();
          else stop();
        });
      },
      { threshold: 0.05 }
    ).observe(canvas);
  } else {
    start();
  }

  document.addEventListener("visibilitychange", function () {
    if (document.hidden) stop();
    else if (onScreen) start();
  });
})();

/* -------------------------------------------------------------------------
   Deliverables — continuous 60fps 3D curved ribbon (#deliverables-3d-stage)
   The five pillars are cloned into a seamless ring and posed every single
   frame from their live distance to the viewport centre: the middle card
   pops forward and ignites a champagne/emerald rim, the wings curve away
   along a true C-arc. Hover eases the velocity to zero, drag scrubs the
   ribbon directly, cards/arrows glide to centre, the stage tilts with
   scroll, and the artifact preview bar follows the centred pillar.
   ------------------------------------------------------------------------- */
(function initDeliverablesStage() {
  const root = document.getElementById("deliverables-3d-stage");
  if (!root) return;

  const cards = Array.prototype.slice.call(root.querySelectorAll("[data-dlv-card]"));
  const track = root.querySelector("[data-dlv-track]");
  const preview = root.querySelector("[data-dlv-preview]");
  const previewText = root.querySelector("[data-dlv-preview-text]");
  const countEl = root.querySelector("[data-dlv-count]");
  const dots = Array.prototype.slice.call(root.querySelectorAll("[data-dlv-dot]"));
  const prevBtn = root.querySelector("[data-dlv-prev]");
  const nextBtn = root.querySelector("[data-dlv-next]");
  if (cards.length < 2 || !track) return;

  const total = cards.length;

  /* Continuous ribbon speed in pixels per frame (60fps reference).
     0.65 desktop / 0.55 mobile — smooth and steady, never stepped. */
  const SPEED_DESKTOP = 0.65;
  const SPEED_MOBILE = 0.55;
  const VISIBLE = 3;

  const artifacts = {
    wireframes: {
      title: "Wireframes",
      detail:
        "Low-to-high fidelity <em>screen flows</em> — layout grids, component blocks and user-flow nodes mapped before a single component ships."
    },
    architecture: {
      title: "Architecture",
      detail:
        "Frontend client → API gateway → service nodes, documented with <em>role-based routing</em>, JWT auth and scaling rules."
    },
    database: {
      title: "Database Design",
      detail:
        "Relational cylinders and schema tables — <em>normalized SQL Server</em> models alongside indexed MongoDB collections."
    },
    notes: {
      title: "Design Notes",
      detail:
        "Technical spec sheets with <em>API contracts</em>, edge-case checklists and sprint milestones agreed with stakeholders."
    },
    git: {
      title: "Code Repository (Git)",
      detail:
        "Modular branches feeding one clean pipeline — <em>reviewed PRs</em>, tagged releases and CI/CD deployment notes."
    }
  };

  /* ---- seamless ring: three cloned sets so the loop never jumps ---- */
  const grid = track.querySelector("[data-dlv-grid]") || track;
  const ring = [];
  grid.innerHTML = "";
  for (let copy = 0; copy < 3; copy += 1) {
    cards.forEach(function (card, index) {
      let node = card;
      if (copy > 0) {
        node = card.cloneNode(true);
        node.classList.add("dlv-card--clone");
        node.removeAttribute("tabindex");
        node.removeAttribute("role");
        node.removeAttribute("aria-expanded");
        node.setAttribute("aria-hidden", "true");
      }
      node.setAttribute("data-dlv-index", String(index));
      grid.appendChild(node);
      ring.push(node);
    });
  }
  const N = ring.length;

  let stepPx = 236;
  let setPx = stepPx * total; /* one full 5-card set, in px */
  let ringPx = setPx * 3; /* three cloned sets = the seamless track */
  /* offsetPx is the scroll position inside ONE set, always wrapped into
     [0, setPx). That single modulo is what makes the loop endless and
     gapless: the ring never needs reordering, snapping back or resetting. */
  let offsetPx = 0;
  let speedPx = SPEED_DESKTOP; /* target ribbom speed, px per frame @60fps */
  let velocity = SPEED_DESKTOP * 60; /* live speed, px per second (eased) */
  let snapPx = null; /* px target for a click/arrow glide to centre */
  let activeIndex = -1;
  let rafId = 0;
  let lastTs = 0;
  let swapTimer = 0;
  let suppressClick = false;
  let tilt = 0;
  let lift = 0;
  let tiltTarget = 0;
  let liftTarget = 0;

  const drag = { active: false, startX: 0, lastX: 0, lastT: 0, moved: false, vx: 0 };

  /* one clean modulo helper, used by every wrap in this controller */
  function wrap(value, span) {
    return ((value % span) + span) % span;
  }

  function pad(value) {
    return value < 10 ? "0" + value : String(value);
  }

  function measure() {
    const width = (ring[0] && ring[0].offsetWidth) || 288;
    const isMobile = window.matchMedia("(max-width: 768px)").matches;
    let tight = 0.78;
    if (isMobile) tight = 1;
    else if (window.matchMedia("(max-width: 900px)").matches) tight = 0.95;

    const previousSet = setPx || 1;
    stepPx = Math.max(120, width * tight);
    setPx = stepPx * total;
    ringPx = setPx * 3;

    /* keep the same card under the centre across resize / breakpoint flips */
    offsetPx = wrap((offsetPx / previousSet) * setPx, setPx);

    speedPx = isMobile ? SPEED_MOBILE : SPEED_DESKTOP;
  }

  function currentIndex() {
    return wrap(Math.round(offsetPx / stepPx), total);
  }

  function syncUI() {
    const index = currentIndex();
    if (index === activeIndex) return;
    activeIndex = index;

    ring.forEach(function (card) {
      const on = Number(card.getAttribute("data-dlv-index")) === index;
      const clone = card.getAttribute("aria-hidden") === "true";
      card.setAttribute("aria-expanded", on ? "true" : "false");
      if (!clone) card.tabIndex = on ? 0 : -1;
    });

    dots.forEach(function (dot, i) {
      const on = i === index;
      dot.classList.toggle("is-active", on);
      dot.setAttribute("aria-selected", on ? "true" : "false");
    });

    if (countEl) countEl.textContent = pad(index + 1) + " / " + pad(total);

    const card = ring[index];
    if (!card) return;
    const data = artifacts[card.getAttribute("data-dlv-key")];
    if (!data || !previewText) return;
    if (previewText.innerHTML === data.detail) return;

    window.clearTimeout(swapTimer);

    if (!preview) {
      previewText.innerHTML = data.detail;
      return;
    }

    preview.classList.add("is-swapping");
    swapTimer = window.setTimeout(function () {
      previewText.innerHTML = data.detail;
      preview.classList.remove("is-swapping");
    }, 140);
  }

  /* every frame: derive each card's C-arc pose from its distance to centre */
  function layout() {
    for (let i = 0; i < N; i += 1) {
      const card = ring[i];
      /* pixel distance from centre, wrapped the shortest way round the ring */
      let dpx = wrap(i * stepPx - offsetPx, ringPx);
      if (dpx > ringPx / 2) dpx -= ringPx;

      const d = dpx / stepPx;
      const dist = Math.abs(d);
      const focus = Math.max(0, 1 - dist);
      /* full opacity through the inner wings, then dissolve at the edges */
      const fade = dist >= VISIBLE ? 0 : Math.min(1, (VISIBLE - dist) / 1.05);

      card.style.transform =
        "translate3d(" +
        (d * stepPx).toFixed(2) +
        "px,0," +
        (-dist * 48 + focus * 55).toFixed(2) +
        "px) rotateY(" +
        (-d * 26).toFixed(2) +
        "deg) scale(" +
        (1 - dist * 0.08 + focus * 0.07).toFixed(4) +
        ")";
      card.style.opacity = fade.toFixed(3);
      card.style.zIndex = String(220 - Math.round(dist * 20));
      card.style.pointerEvents = fade > 0.12 ? "auto" : "none";
      card.style.setProperty("--f", focus.toFixed(3));
      card.classList.toggle("is-center", dist < 0.5);
    }

    syncUI();
  }

  function frame(ts) {
    /* scheduled FIRST: one bad frame can never end the animation loop */
    rafId = window.requestAnimationFrame(frame);

    if (!lastTs) lastTs = ts;
    let dt = (ts - lastTs) / 1000;
    lastTs = ts;
    if (!(dt > 0)) dt = 1 / 60;
    if (dt > 0.05) dt = 0.05;

    /* the ONLY thing that may slow the ribbon is an active pointer hold */
    const targetSpeed = drag.active ? 0 : speedPx * 60;
    velocity += (targetSpeed - velocity) * (1 - Math.exp(-dt * 5));

    if (snapPx !== null) {
      /* glide to the clicked pillar, then the endless slide resumes */
      offsetPx += (snapPx - offsetPx) * (1 - Math.exp(-dt * 9));
      if (Math.abs(snapPx - offsetPx) < 0.4) {
        offsetPx = snapPx;
        snapPx = null;
        velocity = targetSpeed;
      }
    } else if (!drag.active) {
      /* seamless infinite modular wrap across the three cloned sets */
      offsetPx += velocity * dt;
      offsetPx = wrap(offsetPx, setPx);
    }

    /* scroll-linked 3D tilt + vertical parallax */
    tilt += (tiltTarget - tilt) * (1 - Math.exp(-dt * 6));
    lift += (liftTarget - lift) * (1 - Math.exp(-dt * 6));
    track.style.setProperty("--stage-tilt", tilt.toFixed(2) + "deg");
    track.style.setProperty("--stage-lift", lift.toFixed(1) + "px");

    layout();
  }

  function start() {
    if (rafId) return;
    lastTs = 0;
    rafId = window.requestAnimationFrame(frame);
  }

  /* tilt the whole ribbon in 3D space as the section travels the viewport */
  function updatePerspective() {
    /* measure the untransformed section so the tilt can never feed back */
    const rect = root.getBoundingClientRect();
    const vh = window.innerHeight || 800;
    const mid = rect.top + rect.height / 2;
    let p = (mid - vh / 2) / (vh * 0.7);
    if (p > 1) p = 1;
    if (p < -1) p = -1;
    tiltTarget = 14 * Math.abs(p);
    liftTarget = p * -26;
  }

  /* glide the ring so that pillar `index` lands dead centre */
  function snapTo(index) {
    const base = index * stepPx;
    let delta = wrap(base - offsetPx, setPx);
    if (delta > setPx / 2) delta -= setPx;
    snapPx = offsetPx + delta;
    drag.active = false;
    track.classList.remove("is-dragging");
  }

  ring.forEach(function (card) {
    card.addEventListener("click", function () {
      if (suppressClick) return;
      snapTo(Number(card.getAttribute("data-dlv-index")));
    });

    card.addEventListener("keydown", function (event) {
      if (event.key !== "Enter" && event.key !== " " && event.key !== "Spacebar") return;
      if (card.getAttribute("aria-hidden") === "true") return;
      event.preventDefault();
      snapTo(Number(card.getAttribute("data-dlv-index")));
    });

    /* subtle pointer tilt on the centred card only */
    card.addEventListener("pointermove", function (event) {
      if (event.pointerType === "touch") return;
      if (!card.classList.contains("is-center")) return;
      const inner = card.querySelector(".dlv-card__inner");
      if (!inner) return;
      const rect = card.getBoundingClientRect();
      const px = (event.clientX - rect.left) / rect.width;
      const py = (event.clientY - rect.top) / rect.height;
      inner.style.setProperty("--rx", ((0.5 - py) * 6).toFixed(2) + "deg");
      inner.style.setProperty("--ry", ((px - 0.5) * 7).toFixed(2) + "deg");
    });

    card.addEventListener("pointerleave", function () {
      const inner = card.querySelector(".dlv-card__inner");
      if (!inner) return;
      inner.style.setProperty("--rx", "0deg");
      inner.style.setProperty("--ry", "0deg");
    });
  });

  if (prevBtn) {
    prevBtn.addEventListener("click", function () {
      snapTo(currentIndex() - 1);
    });
  }

  if (nextBtn) {
    nextBtn.addEventListener("click", function () {
      snapTo(currentIndex() + 1);
    });
  }

  dots.forEach(function (dot, index) {
    dot.addEventListener("click", function () {
      snapTo(index);
    });
  });

  /* no hover or focus pausing — the ribbon keeps gliding at all times */

  /* direct mouse / touch drag scrubbing — resumes sliding on release */
  track.addEventListener("pointerdown", function (event) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    drag.active = true;
    drag.moved = false;
    drag.startX = event.clientX;
    drag.lastX = event.clientX;
    drag.lastT = performance.now();
    drag.vx = 0;
    snapPx = null;
    /* the ribbon eases to a halt only while it is actually held down */
    track.classList.add("is-dragging");
  });

  track.addEventListener("pointermove", function (event) {
    if (!drag.active) return;
    const dx = event.clientX - drag.lastX;
    drag.lastX = event.clientX;
    drag.lastT = performance.now();
    drag.vx = dx; /* kept only for tap-vs-drag detection */
    if (!drag.moved && Math.abs(event.clientX - drag.startX) > 6) {
      drag.moved = true;
      /* capture only once it is a real drag, so taps still reach the card */
      if (track.setPointerCapture) {
        try {
          track.setPointerCapture(event.pointerId);
        } catch (err) {}
      }
    }
    /* direct scrubbing, wrapped so it can never drift out of range */
    offsetPx = wrap(offsetPx - dx, setPx);
    layout();
  });

  function endDrag() {
    if (!drag.active) return;
    drag.active = false;
    track.classList.remove("is-dragging");

    if (drag.moved) {
      /* a swipe must never register as a tap on the card underneath */
      suppressClick = true;
      window.setTimeout(function () {
        suppressClick = false;
      }, 420);
    }
    /* velocity eases straight back to the steady speed: no stalled state */
  }

  track.addEventListener("pointerup", endDrag);
  track.addEventListener("pointercancel", endDrag);
  track.addEventListener("pointerleave", endDrag);
  window.addEventListener("pointerup", endDrag);
  window.addEventListener("pointercancel", endDrag);

  root.addEventListener("keydown", function (event) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    snapTo(currentIndex() + (event.key === "ArrowRight" ? 1 : -1));
  });

  window.addEventListener("scroll", updatePerspective, { passive: true });
  window.addEventListener("resize", function () {
    measure();
    layout();
    updatePerspective();
  });

  measure();
  offsetPx = 0;
  layout();
  updatePerspective();

  /* one unconditional loop: no IntersectionObserver, no reduced-motion gate,
     no hover flag and no timer can ever cancel it */
  start();
})();

/* ------------------------------------------------------------------------
   Touch glow: mirror the desktop hover sheen onto finger interactions
   ------------------------------------------------------------------------ */
(function initTouchCardGlow() {
  const mq = window.matchMedia;
  const hoverNone = mq && mq("(hover: none)").matches;
  const coarse = mq && mq("(pointer: coarse)").matches;
  const narrow = mq && mq("(max-width: 960px)").matches;
  if (!hoverNone && !coarse && !narrow) return;

  const SELECTOR =
    ".about-card, .tech-badge, .project-card, .dlv-card, .btn, .footer-3d-finale__cta";

  let focused = null;
  let clearTimer = 0;

  function resolve(target) {
    if (!target || !target.closest) return null;
    return target.closest(SELECTOR);
  }

  function applyGlow(el, clientX, clientY) {
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = (((clientX - rect.left) / rect.width) * 100).toFixed(2) + "%";
    const py = (((clientY - rect.top) / rect.height) * 100).toFixed(2) + "%";
    el.style.setProperty("--mouse-x", px);
    el.style.setProperty("--mouse-y", py);
    el.style.setProperty("--mx", px);
    el.style.setProperty("--my", py);
  }

  function setFocused(el) {
    if (focused === el) return;
    if (focused) focused.classList.remove("is-touch-focused");
    focused = el;
    if (el) el.classList.add("is-touch-focused");
  }

  function onStart(event) {
    const el = resolve(event.target);
    if (!el) return;
    if (clearTimer) {
      clearTimeout(clearTimer);
      clearTimer = 0;
    }
    setFocused(el);
    const touch = event.touches && event.touches[0];
    if (touch) applyGlow(el, touch.clientX, touch.clientY);
  }

  function onMove(event) {
    const touch = event.touches && event.touches[0];
    if (!touch) return;
    /* finger-glide: the element under the finger can change mid-gesture */
    const under = document.elementFromPoint(touch.clientX, touch.clientY);
    const card = resolve(under);
    if (!card) return;
    setFocused(card);
    applyGlow(card, touch.clientX, touch.clientY);
  }

  function onEnd() {
    if (clearTimer) clearTimeout(clearTimer);
    clearTimer = setTimeout(function () {
      setFocused(null);
      clearTimer = 0;
    }, 300);
  }

  document.addEventListener("touchstart", onStart, { passive: true });
  document.addEventListener("touchmove", onMove, { passive: true });
  document.addEventListener("touchend", onEnd, { passive: true });
  document.addEventListener("touchcancel", onEnd, { passive: true });

  /* ---- Auto-focus spotlight as cards cross the mobile viewport centre ---- */
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          const el = entry.target;
          if (entry.isIntersecting) el.classList.add("is-touch-inview");
          else el.classList.remove("is-touch-inview");
        });
      },
      { root: null, rootMargin: "-35% 0px -35% 0px", threshold: 0 }
    );

    document
      .querySelectorAll(".about-card, .tech-badge, .project-card, .dlv-card")
      .forEach(function (el) {
        io.observe(el);
      });
  }
})();

/* ------------------------------------------------------------------------
   Certifications: live cursor / touch specular glare for the 3D credential
   cards. Only two custom properties are written, so the float animation and
   the PDF / verify links stay fully interactive.
   ------------------------------------------------------------------------ */
(function initCertCardGlare() {
  const cards = document.querySelectorAll("#certifications-3d .cert-card");
  if (!cards.length) return;

  function setGlare(card, clientX, clientY) {
    const rect = card.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    card.style.setProperty(
      "--mouse-x",
      (((clientX - rect.left) / rect.width) * 100).toFixed(2) + "%"
    );
    card.style.setProperty(
      "--mouse-y",
      (((clientY - rect.top) / rect.height) * 100).toFixed(2) + "%"
    );
  }

  cards.forEach(function (card) {
    card.addEventListener(
      "pointermove",
      function (event) {
        setGlare(card, event.clientX, event.clientY);
      },
      { passive: true }
    );

    card.addEventListener("pointerleave", function () {
      card.style.removeProperty("--mouse-x");
      card.style.removeProperty("--mouse-y");
      card.classList.remove("is-touch-focused");
    });

    card.addEventListener(
      "touchstart",
      function (event) {
        const touch = event.touches && event.touches[0];
        if (!touch) return;
        card.classList.add("is-touch-focused");
        setGlare(card, touch.clientX, touch.clientY);
      },
      { passive: true }
    );

    card.addEventListener(
      "touchmove",
      function (event) {
        const touch = event.touches && event.touches[0];
        if (!touch) return;
        setGlare(card, touch.clientX, touch.clientY);
      },
      { passive: true }
    );

    card.addEventListener("touchend", function () {
      card.classList.remove("is-touch-focused");
    });
  });
})();

/* ------------------------------------------------------------------------
   Certifications on touch devices: scroll spotlight plus a live 3D foil
   tilt under the finger. Touches that start on a link or button are ignored
   so the PDF and Verify actions fire on the very first tap.
   ------------------------------------------------------------------------ */
(function initCertCardsTouch3D() {
  const cards = Array.prototype.slice.call(
    document.querySelectorAll("#certifications-3d .cert-card")
  );
  if (!cards.length) return;

  const mqHoverNone = window.matchMedia ? window.matchMedia("(hover: none)") : null;
  const mqNarrow = window.matchMedia ? window.matchMedia("(max-width: 960px)") : null;
  const mqReduced = window.matchMedia
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : null;

  function isTouchLayout() {
    return !!(
      (mqHoverNone && mqHoverNone.matches) || (mqNarrow && mqNarrow.matches)
    );
  }

  if (!isTouchLayout()) return;

  const TILT_X = 5;
  const TILT_Y = 7;

  function isControl(target) {
    return !!(target && target.closest && target.closest("a, button"));
  }

  function spotlight(card, clientX, clientY) {
    const rect = card.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    let nx = (clientX - rect.left) / rect.width;
    let ny = (clientY - rect.top) / rect.height;
    nx = Math.min(Math.max(nx, 0), 1);
    ny = Math.min(Math.max(ny, 0), 1);

    card.style.setProperty("--holo-x", (nx * 100).toFixed(2) + "%");
    card.style.setProperty("--holo-y", (ny * 100).toFixed(2) + "%");

    if (mqReduced && mqReduced.matches) return;

    card.style.transform =
      "perspective(1000px) rotateX(" +
      (4 - (ny - 0.5) * TILT_X).toFixed(2) +
      "deg) rotateY(" +
      ((nx - 0.5) * TILT_Y).toFixed(2) +
      "deg) translateY(-6px)";
  }

  function reset(card) {
    card.style.removeProperty("transform");
  }

  cards.forEach(function (card) {
    card.addEventListener(
      "touchstart",
      function (event) {
        if (isControl(event.target)) return;
        const touch = event.touches && event.touches[0];
        card.classList.add("is-cert-active");
        if (touch) spotlight(card, touch.clientX, touch.clientY);
      },
      { passive: true }
    );

    card.addEventListener(
      "touchmove",
      function (event) {
        if (isControl(event.target)) return;
        const touch = event.touches && event.touches[0];
        if (!touch) return;
        spotlight(card, touch.clientX, touch.clientY);
      },
      { passive: true }
    );

    card.addEventListener(
      "touchend",
      function () { reset(card); },
      { passive: true }
    );

    card.addEventListener(
      "touchcancel",
      function () { reset(card); },
      { passive: true }
    );
  });

  /* ---- scroll spotlight ---- */
  if (!("IntersectionObserver" in window)) return;

  function startObserver() {
    const io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          const card = entry.target;
          if (entry.isIntersecting) {
            card.classList.add("is-cert-active");
          } else {
            card.classList.remove("is-cert-active");
            reset(card);
          }
        });
      },
      { root: null, rootMargin: "-30% 0px -30% 0px", threshold: 0 }
    );

    cards.forEach(function (card) { io.observe(card); });
  }

  if (typeof window.requestAnimationFrame === "function") {
    window.requestAnimationFrame(startObserver);
  } else {
    startObserver();
  }
})();

/* ============================================================
   Certifications mobile: seamless infinite circular swipe loop
   (desktop >= 961px untouched)
   ============================================================ */
(function initCertInfiniteSwipe() {
  function setup() {
    var grid = document.querySelector("#certifications-3d .cert-grid");
    if (!grid) return;
    grid.querySelectorAll(".cert-clone").forEach(function (n) { n.remove(); });

    if (window.innerWidth > 960) return;

    var cards = Array.prototype.slice.call(grid.querySelectorAll(":scope > .cert-card:not(.cert-clone)"));
    if (cards.length === 0) return;

    var startFrag = document.createDocumentFragment();
    cards.forEach(function (c) {
      var cl = c.cloneNode(true);
      cl.classList.add("cert-clone");
      startFrag.appendChild(cl);
    });
    grid.insertBefore(startFrag, grid.firstChild);

    var endFrag = document.createDocumentFragment();
    cards.forEach(function (c) {
      var cl = c.cloneNode(true);
      cl.classList.add("cert-clone");
      endFrag.appendChild(cl);
    });
    grid.appendChild(endFrag);

    var setWidth = 0;
    var jumping = false;

    function measure() {
      var firstReal = grid.querySelector(":scope > .cert-card:not(.cert-clone)");
      setWidth = firstReal ? firstReal.offsetLeft : 0;
      if (setWidth > 0) grid.scrollLeft = setWidth;
    }

    if (typeof window.requestAnimationFrame === "function") {
      window.requestAnimationFrame(measure);
    } else {
      measure();
    }

    grid.addEventListener("scroll", function () {
      if (jumping || setWidth === 0) return;
      if (grid.scrollLeft <= 1) {
        jumping = true;
        grid.scrollLeft += setWidth;
        window.requestAnimationFrame(function () { jumping = false; });
      } else if (grid.scrollLeft >= 2 * setWidth - 2) {
        jumping = true;
        grid.scrollLeft -= setWidth;
        window.requestAnimationFrame(function () { jumping = false; });
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", setup);
  } else {
    setup();
  }

  var resizeTimer = null;
  window.addEventListener("resize", function () {
    if (resizeTimer) clearTimeout(resizeTimer);
    resizeTimer = setTimeout(setup, 150);
  });
})();

/* ==========================================================================
   APPENDED SCROLLYTELLING LAYER
   Project card 3D tilt + holographic glare, mobile card unfold, 3D heading
   reveals, reading-depth spine. Additive only: nothing above is changed.
   ========================================================================== */
(function () {
  "use strict";

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  var mobileQuery = window.matchMedia("(max-width: 960px)");

  function boot() {
    var cards = Array.prototype.slice.call(
      document.querySelectorAll(".project-card")
    );

    /* ---- reading-depth spine: add only if the main script missed it ----- */
    if (!document.querySelector(".scroll-spine")) {
      var spine = document.createElement("div");
      spine.className = "scroll-spine";
      spine.setAttribute("aria-hidden", "true");
      spine.innerHTML = '<span class="scroll-spine__fill"></span>';
      document.body.appendChild(spine);

      var fill = spine.firstElementChild;
      var spineTick = function () {
        var max = document.documentElement.scrollHeight - window.innerHeight;
        var p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
        if (fill) fill.style.transform = "scaleY(" + p.toFixed(4) + ")";
      };

      window.addEventListener("scroll", spineTick, { passive: true });
      spineTick();
    }

    /* ---- desktop: pointer tilt up to ±6deg, flat over links and video --- */
    if (!reduce && finePointer && cards.length) {
      cards.forEach(function (card) {
        var queued = 0;
        var tiltX = 0;
        var tiltY = 0;

        var paint = function () {
          queued = 0;
          card.style.transform =
            "perspective(1100px) rotateX(" +
            tiltX.toFixed(2) +
            "deg) rotateY(" +
            tiltY.toFixed(2) +
            "deg)";
        };

        var queue = function () {
          if (!queued) queued = window.requestAnimationFrame(paint);
        };

        card.addEventListener(
          "pointermove",
          function (event) {
            var rect = card.getBoundingClientRect();
            if (!rect.width || !rect.height) return;

            var px = (event.clientX - rect.left) / rect.width;
            var py = (event.clientY - rect.top) / rect.height;

            card.style.setProperty("--mouse-x", (px * 100).toFixed(2) + "%");
            card.style.setProperty("--mouse-y", (py * 100).toFixed(2) + "%");

            /* controls and video give back a flat, clickable surface */
            var onControl = event.target.closest
              ? event.target.closest("a, button, video, input, textarea, select")
              : null;

            if (onControl) {
              tiltX = 0;
              tiltY = 0;
            } else {
              tiltY = (px - 0.5) * 12;
              tiltX = (0.5 - py) * 12;
            }

            queue();
          },
          { passive: true }
        );

        var rest = function () {
          if (queued) {
            window.cancelAnimationFrame(queued);
            queued = 0;
          }
          tiltX = 0;
          tiltY = 0;
          paint();
        };

        card.addEventListener("pointerleave", rest);
        card.addEventListener("pointercancel", rest);
        card.addEventListener("blur", rest, true);
      });
    }

    /* ---- mobile: unfold from 3D + finger-tracked spotlight -------------- */
    if (!reduce && cards.length) {
      var unfold = function (card) {
        card.classList.remove("project-3d-pending");
        card.classList.add("is-unfolded");
      };

      var fold = function (card) {
        if (!mobileQuery.matches) return;
        card.classList.add("project-3d-pending");
        card.classList.remove("is-unfolded");
      };

      if (mobileQuery.matches) {
        cards.forEach(function (card) {
          card.classList.add("project-3d-pending");
        });
      }

      if ("IntersectionObserver" in window) {
        var cardObserver = new IntersectionObserver(
          function (entries) {
            entries.forEach(function (entry) {
              var card = entry.target;

              if (!mobileQuery.matches) {
                card.classList.remove("project-3d-pending");
                card.classList.remove("is-unfolded");
                return;
              }

              if (entry.isIntersecting && entry.intersectionRatio > 0.1) unfold(card);
              else if (entry.boundingClientRect.top > 0) fold(card);
            });
          },
          { threshold: [0, 0.1, 0.45] }
        );

        cards.forEach(function (card) {
          cardObserver.observe(card);
        });
      } else {
        cards.forEach(unfold);
      }

      /* passive finger tracking: sheen follows the touch */
      cards.forEach(function (card) {
        card.addEventListener(
          "touchmove",
          function (event) {
            var touch = event.touches && event.touches[0];
            if (!touch) return;

            var rect = card.getBoundingClientRect();
            if (!rect.width || !rect.height) return;

            card.style.setProperty(
              "--mouse-x",
              (((touch.clientX - rect.left) / rect.width) * 100).toFixed(2) + "%"
            );
            card.style.setProperty(
              "--mouse-y",
              (((touch.clientY - rect.top) / rect.height) * 100).toFixed(2) + "%"
            );
          },
          { passive: true }
        );
      });

      /* scroll-progress spotlight + a safety unfold as cards travel up */
      var raf = 0;

      var onScroll = function () {
        if (raf) return;

        raf = window.requestAnimationFrame(function () {
          raf = 0;
          if (!mobileQuery.matches) return;

          var vh = window.innerHeight;

          cards.forEach(function (card) {
            var rect = card.getBoundingClientRect();
            if (rect.bottom < -vh || rect.top > vh * 2) return;

            var p = 1 - Math.min(1, Math.max(0, (rect.top + rect.height * 0.5) / vh));

            card.style.setProperty("--mouse-y", (18 + p * 64).toFixed(1) + "%");
            card.style.setProperty(
              "--mouse-x",
              (50 + Math.sin(p * Math.PI) * 10).toFixed(1) + "%"
            );

            if (rect.top < vh * 0.86 && rect.bottom > 0) unfold(card);
          });
        });
      };

      window.addEventListener("scroll", onScroll, { passive: true });
      onScroll();
    }

    /* ---- section headings arrive from a 3D camera angle ----------------- */
    if (!reduce) {
      var headings = document.querySelectorAll(
        ".section-title, .laptop-3d-showcase__title"
      );

      if (headings.length && "IntersectionObserver" in window) {
        var show = function (el) {
          el.classList.add("is-in");
        };

        var headingObserver = new IntersectionObserver(
          function (entries) {
            entries.forEach(function (entry) {
              if (!entry.isIntersecting) return;
              show(entry.target);
              headingObserver.unobserve(entry.target);
            });
          },
          { rootMargin: "0px 0px -12% 0px", threshold: 0.15 }
        );

        Array.prototype.forEach.call(headings, function (heading) {
          if (heading.getBoundingClientRect().top < window.innerHeight * 0.92) {
            heading.classList.add("is-in");
            return;
          }

          heading.classList.add("spatial-heading");
          headingObserver.observe(heading);
        });

        /* never leave a heading hidden if the observer never fires */
        window.setTimeout(function () {
          Array.prototype.forEach.call(headings, function (heading) {
            if (heading.classList.contains("spatial-heading")) show(heading);
          });
        }, 6000);
      }
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();

/* ---- hero name gradient wave ------------------------------------------ */
(function animateHeroNameGradient() {
  const targets = document.querySelectorAll('#home h1, #home h1 span');
  if (!targets.length) return;
  let pos = 0;
  function step() {
    pos = (pos + 0.6) % 300;
    targets.forEach(el => {
      el.style.setProperty('background-position', `${pos}% 50%`, 'important');
    });
    requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
})();

/* ---- universal glass shimmer beam ------------------------------------- */
(function attachUniversalGlassShimmer() {
  const selectors = [
    '#about article, #about [class*="card"]',
    '#experience article, #experience [class*="card"]',
    '#projects article, #projects [class*="card"]',
    '#client-work article, #client-work [class*="card"]',
    '#skills article, #skills [class*="bento"], #skills [class*="card"]',
    '#certifications-3d article, #certifications-3d [class*="card"]',
    '#contact article, #contact [class*="card"], #contact [class*="strip"]'
  ];
  const cards = document.querySelectorAll(selectors.join(','));
  cards.forEach((card, idx) => {
    if (card.querySelector('.glass-shimmer-beam')) return;
    card.classList.add('has-glass-shimmer');
    const beam = document.createElement('span');
    beam.className = 'glass-shimmer-beam';
    beam.style.animationDelay = `${(idx % 5) * 0.7}s`;
    card.appendChild(beam);
  });
})();

/* ---- inject visible card shimmers ------------------------------------- */
(function injectVisibleCardShimmers() {
  const cardContainers = document.querySelectorAll(
    '#about .about-cards, #experience [class*="grid"], #experience [class*="timeline"], #projects [class*="grid"], #client-work [class*="grid"], #skills [class*="grid"], #certifications-3d .cert-grid, #contact [class*="grid"]'
  );
  const directCards = [];
  cardContainers.forEach(box => {
    Array.from(box.children).forEach(child => {
      if (child.tagName !== 'DIV' && child.tagName !== 'ARTICLE') return;
      // Skip text-only columns / heading wrappers in #about.
      if (child.classList.contains('about-copy')) return;
      const cls = child.className || '';
      const isCard = /card|bento|strip|item|form|edu/i.test(cls);
      if (!isCard && child.tagName !== 'ARTICLE') return;
      directCards.push(child);
    });
  });
  const extraCards = document.querySelectorAll('#contact [class*="strip"], #contact [class*="item"]');
  [...directCards, ...extraCards].forEach((card, i) => {
    if (card.querySelector('.universal-shimmer-layer')) return;
    card.style.setProperty('position', 'relative', 'important');
    card.style.setProperty('overflow', 'hidden', 'important');
    const shimmer = document.createElement('span');
    shimmer.className = 'universal-shimmer-layer';
    shimmer.style.setProperty('animation-delay', `${(i % 5) * 0.65}s`, 'important');
    card.appendChild(shimmer);
  });
})();

(function removeAboutWrapperBox() {
  const about = document.querySelector('#about');
  if (!about) return;
  const headings = about.querySelectorAll('h3, h4');
  const cardSet = new Set();
  headings.forEach(h => {
    const card = h.closest('article, div');
    if (card && !card.querySelector('h2')) cardSet.add(card);
  });
  cardSet.forEach(card => {
    let parent = card.parentElement;
    while (parent && parent !== about.parentElement) {
      if (!cardSet.has(parent)) {
        parent.style.setProperty('background', 'transparent', 'important');
        parent.style.setProperty('background-color', 'transparent', 'important');
        parent.style.setProperty('border', 'none', 'important');
        parent.style.setProperty('box-shadow', 'none', 'important');
        parent.style.setProperty('backdrop-filter', 'none', 'important');
      }
      parent = parent.parentElement;
    }
  });
})();





(function forceEcosystemAndMobileHire() {
  const ecoTitle = document.getElementById('laptopShowcaseTitle');
  if (ecoTitle) {
    ecoTitle.style.setProperty('display', 'block', 'important');
    ecoTitle.style.setProperty('opacity', '1', 'important');
    ecoTitle.style.setProperty('visibility', 'visible', 'important');
    ecoTitle.style.setProperty('color', '#6EE7B7', 'important');
    ecoTitle.style.setProperty('-webkit-text-fill-color', '#6EE7B7', 'important');
  }
  const hireBtn = document.querySelector('#mainNav a.nav-hire');
  if (hireBtn) {
    hireBtn.style.setProperty('position', 'relative', 'important');
    hireBtn.style.setProperty('overflow', 'hidden', 'important');
    hireBtn.style.setProperty('background', 'linear-gradient(125deg, #10B981 0%, #059669 40%, #D4AF37 78%, #34D399 100%)', 'important');
    hireBtn.style.setProperty('background-size', '250% 250%', 'important');
    hireBtn.style.setProperty('color', '#03110B', 'important');
    hireBtn.style.setProperty('-webkit-text-fill-color', '#03110B', 'important');
    hireBtn.style.setProperty('font-weight', '800', 'important');
    hireBtn.style.setProperty('border', '1px solid rgba(243, 211, 122, 0.85)', 'important');
    hireBtn.style.setProperty('box-shadow', '0 10px 26px rgba(16, 185, 129, 0.38), 0 0 18px rgba(212, 175, 55, 0.28)', 'important');
    if (!hireBtn.querySelector('.hire-shine-beam')) {
      const beam = document.createElement('span');
      beam.className = 'hire-shine-beam';
      beam.style.cssText = 'position:absolute;top:-40%;left:-75%;width:50%;height:200%;background:linear-gradient(90deg,transparent,rgba(255,255,255,0.55),transparent);transform:rotate(24deg);pointer-events:none;animation:mobileHireBeam 3s ease-in-out infinite;';
      hireBtn.appendChild(beam);
    }
  }
})();

(function syncLiquidGoldEmeraldWaves() {
  const liquidGradient = 'linear-gradient(105deg, #059669 0%, #10B981 24%, #D4AF37 48%, #FDE68A 56%, #10B981 78%, #059669 100%)';

  // 1. Apply infinite flowing Gold-Emerald gradient text to Ecosystem Heading (#laptopShowcaseTitle)
  const ecoHeading = document.getElementById('laptopShowcaseTitle');
  if (ecoHeading) {
    ecoHeading.style.setProperty('display', 'inline-block', 'important');
    ecoHeading.style.setProperty('opacity', '1', 'important');
    ecoHeading.style.setProperty('visibility', 'visible', 'important');
    ecoHeading.style.setProperty('background-image', liquidGradient, 'important');
    ecoHeading.style.setProperty('background-size', '300% 100%', 'important');
    ecoHeading.style.setProperty('-webkit-background-clip', 'text', 'important');
    ecoHeading.style.setProperty('background-clip', 'text', 'important');
    ecoHeading.style.setProperty('-webkit-text-fill-color', 'transparent', 'important');
    ecoHeading.style.setProperty('color', 'transparent', 'important');
  }

  // 2. Apply infinite flowing Gold-Emerald gradient background to Mobile & Desktop "Hire Me" buttons
  const hireButtons = document.querySelectorAll('#mainNav a.nav-hire, .header-cta');
  const hireGradient = 'linear-gradient(100deg, #34D399 0%, #2DD4BF 28%, #D4AF37 56%, #F3D37A 72%, #34D399 100%)';
  hireButtons.forEach(btn => {
    btn.style.setProperty('background-image', hireGradient, 'important');
    btn.style.setProperty('background-size', '280% 100%', 'important');
    btn.style.setProperty('color', '#03150E', 'important');
    btn.style.setProperty('-webkit-text-fill-color', '#03150E', 'important');
    btn.style.setProperty('font-weight', '800', 'important');
    btn.style.setProperty('border', '1px solid rgba(243, 211, 122, 0.85)', 'important');
    btn.style.setProperty('box-shadow', 'inset 0 1px 0 rgba(255,255,255,0.45), 0 10px 28px rgba(16,185,129,0.38)', 'important');
    if (btn.matches('#mainNav a.nav-hire') && !btn.textContent.includes('→')) {
      btn.textContent = 'Hire Me →';
    }
  });

  // 3. Smooth 60fps infinite wave animation across both Ecosystem Heading & Hire Me buttons
  let wavePos = 0;
  function animateWave() {
    wavePos = (wavePos + 1.65) % 300;
    if (ecoHeading) {
      ecoHeading.style.setProperty('background-position', `${wavePos}% 50%`, 'important');
    }
    hireButtons.forEach(btn => {
      btn.style.setProperty('background-position', `${wavePos}% 50%`, 'important');
    });
    requestAnimationFrame(animateWave);
  }
  requestAnimationFrame(animateWave);
})();

/* ------------------------------------------------------------------------
   Skills / Technical toolkit: syntax-highlight the code preview panel
   ------------------------------------------------------------------------ */
(function restoreSkillsPreviewHighlight() {
  const grid = document.querySelector('.tech-grid');
  if (!grid) return;

  function escapeHTML(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  const TOKEN = /(\"(?:[^\"\\]|\\.)*\"|'(?:[^'\\]|\\.)*')|(<![^>]*>|<\?[^>]*\?>|<\/?[A-Za-z][^>]*>)|(@[A-Za-z-]+)|(\[[A-Za-z_][\w.]*\])|(\b(?:def|async|await|public|class|function|return|const|let|var|new|SELECT|FROM|WHERE|use|Task|Widget|git)\b)|([A-Za-z_]\w*(?=\())|(\b\d+\b)/g;

  function highlightSnippet(raw) {
    let out = '';
    let last = 0;
    let match;
    TOKEN.lastIndex = 0;
    while ((match = TOKEN.exec(raw))) {
      if (match.index > last) out += escapeHTML(raw.slice(last, match.index));
      const text = escapeHTML(match[0]);
      if (match[1]) out += '<span class="tok-str">' + text + '</span>';
      else if (match[2]) out += '<span class="tok-tag">' + text + '</span>';
      else if (match[3]) out += '<span class="tok-at">' + text + '</span>';
      else if (match[4]) out += '<span class="tok-at">' + text + '</span>';
      else if (match[5]) out += '<span class="tok-kw">' + text + '</span>';
      else if (match[6]) out += '<span class="tok-fn">' + text + '</span>';
      else if (match[7]) out += '<span class="tok-num">' + text + '</span>';
      else out += text;
      last = TOKEN.lastIndex;
    }
    if (last < raw.length) out += escapeHTML(raw.slice(last));
    return out;
  }

  function paintCode() {
    const codeEl = document.querySelector('.tech-tag__code');
    if (!codeEl) return;
    const raw = codeEl.textContent || '';
    if (!raw) return;
    codeEl.innerHTML = highlightSnippet(raw);
  }

  function schedulePaint() {
    window.requestAnimationFrame(function () {
      paintCode();
      window.requestAnimationFrame(paintCode);
    });
  }

  grid.addEventListener('click', schedulePaint);
  grid.addEventListener('keydown', function (event) {
    if (event.key === 'Enter' || event.key === ' ' || event.key === 'Spacebar') {
      schedulePaint();
    }
  });
})();
