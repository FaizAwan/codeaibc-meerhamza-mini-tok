/* Authentication, sessions, roles and PIN protection (demo: hashed with SHA-256 in-browser). */
(function () {
  // Permissions are read from the editable role table in the database, so Super Admin can change them.
  function perms(role) {
    const db = MiniDB.get();
    return (db.rolePerms && db.rolePerms[role]) || MiniDB.DEFAULT_ROLE_PERMS[role] || [];
  }

  // Real dashboard routes, one per role. Login and guards always send users here.
  const HOME = {
    child: "#/child/dashboard",
    parent: "#/parent/dashboard",
    creator: "#/creator/dashboard",
    moderator: "#/moderator/dashboard",
    admin: "#/admin/dashboard",
    super_admin: "#/master/dashboard"
  };

  const ROLE_LABEL = {
    child: "Child", parent: "Parent", creator: "Creator",
    moderator: "Moderator", admin: "Admin", super_admin: "Super Admin"
  };

  async function sha256(text) {
    const data = new TextEncoder().encode(text);
    const buf = await crypto.subtle.digest("SHA-256", data);
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
  }

  function currentUser() {
    const db = MiniDB.get();
    return db.sessionUser || null;
  }

  // Super Admin (and the Root Owner) always has full access to every page,
  // regardless of what the editable role table says.
  function can(perm) {
    const u = currentUser();
    if (!u) return false;
    if (u.role === "super_admin") return true;
    return perms(u.role).includes(perm);
  }

  function isSuperAdmin(user) {
    const u = user || currentUser();
    return !!u && u.role === "super_admin";
  }

  function homeFor(role) { return HOME[role] || "#/login"; }

  // Accepts either the email address or the username (e.g. "admin").
  function findAccount(identifier) {
    const key = String(identifier || "").trim().toLowerCase();
    return MiniDB.get().users.find(u =>
      u.email.toLowerCase() === key || (u.username && u.username.toLowerCase() === key)
    );
  }

  async function login(identifier, password) {
    const db = MiniDB.get();
    const user = findAccount(identifier);
    if (!user) return { ok: false, error: "No account found with that username or email." };
    if (user.suspended) return { ok: false, error: "This account is suspended. Please contact the platform owner." };
    const hashed = await sha256(password);
    const matches = user.passwordHash ? user.passwordHash === hashed : user.password === password;
    if (!matches) return { ok: false, error: "Wrong password. Please try again." };
    if (!user.passwordHash) { user.passwordHash = hashed; delete user.password; }
    db.sessionUser = { id: user.id, name: user.name, email: user.email, role: user.role, at: Date.now() };
    MiniDB.audit("login", user.email, user.id);
    MiniDB.save();
    return { ok: true, user: db.sessionUser };
  }

  async function register(data) {
    const db = MiniDB.get();
    if (!db.settings.allowRegistration) return { ok: false, error: "Registration is closed." };
    if (db.users.some(u => u.email.toLowerCase() === data.email.toLowerCase())) {
      return { ok: false, error: "This email is already registered." };
    }
    const user = {
      id: MiniDB.uid("u"), name: data.name, email: data.email, role: data.role || "parent",
      passwordHash: await sha256(data.password), verified: data.role !== "creator",
      created: Date.now(), pin: data.pin || null, suspended: false
    };
    db.users.push(user);
    MiniDB.audit("register", user.email + " (" + user.role + ")", user.id);
    MiniDB.notify(user.id, "Welcome to MiniTok, " + user.name + "! 🎉");
    MiniDB.save();
    return { ok: true, user };
  }

  function logout() {
    const db = MiniDB.get();
    if (db.sessionUser) MiniDB.audit("logout", db.sessionUser.email);
    db.sessionUser = null;
    MiniDB.save();
  }

  async function resetPassword(email, newPassword) {
    const db = MiniDB.get();
    const user = db.users.find(u => u.email.toLowerCase() === String(email).trim().toLowerCase());
    if (!user) return { ok: false, error: "No account found with that email." };
    user.passwordHash = await sha256(newPassword);
    delete user.password;
    MiniDB.audit("password_reset", user.email, user.id);
    MiniDB.notify(user.id, "Your password was changed.");
    MiniDB.save();
    return { ok: true };
  }

  async function verifyPin(pin) {
    const u = currentUser();
    if (!u) return false;
    const user = MiniDB.get().users.find(x => x.id === u.id);
    return !!user && user.pin === pin;
  }

  window.MiniAuth = {
    sha256, currentUser, can, homeFor, login, register, logout, resetPassword, verifyPin,
    isSuperAdmin, perms, findAccount, ROLE_LABEL, HOME
  };
})();