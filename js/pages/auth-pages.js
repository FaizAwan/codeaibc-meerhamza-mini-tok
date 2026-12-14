/* Animated login, registration, forgot-password and reset pages — plus the account
   selection screen (Child / Parent / Creator) and the dedicated Child Login page.
   Play-Now flow: a guest clicking "Play Now" stores the game id, lands on account
   selection, logs in, and is sent straight back into the selected game. */
(function () {
  const R = MiniRouter.route;
  const esc = MiniUI.esc;
  const PENDING_KEY = "minitok_pending_game";

  // ----- Pending-game helpers (shared with the games routes via window.MiniAuthFlow) -----
  function rememberPendingGame(gameId) {
    try { sessionStorage.setItem(PENDING_KEY, gameId); } catch (e) { /* storage blocked */ }
  }
  function peekPendingGame() {
    try { return sessionStorage.getItem(PENDING_KEY); } catch (e) { return null; }
  }
  function takePendingGame() {
    try {
      const id = sessionStorage.getItem(PENDING_KEY);
      sessionStorage.removeItem(PENDING_KEY);
      return id;
    } catch (e) { return null; }
  }
  window.MiniAuthFlow = { rememberPendingGame, peekPendingGame, takePendingGame };

  function setMeta(title, desc) {
    document.title = title;
    const m = document.querySelector('meta[name="description"]');
    if (m) m.setAttribute("content", desc);
  }

  function wrap(inner) {
    return `<div class="auth-wrap"><div style="width:100%;max-width:420px">
      <div style="text-align:center;margin-bottom:10px"><a href="#/" class="brand" style="justify-content:center"><span class="mascot-big" style="font-size:56px">🐰</span></a></div>
      ${inner}</div></div>`;
  }

  function setErr(box, msg) {
    if (!box) return;
    box.textContent = msg || "";
    box.className = msg ? "error-text" : "";
  }

  // Cute star mascot (inline SVG, no external assets).
  const STAR_MASCOT = `<svg class="cl-mascot" viewBox="0 0 120 120" role="img" aria-label="Cute smiling star mascot waving hello">
    <defs><linearGradient id="clg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ffe08a"></stop><stop offset="1" stop-color="#ffb703"></stop></linearGradient></defs>
    <path d="M60 10 L72.9 44.2 L109.5 45.9 L80.9 68.8 L90.6 104.1 L60 84 L29.4 104.1 L39.1 68.8 L10.5 45.9 L47.1 44.2 Z"
      fill="url(#clg)" stroke="#e09b00" stroke-width="3" stroke-linejoin="round"></path>
    <circle cx="50" cy="58" r="5" fill="#2b2350"></circle>
    <circle cx="70" cy="58" r="5" fill="#2b2350"></circle>
    <circle cx="52" cy="56" r="1.8" fill="#fff"></circle>
    <circle cx="72" cy="56" r="1.8" fill="#fff"></circle>
    <path d="M50 70 Q60 80 70 70" stroke="#2b2350" stroke-width="4" fill="none" stroke-linecap="round"></path>
    <circle cx="42" cy="66" r="6" fill="#ff9eb5" opacity=".7"></circle>
    <circle cx="78" cy="66" r="6" fill="#ff9eb5" opacity=".7"></circle>
  </svg>`;

  // ---------- ACCOUNT SELECTION (Child / Parent / Creator) ----------
  R("login/select", { guest: true }, (el) => {
    setMeta("Choose your account – MiniTok", "Log in as a child, parent or content creator to play MiniTok games and manage your family.");
    const pending = peekPendingGame();
    el.innerHTML = `<div class="auth-wrap"><div style="width:100%;max-width:940px">
      <div style="text-align:center;margin-bottom:16px">
        <a href="#/" class="brand" style="justify-content:center"><span class="mascot-big" style="font-size:56px">🐰</span></a>
        <h1 style="margin:6px 0 4px">Who is playing today? 🌈</h1>
        <p class="hint">Pick your account type to continue.</p>
        ${pending ? `<p class="coin-purse" style="margin:12px auto 0">🎮 Your game is ready! Log in to start playing.</p>` : ""}
      </div>
      <div class="acct-grid">
        <div class="acct-card acct-child">
          <div class="acct-icon" aria-hidden="true">🧒</div>
          <h2>Child Login</h2>
          <p class="hint">Play your games with your own username and secret PIN.</p>
          <a class="btn btn-sky" href="#/child/login" data-go="#/child/login">🧒 Child Login</a>
        </div>
        <div class="acct-card acct-parent">
          <div class="acct-icon" aria-hidden="true">👨‍👩‍👧</div>
          <h2>Parent Login</h2>
          <p class="hint">Email and password. Manage children, screen time and games.</p>
          <a class="btn btn-yellow" href="#/login" data-go="#/login">👨‍👩‍👧 Parent Login</a>
        </div>
        <div class="acct-card acct-creator">
          <div class="acct-icon" aria-hidden="true">🎨</div>
          <h2>Creator Login</h2>
          <p class="hint">Email and password. Upload and manage your videos.</p>
          <a class="btn btn-mint" href="#/login" data-go="#/login">🎨 Creator Login</a>
        </div>
      </div>
      <p style="text-align:center;margin-top:18px"><a href="#/games" data-go="#/games">← Maybe later, back to the Games Gallery</a></p>
    </div></div>`;
  });

  // ---------- CHILD LOGIN ----------
  R("child/login", { guest: true }, (el) => {
    setMeta("Child Login – MiniTok", "Children log in with their username and secret PIN to play their approved games on MiniTok.");
    el.innerHTML = wrap(`
      <div class="glass auth-card child-login">
        <div style="text-align:center">${STAR_MASCOT}</div>
        <h1 style="text-align:center;margin:8px 0 4px;font-size:clamp(22px,4vw,28px)">Welcome Back, Little Star!</h1>
        <p class="sub" style="text-align:center">Enter your username and secret PIN to play.</p>
        <form id="child-login-form" novalidate>
          <div class="field">
            <label for="cu">Child username or Child ID</label>
            <input class="input" id="cu" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="e.g. lily_star">
          </div>
          <div class="field pw-field">
            <label for="cp">Password or secret PIN</label>
            <input class="input" id="cp" type="password" autocomplete="current-password" inputmode="numeric" placeholder="••••">
            <button type="button" class="pw-toggle" id="cp-toggle" aria-label="Show password" aria-pressed="false">👁️</button>
          </div>
          <p id="child-auth-err" role="alert" aria-live="polite"></p>
          <button class="btn btn-sky" id="child-login-btn" style="width:100%" type="submit">🌟 Log in and play</button>
        </form>
        <p style="text-align:center;margin-top:14px"><a href="#/login/select" data-go="#/login/select">← Back to account selection</a></p>
        <p class="hint" style="text-align:center;margin-top:6px">Your parent creates your username and PIN in the Parent Dashboard.</p>
      </div>`);

    const userInput = el.querySelector("#cu");
    const pinInput = el.querySelector("#cp");
    const errBox = el.querySelector("#child-auth-err");
    const btn = el.querySelector("#child-login-btn");
    const toggle = el.querySelector("#cp-toggle");

    // Show / hide the PIN with an accessible label and icon swap.
    toggle.onclick = () => {
      const show = pinInput.type === "password";
      pinInput.type = show ? "text" : "password";
      toggle.textContent = show ? "🙈" : "👁️";
      toggle.setAttribute("aria-label", show ? "Hide password" : "Show password");
      toggle.setAttribute("aria-pressed", String(show));
      pinInput.focus();
    };

    el.querySelector("#child-login-form").addEventListener("submit", e => {
      e.preventDefault();
      const username = userInput.value.trim();
      const pin = pinInput.value.trim();
      if (!username && !pin) return setErr(errBox, "Please enter your username and your secret PIN. 🌟");
      if (!username) return setErr(errBox, "Please type your username or Child ID first.");
      if (!pin) return setErr(errBox, "Don't forget your secret PIN! 🔢");
      btn.disabled = true;
      btn.textContent = "Checking…";
      let res;
      try {
        res = MiniAuth.childLogin(username, pin);
      } catch (ex) {
        res = { ok: false, error: "Something went wrong. Please ask a grown-up for help." };
      }
      btn.disabled = false;
      btn.textContent = "🌟 Log in and play";
      if (!res.ok) {
        pinInput.value = "";
        pinInput.focus();
        return setErr(errBox, res.error);
      }
      setErr(errBox, "");
      const pending = takePendingGame();
      MiniUI.toast("Welcome back, " + res.user.name + "! 🌈");
      MiniRouter.go(pending ? "#/games/play/" + encodeURIComponent(pending) : "#/child/dashboard");
    });
    userInput.focus();
  });

  // ---------- PARENT / CREATOR LOGIN + REGISTRATION ----------
  R("login", { guest: true }, (el) => {
    setMeta("Log in – MiniTok", "Log in or create a parent or creator account on MiniTok, the safe kids video and games platform.");
    el.innerHTML = wrap(`
      <div class="glass auth-card">
        <h2>Welcome back 👋</h2>
        <p class="sub">Log in to continue your adventure</p>
        <div class="tabs" role="tablist">
          <button type="button" class="active" data-tab="login">Log in</button>
          <button type="button" data-tab="register">Create account</button>
        </div>
        <form id="login-form" novalidate>
          <div class="field"><label for="le">Email</label><input class="input" id="le" type="email" autocomplete="username" required></div>
          <div class="field"><label for="lp">Password</label><input class="input" id="lp" type="password" autocomplete="current-password" required></div>
          <p id="auth-err" role="alert"></p>
          <button class="btn btn-sky" id="login-btn" style="width:100%" type="submit">Log in ✨</button>
          <p class="hint" style="margin-top:12px">Demo parent: parent@minitok.app / Parent#123</p>
        </form>
        <p style="text-align:center;margin-top:10px"><a href="#/child/login" data-go="#/child/login">🧒 Logging in as a child? Use the Child Login</a></p>
        <form id="reg-form" novalidate style="display:none">
          <div class="field"><label for="rn">Full name</label><input class="input" id="rn" required></div>
          <div class="field"><label for="re">Email</label><input class="input" id="re" type="email" required></div>
          <div class="field"><label for="rp">Password (min 8 characters)</label><input class="input" id="rp" type="password" minlength="8" required></div>
          <div class="field"><label for="rr">I am a…</label>
            <select class="input" id="rr"><option value="parent">Parent</option><option value="creator">Content creator</option></select></div>
          <div class="field"><label for="rpin">Parent PIN (4 digits)</label><input class="input" id="rpin" inputmode="numeric" pattern="\\d{4}" maxlength="4"></div>
          <label style="display:flex;gap:8px;align-items:center;font-size:14px"><input type="checkbox" id="rterms" required> I accept the <a href="#/terms">Terms</a> and <a href="#/privacy">Privacy Policy</a></label>
          <p id="auth-err2" role="alert" style="margin-top:10px"></p>
          <button class="btn btn-mint" id="reg-btn" style="width:100%" type="submit">Create account 🌈</button>
        </form>
        <p style="text-align:center;margin-top:14px"><a href="#/forgot">Forgot password?</a></p>
      </div>`);

    el.querySelectorAll(".tabs button").forEach(b => b.onclick = () => {
      el.querySelectorAll(".tabs button").forEach(x => x.classList.toggle("active", x === b));
      const reg = b.dataset.tab === "register";
      el.querySelector("#login-form").style.display = reg ? "none" : "block";
      el.querySelector("#reg-form").style.display = reg ? "block" : "none";
    });

    el.querySelector("#login-form").addEventListener("submit", async e => {
      e.preventDefault();
      const errBox = el.querySelector("#auth-err");
      const email = el.querySelector("#le").value.trim();
      const pw = el.querySelector("#lp").value;
      if (!email || !pw) return setErr(errBox, "Please enter your email and password.");
      const btn = el.querySelector("#login-btn");
      btn.disabled = true;
      btn.textContent = "Logging in…";
      let res;
      try {
        res = await MiniAuth.login(email, pw);
      } catch (ex) {
        res = { ok: false, error: "Something went wrong. Please try again." };
      }
      btn.disabled = false;
      btn.textContent = "Log in ✨";
      if (!res.ok) return setErr(errBox, res.error);
      setErr(errBox, "");
      // Play-Now flow: children jump straight back into their game; parents and
      // creators go to their dashboards with a clear explanation.
      const pending = takePendingGame();
      if (pending && res.user.role === "child") {
        MiniUI.toast("Welcome back, " + res.user.name + "! 🎮");
        MiniRouter.go("#/games/play/" + encodeURIComponent(pending));
        return;
      }
      if (pending) MiniUI.toast("Games are played from a child account — you can set one up in your dashboard. 🎮");
      MiniUI.toast("Welcome back, " + res.user.name + "! 🎉");
      MiniRouter.go(MiniAuth.homeFor(res.user.role));
    });

    el.querySelector("#reg-form").addEventListener("submit", async e => {
      e.preventDefault();
      const name = el.querySelector("#rn").value.trim();
      const email = el.querySelector("#re").value.trim();
      const password = el.querySelector("#rp").value;
      const role = el.querySelector("#rr").value;
      const pin = el.querySelector("#rpin").value.trim();
      const box = el.querySelector("#auth-err2");
      if (password.length < 8) return setErr(box, "Password must be at least 8 characters.");
      if (pin && !/^\d{4}$/.test(pin)) return setErr(box, "PIN must be exactly 4 digits.");
      const res = await MiniAuth.register({ name, email, password, role, pin: pin || null });
      if (!res.ok) return setErr(box, res.error);
      await MiniAuth.login(email, password);
      const pending = takePendingGame();
      if (pending) MiniUI.toast("Games are played from a child account — add one in your dashboard. 🎮");
      MiniUI.toast("Account created! Welcome to MiniTok 🌈");
      MiniRouter.go(MiniAuth.homeFor(role));
    });
  });

  R("forgot", { guest: true }, (el) => {
    setMeta("Forgot password – MiniTok", "Reset your MiniTok parent or creator account password.");
    el.innerHTML = wrap(`
      <div class="glass auth-card">
        <h2>Forgot password 🔑</h2>
        <p class="sub">Enter your email and we will help you reset it.</p>
        <form id="fp">
          <div class="field"><label for="fe">Email</label><input class="input" id="fe" type="email" required></div>
          <button class="btn btn-sky" style="width:100%" type="submit">Send reset link</button>
        </form>
        <p style="text-align:center;margin-top:14px"><a href="#/login">← Back to login</a></p>
      </div>`);
    el.querySelector("#fp").addEventListener("submit", e => {
      e.preventDefault();
      const email = el.querySelector("#fe").value.trim();
      const exists = MiniDB.get().users.some(u => u.email.toLowerCase() === email.toLowerCase());
      if (!exists) return MiniUI.toast("No account found with that email.", "error");
      MiniRouter.go("#/reset?email=" + encodeURIComponent(email));
    });
  });

  R("reset", { guest: true }, (el) => {
    const email = decodeURIComponent((location.hash.split("email=")[1] || ""));
    setMeta("Set a new password – MiniTok", "Choose a new password for your MiniTok account.");
    el.innerHTML = wrap(`
      <div class="glass auth-card">
        <h2>Set a new password</h2>
        <p class="sub">For ${esc(email)}</p>
        <form id="rs">
          <div class="field"><label for="np">New password (min 8 characters)</label><input class="input" id="np" type="password" minlength="8" required></div>
          <div class="field"><label for="np2">Confirm password</label><input class="input" id="np2" type="password" minlength="8" required></div>
          <p id="auth-err" role="alert"></p>
          <button class="btn btn-mint" style="width:100%" type="submit">Save password</button>
        </form>
      </div>`);
    el.querySelector("#rs").addEventListener("submit", async e => {
      e.preventDefault();
      const errBox = el.querySelector("#auth-err");
      const a = el.querySelector("#np").value, b = el.querySelector("#np2").value;
      if (a.length < 8) return setErr(errBox, "Password must be at least 8 characters.");
      if (a !== b) return setErr(errBox, "Passwords do not match.");
      const res = await MiniAuth.resetPassword(email, a);
      if (!res.ok) return setErr(errBox, res.error);
      MiniUI.toast("Password updated! You can log in now. ✅");
      MiniRouter.go("#/login");
    });
  });
})();