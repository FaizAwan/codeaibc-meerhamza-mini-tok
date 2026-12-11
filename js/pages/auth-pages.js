/* Animated login, registration, forgot-password and reset pages. */
(function () {
  const R = MiniRouter.route;
  const esc = MiniUI.esc;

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

  R("login", { guest: true }, (el) => {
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
      MiniUI.toast("Account created! Welcome to MiniTok 🌈");
      MiniRouter.go(MiniAuth.homeFor(role));
    });
  });

  R("forgot", { guest: true }, (el) => {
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