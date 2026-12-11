/* Local data layer: all persistent data lives in localStorage under "minitok_db". */
(function () {
  const KEY = "minitok_db";
  const CATEGORIES = [
    { id: "cartoons", name: "Cartoons", icon: "🎬" },
    { id: "animals", name: "Animals", icon: "🦁" },
    { id: "nursery", name: "Nursery Rhymes", icon: "🎵" },
    { id: "educational", name: "Educational Videos", icon: "📚" },
    { id: "science", name: "Science", icon: "🔬" },
    { id: "drawing", name: "Drawing", icon: "🎨" },
    { id: "funny", name: "Funny Videos", icon: "😄" },
    { id: "fairy", name: "Fairy Tales", icon: "🧚" },
    { id: "music", name: "Kids Music", icon: "🎶" },
    { id: "abc", name: "Learning ABC", icon: "🔤" },
    { id: "numbers", name: "Numbers", icon: "🔢" },
    { id: "stories", name: "Stories", icon: "📖" },
    { id: "sports", name: "Sports and Activities", icon: "⚽" }
  ];

  const SAMPLE_VIDEOS = [
    { id: "v1", title: "Happy Bunny Hops", category: "animals", age: 3, status: "published", creatorId: "u_admin", views: 128, watch: 940, desc: "A little bunny learns to hop.", thumb: "🐰", url: "" },
    { id: "v2", title: "Count to Ten Dance", category: "numbers", age: 4, status: "published", creatorId: "u_admin", views: 210, watch: 1500, desc: "Dance and count from 1 to 10.", thumb: "🔢", url: "" },
    { id: "v3", title: "Twinkle Little Star", category: "nursery", age: 2, status: "published", creatorId: "u_admin", views: 340, watch: 2600, desc: "A classic nursery rhyme.", thumb: "⭐", url: "" },
    { id: "v4", title: "ABC Adventure", category: "abc", age: 3, status: "published", creatorId: "u_admin", views: 95, watch: 700, desc: "Learn letters with friends.", thumb: "🔤", url: "" },
    { id: "v5", title: "Rainbow Drawing Fun", category: "drawing", age: 5, status: "published", creatorId: "u_admin", views: 60, watch: 410, desc: "Draw a colourful rainbow.", thumb: "🎨", url: "" },
    { id: "v6", title: "Why is the Sky Blue?", category: "science", age: 6, status: "published", creatorId: "u_admin", views: 74, watch: 520, desc: "Simple science for curious minds.", thumb: "🔬", url: "" },
    { id: "v7", title: "The Brave Little Turtle", category: "stories", age: 4, status: "published", creatorId: "u_admin", views: 180, watch: 1300, desc: "A bedtime story.", thumb: "🐢", url: "" },
    { id: "v8", title: "Silly Penguin Slide", category: "funny", age: 3, status: "published", creatorId: "u_admin", views: 255, watch: 1800, desc: "Penguins love to slide!", thumb: "🐧", url: "" },
    { id: "v9", title: "Glowing Pumpkin Fairy", category: "fairy", age: 5, status: "pending", creatorId: "u_admin", views: 0, watch: 0, desc: "A fairy tale awaiting review.", thumb: "🧚", url: "" }
  ];

  const SAMPLE_USERS = [
    { id: "u_admin", name: "Super Admin", email: "admin@minitok.app", password: "Admin#12345", role: "admin", verified: true, created: Date.now() - 86400000 * 40 },
    { id: "u_mod", name: "Moderator Mia", email: "mod@minitok.app", password: "Mod#12345", role: "moderator", verified: true, created: Date.now() - 86400000 * 30 },
    { id: "u_parent", name: "Parent Sam", email: "parent@minitok.app", password: "Parent#123", role: "parent", verified: true, created: Date.now() - 86400000 * 20, pin: "1234" },
    { id: "u_creator", name: "Creator Cleo", email: "creator@minitok.app", password: "Creator#123", role: "creator", verified: true, created: Date.now() - 86400000 * 15 }
  ];

  function freshDb() {
    return {
      users: SAMPLE_USERS.map(u => ({ ...u })),
      children: [
        { id: "c1", parentId: "u_parent", name: "Lily", age: 5, avatar: "🦊", dailyLimit: 60, ageLimit: 6, active: true },
        { id: "c2", parentId: "u_parent", name: "Max", age: 3, avatar: "🐻", dailyLimit: 30, ageLimit: 4, active: true }
      ],
      videos: SAMPLE_VIDEOS.map(v => ({ ...v })),
      reports: [],
      reviews: [],
      favorites: [],
      history: [],
      notifications: [],
      audit: [],
      blockedVideos: [],
      approvedVideos: [],
      session: null,
      settings: { siteName: "MiniTok", allowRegistration: true, maxUploadMb: 50, requireParentApproval: true },
      sessionUser: null,
      seq: 100
    };
  }

  let db = null;

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      db = raw ? JSON.parse(raw) : freshDb();
    } catch (e) {
      db = freshDb();
    }
    return db;
  }

  function save() {
    localStorage.setItem(KEY, JSON.stringify(db));
  }

  function uid(prefix) {
    db.seq += 1;
    return (prefix || "id") + "_" + Date.now().toString(36) + db.seq;
  }

  function audit(action, detail, actorId) {
    db.audit.unshift({ id: uid("a"), action, detail, actorId: actorId || (db.sessionUser && db.sessionUser.id) || "system", at: Date.now() });
    db.audit = db.audit.slice(0, 300);
    save();
  }

  function notify(userId, message) {
    db.notifications.unshift({ id: uid("n"), userId, message, read: false, at: Date.now() });
    db.notifications = db.notifications.slice(0, 200);
    save();
  }

  function reset() {
    db = freshDb();
    save();
  }

  load();
  if (!db.settings) { db = freshDb(); save(); }

  window.MiniDB = {
    get: () => db,
    save,
    uid,
    audit,
    notify,
    reset,
    CATEGORIES,
    catName: id => (CATEGORIES.find(c => c.id === id) || { name: id }).name,
    catIcon: id => (CATEGORIES.find(c => c.id === id) || { icon: "🎈" }).icon
  };
})();