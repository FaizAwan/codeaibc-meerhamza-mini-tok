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

  // Public, royalty-free sample MP4 clips (Google sample bucket). Used as playable demo shorts.
  const DEMO_VIDEO_URLS = [
    "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
    "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4",
    "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
    "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4",
    "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4",
    "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4",
    "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerMeltdowns.mp4",
    "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4"
  ];

  // thumbImg: a front thumbnail image URL. Empty string means "use the emoji thumb".
  // url: a playable demo MP4 for the shorts feed and the player. Empty means "no file yet".
  const SAMPLE_VIDEOS = [
    { id: "v1", title: "Happy Bunny Hops", category: "animals", age: 3, status: "published", creatorId: "u_admin", views: 128, watch: 940, desc: "A little bunny learns to hop.", thumb: "🐰", thumbImg: "https://picsum.photos/seed/minitok-bunny/360/480", url: DEMO_VIDEO_URLS[0], hashtags: ["#bunny", "#animals"], likes: 42, comments: 6 },
    { id: "v2", title: "Count to Ten Dance", category: "numbers", age: 4, status: "published", creatorId: "u_admin", views: 210, watch: 1500, desc: "Dance and count from 1 to 10.", thumb: "🔢", thumbImg: "https://picsum.photos/seed/minitok-count/360/480", url: DEMO_VIDEO_URLS[1], hashtags: ["#numbers", "#dance"], likes: 77, comments: 12 },
    { id: "v3", title: "Twinkle Little Star", category: "nursery", age: 2, status: "published", creatorId: "u_admin", views: 340, watch: 2600, desc: "A classic nursery rhyme.", thumb: "⭐", thumbImg: "https://picsum.photos/seed/minitok-star/360/480", url: DEMO_VIDEO_URLS[2], hashtags: ["#rhymes", "#music"], likes: 120, comments: 18 },
    { id: "v4", title: "ABC Adventure", category: "abc", age: 3, status: "published", creatorId: "u_admin", views: 95, watch: 700, desc: "Learn letters with friends.", thumb: "🔤", thumbImg: "https://picsum.photos/seed/minitok-abc/360/480", url: DEMO_VIDEO_URLS[3], hashtags: ["#abc", "#learning"], likes: 31, comments: 4 },
    { id: "v5", title: "Rainbow Drawing Fun", category: "drawing", age: 5, status: "published", creatorId: "u_admin", views: 60, watch: 410, desc: "Draw a colourful rainbow.", thumb: "🎨", thumbImg: "https://picsum.photos/seed/minitok-rainbow/360/480", url: DEMO_VIDEO_URLS[4], hashtags: ["#art", "#rainbow"], likes: 25, comments: 3 },
    { id: "v6", title: "Why is the Sky Blue?", category: "science", age: 6, status: "published", creatorId: "u_admin", views: 74, watch: 520, desc: "Simple science for curious minds.", thumb: "🔬", thumbImg: "https://picsum.photos/seed/minitok-sky/360/480", url: DEMO_VIDEO_URLS[5], hashtags: ["#science", "#sky"], likes: 29, comments: 5 },
    { id: "v7", title: "The Brave Little Turtle", category: "stories", age: 4, status: "published", creatorId: "u_admin", views: 180, watch: 1300, desc: "A bedtime story.", thumb: "🐢", thumbImg: "https://picsum.photos/seed/minitok-turtle/360/480", url: DEMO_VIDEO_URLS[6], hashtags: ["#story", "#bedtime"], likes: 64, comments: 9 },
    { id: "v8", title: "Silly Penguin Slide", category: "funny", age: 3, status: "published", creatorId: "u_admin", views: 255, watch: 1800, desc: "Penguins love to slide!", thumb: "🐧", thumbImg: "https://picsum.photos/seed/minitok-penguin/360/480", url: DEMO_VIDEO_URLS[7], hashtags: ["#funny", "#penguin"], likes: 98, comments: 14 },
    { id: "v9", title: "Glowing Pumpkin Fairy", category: "fairy", age: 5, status: "pending", creatorId: "u_admin", views: 0, watch: 0, desc: "A fairy tale awaiting review.", thumb: "🧚", thumbImg: "https://picsum.photos/seed/minitok-fairy/360/480", url: "", hashtags: ["#fairy"], likes: 0, comments: 0 }
  ];

  // The Root Super Admin is the single permanent owner account. It is never duplicated.
  // Username "admin", password "admin" (local development only), role "root_super_admin", root: true.
  const ROOT_EMAIL = "admin@minitok.app";
  const SAMPLE_USERS = [
    { id: "u_admin", name: "Root Owner", email: ROOT_EMAIL, username: "admin", password: "admin", role: "root_super_admin", root: true, verified: true, created: Date.now() - 86400000 * 40, suspended: false, status: "active", lastLogin: null, lastActivity: null },
    { id: "u_mod", name: "Moderator Mia", email: "mod@minitok.app", password: "Mod#12345", role: "moderator", verified: true, created: Date.now() - 86400000 * 30, suspended: false, status: "active", lastLogin: null, lastActivity: null },
    { id: "u_parent", name: "Parent Sam", email: "parent@minitok.app", password: "Parent#123", role: "parent", verified: true, created: Date.now() - 86400000 * 20, pin: "1234", suspended: false, status: "active", lastLogin: null, lastActivity: null },
    { id: "u_creator", name: "Creator Cleo", email: "creator@minitok.app", password: "Creator#123", role: "creator", verified: true, created: Date.now() - 86400000 * 15, suspended: false, status: "active", lastLogin: null, lastActivity: null }
  ];

  // Default permission sets per role. Root Super Admin's are fixed in code; others are editable by Super Admin.
  const DEFAULT_ROLE_PERMS = {
    root_super_admin: ["master", "admin", "moderator", "creator", "parent", "child", "settings", "owner"],
    parent: ["parent", "child", "settings"],
    child: ["child"],
    creator: ["creator", "settings"],
    moderator: ["moderator", "settings"],
    admin: ["admin", "moderator", "creator", "parent", "child", "settings"],
    super_admin: ["master", "admin", "moderator", "creator", "parent", "child", "settings", "owner"]
  };

  const DEFAULT_SETTINGS = {
    siteName: "MiniTok",
    logoUrl: "",
    themeColor: "#c9b8f5",
    accentColor: "#9fd8f5",
    allowRegistration: true,
    maxUploadMb: 50,
    requireParentApproval: true
  };

  // ----- Games Zone catalog -----
  // playable: a real game engine is wired up (guests can play these as free demos too).
  // Others are shown as "Coming soon" (never fake-playable).
  const GAME_CATS = [
    { id: "educational", name: "Educational", icon: "📚" },
    { id: "puzzle", name: "Puzzle", icon: "🧩" },
    { id: "creative", name: "Creative", icon: "🎨" },
    { id: "fun", name: "Fun", icon: "🎈" },
    { id: "brain", name: "Brain", icon: "🧠" }
  ];

  const GAMES = [
    { id: "abc", name: "ABC Alphabet Game", cat: "educational", age: 3, icon: "🔤", desc: "Recognise letters and their first words.", playable: true, status: "published", enabled: true, thumbImg: "" },
    { id: "numbers", name: "Learn Numbers", cat: "educational", age: 3, icon: "🔢", desc: "Count, match and trace numbers.", playable: false, status: "published", enabled: true, thumbImg: "" },
    { id: "spelling", name: "Spelling Challenge", cat: "educational", age: 5, icon: "✏️", desc: "Spell everyday words letter by letter.", playable: false, status: "published", enabled: true, thumbImg: "" },
    { id: "vocab", name: "English Vocabulary", cat: "educational", age: 5, icon: "🗣️", desc: "Learn new words with pictures.", playable: false, status: "published", enabled: true, thumbImg: "" },
    { id: "mathc", name: "Math Challenge", cat: "educational", age: 5, icon: "➕", desc: "A timed arithmetic quiz with three levels.", playable: true, status: "published", enabled: true, thumbImg: "" },
    { id: "wordmatch", name: "Word Matching", cat: "educational", age: 4, icon: "🃏", desc: "Match words to the right pictures.", playable: false, status: "published", enabled: true, thumbImg: "" },
    { id: "jigsaw", name: "Jigsaw Puzzle", cat: "puzzle", age: 4, icon: "🧩", desc: "Drag tiles to rebuild the picture.", playable: true, status: "published", enabled: true, thumbImg: "" },
    { id: "memory", name: "Memory Matching", cat: "puzzle", age: 3, icon: "🃏", desc: "Flip cards and find every pair.", playable: true, status: "published", enabled: true, thumbImg: "" },
    { id: "finddiff", name: "Find the Difference", cat: "puzzle", age: 5, icon: "🔎", desc: "Spot what changed between pictures.", playable: false, status: "published", enabled: true, thumbImg: "" },
    { id: "shapes", name: "Shape Matching", cat: "puzzle", age: 3, icon: "🔺", desc: "Find the shape that matches the name.", playable: true, status: "published", enabled: true, thumbImg: "" },
    { id: "picture", name: "Picture Puzzle", cat: "puzzle", age: 5, icon: "🖼️", desc: "Unscramble a hidden picture.", playable: false, status: "published", enabled: true, thumbImg: "" },
    { id: "drawpad", name: "Kids Drawing Pad", cat: "creative", age: 3, icon: "🖍️", desc: "Draw with brushes, colours and an eraser.", playable: true, status: "published", enabled: true, thumbImg: "" },
    { id: "coloring", name: "Coloring Book", cat: "creative", age: 3, icon: "📖", desc: "Tap the picture and fill it with colour.", playable: true, status: "published", enabled: true, thumbImg: "" },
    { id: "paint", name: "Paint and Draw", cat: "creative", age: 4, icon: "🖌️", desc: "Free painting with fun textures.", playable: false, status: "published", enabled: true, thumbImg: "" },
    { id: "character", name: "Create Your Own Character", cat: "creative", age: 5, icon: "🧑‍🎨", desc: "Build a character from parts.", playable: false, status: "published", enabled: true, thumbImg: "" },
    { id: "bubble", name: "Bubble Pop", cat: "fun", age: 3, icon: "🫧", desc: "Pop bubbles before they float away.", playable: true, status: "published", enabled: true, thumbImg: "" },
    { id: "fruit", name: "Fruit Catcher", cat: "fun", age: 4, icon: "🍓", desc: "Catch falling fruit in your basket.", playable: false, status: "published", enabled: true, thumbImg: "" },
    { id: "balloon", name: "Balloon Matching", cat: "fun", age: 3, icon: "🎈", desc: "Match balloons by colour.", playable: false, status: "published", enabled: true, thumbImg: "" },
    { id: "candy", name: "Candy Matching", cat: "fun", age: 4, icon: "🍬", desc: "Swap candies to make matches.", playable: false, status: "published", enabled: true, thumbImg: "" },
    { id: "maze", name: "Maze Adventure", cat: "fun", age: 5, icon: "🌀", desc: "Guide the hero through the maze.", playable: true, status: "published", enabled: true, thumbImg: "" },
    { id: "animal", name: "Animal Matching", cat: "fun", age: 3, icon: "🐼", desc: "Match each animal to its favourite snack.", playable: true, status: "published", enabled: true, thumbImg: "" },
    { id: "memtest", name: "Memory Test", cat: "brain", age: 5, icon: "🧠", desc: "Remember growing sequences.", playable: false, status: "published", enabled: true, thumbImg: "" },
    { id: "pattern", name: "Pattern Recognition", cat: "brain", age: 5, icon: "🔁", desc: "What comes next in the pattern?", playable: false, status: "published", enabled: true, thumbImg: "" },
    { id: "logic", name: "Logic Puzzles", cat: "brain", age: 6, icon: "🧮", desc: "Little brain teasers to solve.", playable: false, status: "published", enabled: true, thumbImg: "" },
    { id: "counting", name: "Counting Challenge", cat: "brain", age: 4, icon: "🔢", desc: "Count fast under the timer.", playable: false, status: "published", enabled: true, thumbImg: "" }
  ];

  // Games that gained a real engine after the first release. Migration flips them to playable
  // in older saved catalogs (an admin can still unpublish or disable them afterwards).
  const NOW_PLAYABLE = ["shapes", "animal", "bubble", "coloring", "maze"];

  // ----- Achievement definitions (seeded starter set; admins can edit them later) -----
  // criteria.kind: plays | score | sessions | coins | stars | drawings | variety
  // criteria.game: optional game id (for plays / score). criteria.value: the target number.
  const ACH_DEFS = [
    { id: "a_first", name: "First Steps", desc: "Play your very first game in the Games Zone.", icon: "🐣", type: "trophy", criteria: { kind: "plays", game: "", value: 1 }, points: 10, active: true },
    { id: "a_curious", name: "Curious Cub", desc: "Finish 5 game sessions. Exploration earns rewards!", icon: "🧭", type: "trophy", criteria: { kind: "sessions", game: "", value: 5 }, points: 20, active: true },
    { id: "a_marathon", name: "Game Marathon", desc: "Finish 20 game sessions. You are on fire!", icon: "🔥", type: "trophy", criteria: { kind: "sessions", game: "", value: 20 }, points: 50, active: true },
    { id: "a_abc", name: "Alphabet Star", desc: "Score 8 or more in the ABC Alphabet Game.", icon: "🔤", type: "badge", criteria: { kind: "score", game: "abc", value: 8 }, points: 25, active: true },
    { id: "a_math", name: "Math Whiz", desc: "Score 12 or more in Math Challenge.", icon: "➕", type: "badge", criteria: { kind: "score", game: "mathc", value: 12 }, points: 30, active: true },
    { id: "a_bubble", name: "Bubble Buster", desc: "Pop 25 bubbles in one round of Bubble Pop.", icon: "🫧", type: "badge", criteria: { kind: "score", game: "bubble", value: 25 }, points: 25, active: true },
    { id: "a_maze", name: "Maze Runner", desc: "Escape the Maze Adventure 3 times.", icon: "🌀", type: "badge", criteria: { kind: "plays", game: "maze", value: 3 }, points: 25, active: true },
    { id: "a_shapes", name: "Shape Master", desc: "Score 7 or more in Shape Matching.", icon: "🔺", type: "badge", criteria: { kind: "score", game: "shapes", value: 7 }, points: 20, active: true },
    { id: "a_animal", name: "Animal Friend", desc: "Score 7 or more in Animal Matching.", icon: "🐼", type: "badge", criteria: { kind: "score", game: "animal", value: 7 }, points: 20, active: true },
    { id: "a_coins", name: "Coin Collector", desc: "Save up 100 coins from games.", icon: "🪙", type: "trophy", criteria: { kind: "coins", game: "", value: 100 }, points: 40, active: true },
    { id: "a_stars", name: "Star Collector", desc: "Collect 10 stars across all games.", icon: "⭐", type: "trophy", criteria: { kind: "stars", game: "", value: 10 }, points: 40, active: true },
    { id: "a_artist", name: "Little Artist", desc: "Save your first drawing in the Drawing Pad gallery.", icon: "🖍️", type: "badge", criteria: { kind: "drawings", game: "", value: 1 }, points: 15, active: true },
    { id: "a_gallery", name: "Gallery Artist", desc: "Save 5 drawings in your gallery.", icon: "🖼️", type: "trophy", criteria: { kind: "drawings", game: "", value: 5 }, points: 35, active: true },
    { id: "a_diploma", name: "Learning Diploma", desc: "Play 5 different games. A true all-rounder!", icon: "🎓", type: "certificate", criteria: { kind: "variety", game: "", value: 5 }, points: 60, active: true },
    { id: "a_superstar", name: "Super Star Certificate", desc: "Collect 15 stars across all games.", icon: "🌟", type: "certificate", criteria: { kind: "stars", game: "", value: 15 }, points: 80, active: true }
  ];

  function freshDb() {
    return {
      users: SAMPLE_USERS.map(u => ({ ...u })),
      children: [
        { id: "c1", parentId: "u_parent", name: "Lily", age: 5, avatar: "🦊", dailyLimit: 60, ageLimit: 6, active: true, coins: 0, gameLimit: 45, eduOnly: false, gameMaxAge: 12 },
        { id: "c2", parentId: "u_parent", name: "Max", age: 3, avatar: "🐻", dailyLimit: 30, ageLimit: 4, active: true, coins: 0, gameLimit: 30, eduOnly: false, gameMaxAge: 12 }
      ],
      videos: SAMPLE_VIDEOS.map(v => ({ ...v })),
      games: GAMES.map(g => ({ ...g })),
      gameCats: GAME_CATS.map(c => ({ ...c })),
      achDefs: ACH_DEFS.map(a => ({ ...a, criteria: { ...a.criteria } })),
      achEarned: [],
      // Daily Learning Path: one record per child per day (steps, stars, completion, time).
      lpDays: [],
      reports: [],
      reviews: [],
      favorites: [],
      favGames: [],
      gameSessions: [],
      gameProgress: [],
      gameGallery: [],
      blockedGames: [],
      history: [],
      notifications: [],
      audit: [],
      activity: [],
      blockedVideos: [],
      approvedVideos: [],
      likes: [],
      comments: [],
      gameScores: [],
      coinLedger: [],
      rolePerms: JSON.parse(JSON.stringify(DEFAULT_ROLE_PERMS)),
      session: null,
      settings: { ...DEFAULT_SETTINGS },
      sessionUser: null,
      seq: 100
    };
  }

  let db = null;

  // Upgrades older saved data in place so existing records and logins keep working.
  // The root owner account is reused (never duplicated), and only the root can keep the root flag.
  function migrate(d) {
    const base = freshDb();
    Object.keys(base).forEach(k => { if (d[k] === undefined) d[k] = base[k]; });
    if (!Array.isArray(d.users)) d.users = [];

    // Games catalog: merge any newly shipped games into an older saved catalog without losing admin edits.
    if (!Array.isArray(d.games)) d.games = [];
    GAMES.forEach(g => { if (!d.games.some(x => x.id === g.id)) d.games.push({ ...g }); });
    // Mark games that now have a real engine as playable (safe to run on every load).
    NOW_PLAYABLE.forEach(id => {
      const g = d.games.find(x => x.id === id);
      if (g) g.playable = true;
    });
    if (!Array.isArray(d.gameCats) || !d.gameCats.length) d.gameCats = GAME_CATS.map(c => ({ ...c }));

    // Achievements: seed the starter set on first run, then only merge in newly shipped
    // definitions. Admin edits and earned records are never overwritten.
    if (!Array.isArray(d.achDefs)) d.achDefs = [];
    ACH_DEFS.forEach(a => { if (!d.achDefs.some(x => x.id === a.id)) d.achDefs.push({ ...a, criteria: { ...a.criteria } }); });
    if (!Array.isArray(d.achEarned)) d.achEarned = [];

    // Daily Learning Path records (older saved data simply gets the new empty collection).
    if (!Array.isArray(d.lpDays)) d.lpDays = [];

    // Fill in thumbnails and playable demo URLs for older saved videos (never overwrites an existing value).
    if (Array.isArray(d.videos)) {
      d.videos.forEach(v => {
        const sample = SAMPLE_VIDEOS.find(s => s.id === v.id);
        if (v.thumbImg === undefined) v.thumbImg = sample ? sample.thumbImg : "";
        if (!v.url && sample && sample.url) v.url = sample.url;
        if (!Array.isArray(v.hashtags)) v.hashtags = sample ? sample.hashtags : ["#kids"];
        if (v.likes === undefined) v.likes = 0;
        if (v.comments === undefined) v.comments = 0;
        if (v.visible === undefined) v.visible = true;
      });
    }
    if (!Array.isArray(d.likes)) d.likes = [];
    if (!Array.isArray(d.comments)) d.comments = [];
    if (!Array.isArray(d.gameScores)) d.gameScores = [];
    if (!Array.isArray(d.coinLedger)) d.coinLedger = [];
    if (!Array.isArray(d.favGames)) d.favGames = [];
    if (!Array.isArray(d.gameSessions)) d.gameSessions = [];
    if (!Array.isArray(d.gameProgress)) d.gameProgress = [];
    if (!Array.isArray(d.gameGallery)) d.gameGallery = [];
    if (!Array.isArray(d.blockedGames)) d.blockedGames = [];

    // Children: give older profiles a coin balance and the new gaming-control defaults.
    if (Array.isArray(d.children)) d.children.forEach(c => {
      if (c.coins === undefined) c.coins = 0;
      if (c.gameLimit === undefined) c.gameLimit = 45;
      if (c.eduOnly === undefined) c.eduOnly = false;
      if (c.gameMaxAge === undefined) c.gameMaxAge = 12;
      // Child login credentials (username + 4-digit PIN) are set by the parent on the
      // Child Profiles page; they stay empty until then, so no fake accounts exist.
      if (c.username === undefined) c.username = "";
      if (c.pin === undefined) c.pin = "";
    });

    // Find the Root Owner: the flagged root, else the known email, else the username "admin", else any super_admin.
    let root = d.users.find(u => u.root === true)
      || d.users.find(u => u.email && u.email.toLowerCase() === ROOT_EMAIL)
      || d.users.find(u => u.username && u.username.toLowerCase() === "admin")
      || d.users.find(u => u.role === "super_admin" || u.role === "root_super_admin");
    if (!root) {
      root = { ...SAMPLE_USERS[0], created: Date.now() };
      d.users.unshift(root);
    }
    root.role = "root_super_admin";
    root.root = true;
    root.username = "admin";
    root.verified = true;
    root.suspended = false;
    root.status = "active";
    root.password = "admin"; // plain value; auth.js hashes it on the first successful login
    delete root.passwordHash;

    // Only one root exists. Any other account trying to use the username "admin" or the root flag loses it.
    d.users.forEach(u => {
      if (u !== root) {
        if (u.username === "admin") delete u.username;
        if (u.root) delete u.root;
        if (u.role === "root_super_admin") u.role = "admin";
      }
      if (u.suspended === undefined) u.suspended = false;
      // New unified status model, derived from the old suspended flag for existing accounts.
      if (!u.status) u.status = u.suspended ? "suspended" : "active";
      if (u.lastLogin === undefined) u.lastLogin = null;
      if (u.lastActivity === undefined) u.lastActivity = null;
      u.suspended = u.status !== "active"; // keep the legacy flag in sync for older checks
    });

    // Keep Super Admin permissions complete even if older data was saved without them.
    d.rolePerms = d.rolePerms || {};
    Object.keys(DEFAULT_ROLE_PERMS).forEach(r => {
      if (!Array.isArray(d.rolePerms[r])) d.rolePerms[r] = DEFAULT_ROLE_PERMS[r].slice();
    });
    d.rolePerms.root_super_admin = DEFAULT_ROLE_PERMS.root_super_admin.slice(); // fixed in code

    // Platform settings: fill in any new keys without losing values the owner already set.
    d.settings = Object.assign({}, DEFAULT_SETTINGS, d.settings || {});
    return d;
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      db = raw ? migrate(JSON.parse(raw)) : migrate(freshDb());
    } catch (e) {
      db = migrate(freshDb());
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
    db = migrate(freshDb());
    save();
  }

  load();
  save();

  window.MiniDB = {
    get: () => db,
    save,
    uid,
    audit,
    notify,
    reset,
    CATEGORIES,
    DEFAULT_ROLE_PERMS,
    DEFAULT_SETTINGS,
    ROOT_EMAIL,
    GAMES,
    GAME_CATS,
    ACH_DEFS,
    STATUSES: ["active", "inactive", "suspended", "pending", "banned"],
    catName: id => (CATEGORIES.find(c => c.id === id) || { name: id }).name,
    catIcon: id => (CATEGORIES.find(c => c.id === id) || { icon: "🎈" }).icon,
    gameCat: id => ((db.gameCats || GAME_CATS).find(c => c.id === id) || { name: id, icon: "🎮" })
  };
})();