const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const statsEl = document.getElementById("stats");
const messageEl = document.getElementById("message");
const goalsEl = document.getElementById("goals");
const notesEl = document.getElementById("notes");
const currentObjectiveEl = document.getElementById("current-objective");
const hintButton = document.getElementById("hint-button");
const hintEl = document.getElementById("hint");

const TILE = 48;
const ROOM_W = 20;
const ROOM_H = 11;
const WORLD_W = ROOM_W * TILE;
const WORLD_H = ROOM_H * TILE;
const CAMERA_ZOOM = 2;
const VISION_RADIUS = 360;
const ATTACK_ANIMATION_DURATION = 0.42;
const DIFFICULTIES = {
  normal: {
    id: "normal",
    label: "Normal",
    damageMultiplier: 1,
    shrineMode: "full",
    description: "The current balance of the game.",
  },
  hard: {
    id: "hard",
    label: "Hard",
    damageMultiplier: 1.5,
    shrineMode: "reduced",
    description: "Monsters hit harder and only half the shrines remain active.",
  },
};
const START_MENU_OPTIONS = [DIFFICULTIES.normal, DIFFICULTIES.hard];
const keys = new Set();

const rain = Array.from({ length: 120 }, () => ({
  x: Math.random() * canvas.width,
  y: Math.random() * canvas.height,
  speed: 160 + Math.random() * 180,
  len: 8 + Math.random() * 12,
}));

const rooms = {
  courtyard: {
    id: "courtyard",
    name: "Rain Courtyard",
    outdoors: true,
    map: [
      "####################",
      "#....tt.....tt.....#",
      "#..###........###..#",
      "#..................#",
      "#....tt......tt....#",
      "#..................#",
      "#..###........###..#",
      "#......tt..tt......#",
      "#..................#",
      "#.........g........#",
      "####################",
    ],
  },
  dorm: {
    id: "dorm",
    name: "Dormitory Hall",
    outdoors: false,
    map: [
      "####################",
      "#......#....#......#",
      "#......#....#......#",
      "#..................#",
      "#.####......####...#",
      "#..................#",
      "#....###....###....#",
      "#..................#",
      "#......#....#......#",
      "#......#....#......#",
      "####################",
    ],
  },
  shrine: {
    id: "shrine",
    name: "Spirit Shrine Room",
    outdoors: false,
    map: [
      "####################",
      "#..................#",
      "#..####......####..#",
      "#..................#",
      "#......######......#",
      "#..................#",
      "#..####......####..#",
      "#..................#",
      "#......######......#",
      "#..................#",
      "####################",
    ],
  },
  canteen: {
    id: "canteen",
    name: "Old Canteen",
    outdoors: false,
    map: [
      "####################",
      "#..................#",
      "#..####......####..#",
      "#..................#",
      "#....##......##....#",
      "#..................#",
      "#..######..######..#",
      "#..................#",
      "#....##......##....#",
      "#..................#",
      "####################",
    ],
  },
  classroom: {
    id: "classroom",
    name: "Abandoned Classroom",
    outdoors: false,
    map: [
      "####################",
      "#..................#",
      "#..###..####..###..#",
      "#..................#",
      "#..###..####..###..#",
      "#..................#",
      "#..###..####..###..#",
      "#..................#",
      "#......######......#",
      "#..................#",
      "####################",
    ],
  },
  science: {
    id: "science",
    name: "Science Building",
    outdoors: false,
    map: [
      "####################",
      "#..................#",
      "#..#####....#####..#",
      "#..................#",
      "#......##..##......#",
      "#..................#",
      "#..#####....#####..#",
      "#..................#",
      "#......##..##......#",
      "#..................#",
      "####################",
    ],
  },
  infirmary: {
    id: "infirmary",
    name: "School Infirmary",
    outdoors: false,
    map: [
      "####################",
      "#..................#",
      "#..#####....#####..#",
      "#..................#",
      "#....##......##....#",
      "#..................#",
      "#..#####....#####..#",
      "#..................#",
      "#....##......##....#",
      "#..................#",
      "####################",
    ],
  },
  archive: {
    id: "archive",
    name: "Flooded Archive",
    outdoors: false,
    map: [
      "####################",
      "#..................#",
      "#..######..######..#",
      "#..................#",
      "#....##......##....#",
      "#..................#",
      "#..######..######..#",
      "#..................#",
      "#....##......##....#",
      "#..................#",
      "####################",
    ],
  },
  assembly: {
    id: "assembly",
    name: "Assembly Hall",
    outdoors: false,
    map: [
      "####################",
      "#..................#",
      "#..................#",
      "#....##########....#",
      "#..................#",
      "#..................#",
      "#..................#",
      "#....##########....#",
      "#..................#",
      "#..................#",
      "####################",
    ],
  },
};

const world = {
  interactables: [],
  entities: [],
  shrines: [],
  doors: [],
  exits: [],
  nextExitId: 0,
  roomCache: {},
};

const state = {
  started: false,
  elapsed: 0,
  ending: null,
  endingTimer: 0,
  death: null,
  difficulty: null,
  selectedDifficultyIndex: 0,
  currentRoomId: "courtyard",
  transitionCooldown: 0,
  blockedExitId: null,
  player: {
    x: 84,
    y: 120,
    size: 15,
    speed: 120,
    runSpeed: 190,
    hp: 10,
    maxHp: 10,
    noise: 0,
    ritualPaper: 2,
    charms: 0,
    gender: "female",
    safeTimer: 0,
    facingX: 0,
    facingY: 1,
  },
  flags: {
    introSeen: false,
    dormKey: false,
    chapelSealOpen: false,
    labSealOpen: false,
    archiveSealOpen: false,
    bossStarted: false,
    bossWeakened: false,
    vowTaken: false,
    truthLearned: false,
  },
  save: {
    roomId: "courtyard",
    x: 84,
    y: 120,
    hp: 10,
    ritualPaper: 2,
    charms: 0,
    flags: {},
    notes: [],
  },
  notes: [],
  messageTimer: 0,
  effects: [],
  screenEffect: null,
  uiCache: {
    statsHtml: "",
    objectivesKey: "",
    objectiveGuideKey: "",
  },
  objectives: [
    { text: "Begin your escape by searching the school grounds", done: false },
    { text: "Find the dormitory key in the courtyard", done: false },
    { text: "Break the three major seals around the campus", done: false },
    { text: "Collect all 3 sacred jasmine charms", done: false },
    { text: "Confront the senior spirit in the assembly hall", done: false },
  ],
};

function currentRoom() {
  return rooms[state.currentRoomId];
}

function currentRoomMap() {
  return currentRoom().map;
}

function tileAt(tx, ty) {
  const map = currentRoomMap();
  if (tx < 0 || ty < 0 || tx >= ROOM_W || ty >= ROOM_H) {
    return "#";
  }
  return map[ty][tx];
}

function isWall(tx, ty) {
  return tileAt(tx, ty) === "#";
}

function rectsOverlap(a, b) {
  return (
    Math.abs(a.x - b.x) * 2 < a.w + b.w &&
    Math.abs(a.y - b.y) * 2 < a.h + b.h
  );
}

function collidesWall(x, y, size) {
  return collidesRoomWall(state.currentRoomId, x, y, size);
}

function collidesRoomWall(roomId, x, y, size) {
  const map = rooms[roomId].map;
  const left = Math.floor((x - size) / TILE);
  const right = Math.floor((x + size) / TILE);
  const top = Math.floor((y - size) / TILE);
  const bottom = Math.floor((y + size) / TILE);

  for (let ty = top; ty <= bottom; ty += 1) {
    for (let tx = left; tx <= right; tx += 1) {
      if (tx < 0 || ty < 0 || tx >= ROOM_W || ty >= ROOM_H || map[ty][tx] === "#") {
        return true;
      }
    }
  }

  const box = { x, y, w: size * 2, h: size * 2 };
  for (const door of world.doors) {
    if (door.roomId === roomId && door.locked) {
      if (rectsOverlap(box, { x: door.x, y: door.y, w: TILE, h: TILE })) {
        return true;
      }
    }
  }
  return false;
}

function findSafeArrival(roomId, x, y, size = state.player.size) {
  if (!collidesRoomWall(roomId, x, y, size)) {
    return { x, y };
  }

  const startTileX = Math.floor(x / TILE);
  const startTileY = Math.floor(y / TILE);
  const maxRadius = Math.max(ROOM_W, ROOM_H);

  for (let radius = 1; radius <= maxRadius; radius += 1) {
    for (let offsetY = -radius; offsetY <= radius; offsetY += 1) {
      for (let offsetX = -radius; offsetX <= radius; offsetX += 1) {
        if (Math.max(Math.abs(offsetX), Math.abs(offsetY)) !== radius) {
          continue;
        }
        const candidateX = (startTileX + offsetX + 0.5) * TILE;
        const candidateY = (startTileY + offsetY + 0.5) * TILE;
        if (!collidesRoomWall(roomId, candidateX, candidateY, size)) {
          return { x: candidateX, y: candidateY };
        }
      }
    }
  }

  return { x, y };
}

function placePlayerInRoom(roomId, x, y) {
  const arrival = findSafeArrival(roomId, x, y);
  state.currentRoomId = roomId;
  state.player.x = arrival.x;
  state.player.y = arrival.y;
  return arrival;
}

function ensurePlayerOnWalkableGround() {
  if (!collidesWall(state.player.x, state.player.y, state.player.size)) {
    return false;
  }

  const arrival = findSafeArrival(state.currentRoomId, state.player.x, state.player.y);
  state.player.x = arrival.x;
  state.player.y = arrival.y;
  state.blockedExitId = null;
  return true;
}

function setMessage(text, duration = 2.2) {
  messageEl.textContent = text;
  state.messageTimer = duration;
}

function spawnBurstEffect(x, y, config = {}) {
  const {
    color = "#f0dfbd",
    ringColor = color,
    count = 10,
    speedMin = 28,
    speedMax = 88,
    life = 0.55,
    sizeMin = 2,
    sizeMax = 5,
    ringStart = 10,
    ringEnd = 42,
  } = config;

  const particles = [];
  for (let index = 0; index < count; index += 1) {
    const angle = (Math.PI * 2 * index) / count + Math.random() * 0.28;
    const speed = speedMin + Math.random() * (speedMax - speedMin);
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life,
      maxLife: life,
      size: sizeMin + Math.random() * (sizeMax - sizeMin),
      color,
    });
  }

  state.effects.push({
    type: "burst",
    x,
    y,
    life,
    maxLife: life,
    ringColor,
    ringStart,
    ringEnd,
    particles,
  });
}

function triggerScreenEffect(color, duration, strength = 1) {
  state.screenEffect = {
    color,
    duration,
    timer: duration,
    strength,
  };
}

function updateEffects(dt) {
  state.effects = state.effects.filter((effect) => {
    effect.life -= dt;

    if (effect.type === "burst") {
      for (const particle of effect.particles) {
        particle.x += particle.vx * dt;
        particle.y += particle.vy * dt;
        particle.vx *= 0.92;
        particle.vy *= 0.92;
      }
    }

    return effect.life > 0;
  });

  if (state.screenEffect) {
    state.screenEffect.timer -= dt;
    if (state.screenEffect.timer <= 0) {
      state.screenEffect = null;
    }
  }
}

function addNote(text) {
  if (!state.notes.includes(text)) {
    state.notes.push(text);
    notesEl.textContent = state.notes.join("\n\n");
  }
}

function getObjectiveGuide() {
  if (!state.started) {
    return {
      text: "Choose a difficulty, then start by searching the courtyard.",
      hint: "Normal is the easier first run. After the game starts, use WASD to move and press E on doors, shrines, and important objects.",
    };
  }

  if (state.ending) {
    return {
      text: "Your story has ended.",
      hint: "Press R to begin a new night at the school.",
    };
  }

  if (!state.flags.dormKey) {
    return {
      text: "Find the dormitory key in the Rain Courtyard.",
      hint: "Search the south-east side of the courtyard. Move close to the small green object and press E to pick it up.",
    };
  }

  if (!state.flags.chapelSealOpen) {
    return {
      text: "Break the seal in the Spirit Shrine Room.",
      hint: "Use the north-central courtyard door, then press E at the red seal in the north of the room. You need ritual paper first.",
    };
  }

  if (!state.flags.labSealOpen) {
    return {
      text: "Break the seal in the Science Building.",
      hint: "Enter from the north-east side of the courtyard. The red seal is in the far north-east corner of the room.",
    };
  }

  if (!state.flags.archiveSealOpen) {
    return {
      text: "Break the seal in the Flooded Archive.",
      hint: "From the Science Building, go through the north-east door. The final red seal is waiting in the archive's north-east corner.",
    };
  }

  if (!state.flags.vowTaken) {
    return {
      text: "Make a vow at the memorial stone.",
      hint: "Stay in the Flooded Archive, go to the lower middle of the room, and press E at the memorial stone.",
    };
  }

  if (!state.flags.bossStarted) {
    return {
      text: "Start the final confrontation in the Assembly Hall.",
      hint: "Return to the courtyard, enter the Assembly Hall from the south-east door, then press E at the stage on the right side.",
    };
  }

  if (!state.flags.bossWeakened) {
    return {
      text: "Weaken the senior spirit at the stage.",
      hint: "With all 3 jasmine charms collected, stay close to the stage while the spirit is active.",
    };
  }

  if (state.player.ritualPaper > 0) {
    return {
      text: "Use ritual paper beside the weakened spirit.",
      hint: "Lure the spirit close to you near the stage, then press Q. Ritual paper briefly protects you and finishes the rite.",
    };
  }

  return {
    text: "Find ritual paper before finishing the fight.",
    hint: "Check the Old Canteen. A spare bundle is hidden under a rusted lunch tray there.",
  };
}

function updateObjectiveGuide() {
  const guide = getObjectiveGuide();
  const objectiveGuideKey = `${guide.text}|${guide.hint}`;
  if (objectiveGuideKey !== state.uiCache.objectiveGuideKey) {
    currentObjectiveEl.textContent = guide.text;
    hintEl.textContent = "Need a nudge? You can use this as often as you like.";
    state.uiCache.objectiveGuideKey = objectiveGuideKey;
  }
}

function showHint() {
  const guide = getObjectiveGuide();
  hintEl.textContent = guide.hint;
  setMessage(`Hint: ${guide.hint}`, 6);
}

function updateObjectives() {
  state.objectives[0].done = state.flags.dormKey || state.flags.chapelSealOpen || state.flags.labSealOpen || state.flags.archiveSealOpen;
  state.objectives[1].done = state.flags.dormKey;
  state.objectives[2].done =
    state.flags.chapelSealOpen &&
    state.flags.labSealOpen &&
    state.flags.archiveSealOpen;
  state.objectives[3].done = state.player.charms >= 3;
  state.objectives[4].done = Boolean(state.ending);

  const objectiveKey = state.objectives.map((objective) => `${objective.done ? 1 : 0}:${objective.text}`).join("|");
  if (objectiveKey !== state.uiCache.objectivesKey) {
    goalsEl.innerHTML = "";
    for (const objective of state.objectives) {
      const li = document.createElement("li");
      li.textContent = `${objective.done ? "[Done]" : "[ ]"} ${objective.text}`;
      goalsEl.appendChild(li);
    }
    state.uiCache.objectivesKey = objectiveKey;
  }
}

function activeInteractables() {
  return world.roomCache[state.currentRoomId].interactables.filter((item) => item.active !== false);
}

function activeEntities() {
  return world.roomCache[state.currentRoomId].entities;
}

function activeShrines() {
  return world.roomCache[state.currentRoomId].shrines.filter(isShrineActiveForDifficulty);
}

function activeExits() {
  return world.roomCache[state.currentRoomId].exits;
}

function activeDoors() {
  return world.roomCache[state.currentRoomId].doors;
}

function saveGame(shrine) {
  const savePosition = findSafeArrival(shrine.roomId, shrine.x, shrine.y + 34);
  state.save = {
    roomId: shrine.roomId,
    x: savePosition.x,
    y: savePosition.y,
    hp: state.player.hp,
    ritualPaper: state.player.ritualPaper,
    charms: state.player.charms,
    flags: { ...state.flags },
    notes: [...state.notes],
  };
  spawnBurstEffect(shrine.x, shrine.y, {
    color: "#f6d58e",
    ringColor: "rgba(246, 213, 142, 0.9)",
    count: 12,
    speedMin: 22,
    speedMax: 76,
    life: 0.8,
    ringStart: 14,
    ringEnd: 58,
  });
  triggerScreenEffect("246, 213, 142", 0.28, 0.22);
  addNote("A small Buddhist shrine steadies your breathing. You can continue from here.");
  setMessage("The shrine accepts your prayer. Progress saved.");
}

function syncWorldFlags() {
  const dormDoor = world.doors.find((door) => door.id === "dorm");
  if (dormDoor) {
    dormDoor.locked = !state.flags.dormKey;
  }

  const byId = (id) => world.interactables.find((item) => item.id === id);
  const chapelSeal = byId("chapelSeal");
  const labSeal = byId("labSeal");
  const archiveSeal = byId("archiveSeal");
  if (chapelSeal) chapelSeal.active = !state.flags.chapelSealOpen;
  if (labSeal) labSeal.active = !state.flags.labSealOpen;
  if (archiveSeal) archiveSeal.active = !state.flags.archiveSealOpen;
}

function rebuildRoomCache() {
  const cache = {};
  for (const roomId of Object.keys(rooms)) {
    cache[roomId] = {
      interactables: [],
      entities: [],
      shrines: [],
      doors: [],
      exits: [],
    };
  }

  for (const item of world.interactables) {
    cache[item.roomId].interactables.push(item);
  }
  for (const entity of world.entities) {
    cache[entity.roomId].entities.push(entity);
  }
  for (const shrine of world.shrines) {
    cache[shrine.roomId].shrines.push(shrine);
  }
  for (const door of world.doors) {
    cache[door.roomId].doors.push(door);
  }
  for (const exit of world.exits) {
    cache[exit.roomId].exits.push(exit);
  }

  world.roomCache = cache;
}

function buildRoomBackground(room) {
  const bgCanvas = document.createElement("canvas");
  bgCanvas.width = canvas.width;
  bgCanvas.height = canvas.height;
  const bgCtx = bgCanvas.getContext("2d");

  const colors = room.outdoors
    ? {
        "#": "#142129",
        ".": "#24333b",
        t: "#31453b",
        g: "#42533a",
      }
    : {
        "#": "#1a1f27",
        ".": "#2b3138",
      };

  for (let ty = 0; ty < ROOM_H; ty += 1) {
    for (let tx = 0; tx < ROOM_W; tx += 1) {
      const ch = room.map[ty][tx];
      const x = tx * TILE;
      const y = ty * TILE;
      bgCtx.fillStyle = colors[ch] || colors["."];
      bgCtx.fillRect(x, y, TILE, TILE);

      if (ch === "g") {
        bgCtx.fillStyle = "rgba(171, 129, 56, 0.55)";
        bgCtx.fillRect(x + 10, y + 10, TILE - 20, TILE - 20);
      }

      bgCtx.strokeStyle = "rgba(255,255,255,0.03)";
      bgCtx.strokeRect(x, y, TILE, TILE);
    }
  }

  room.backgroundCanvas = bgCanvas;
}

function loadSave() {
  state.player.hp = state.save.hp;
  state.player.ritualPaper = state.save.ritualPaper;
  state.player.charms = state.save.charms;
  state.player.safeTimer = 2;
  state.flags = { ...state.flags, ...state.save.flags };
  state.notes = [...state.save.notes];
  notesEl.textContent = state.notes.join("\n\n");
  syncWorldFlags();
  placePlayerInRoom(state.save.roomId, state.save.x, state.save.y);
}

function getEntityName(entity) {
  return entity.type === "monster" ? "The senior spirit" : "A ghostly student";
}

function getDeathDetails(death) {
  if (death.type === "monster") {
    return {
      title: "THE PREFECT REMEMBERS",
      description: "The senior spirit drags you beneath the flooded stage.",
    };
  }

  const ghostDeaths = [
    {
      title: "THE DROWNED CLASSMATE",
      description: "Cold hands pull you under the rainwater.",
    },
    {
      title: "THE HALLWAY PREFECT",
      description: "A cracked whistle sounds once, then the hallway goes black.",
    },
    {
      title: "THE ABSENT STUDENT",
      description: "An empty desk waits for you among the missing.",
    },
  ];
  return ghostDeaths[death.appearance % ghostDeaths.length];
}

function startDeathSequence(entity) {
  state.death = {
    type: entity.type,
    appearance: entity.appearance || 0,
    timer: 0,
  };
  state.player.hp = 0;
  state.player.noise = 0;
  keys.clear();
}

function finishDeathSequence() {
  loadSave();
  state.player.hp = Math.max(2, state.player.hp);
  state.player.safeTimer = 2.2;
  state.death = null;
  setMessage("You awaken at the last shrine, shaken but alive.");
}

function takeDamage(amount, entity) {
  if (state.player.safeTimer > 0 || state.ending || state.death) {
    return;
  }
  state.player.hp -= amount;
  state.player.safeTimer = 1.4;
  spawnBurstEffect(state.player.x, state.player.y, {
    color: "#d85b5b",
    ringColor: "rgba(216, 91, 91, 0.88)",
    count: 11,
    speedMin: 45,
    speedMax: 120,
    life: 0.42,
    sizeMin: 2,
    sizeMax: 4,
    ringStart: 8,
    ringEnd: 34,
  });
  triggerScreenEffect("170, 32, 32", 0.22, 0.45);
  setMessage(`${getEntityName(entity)} strikes you. -${amount} HP.`);
  if (state.player.hp <= 0) {
    startDeathSequence(entity);
  }
}

function useRitualPaper() {
  if (state.player.ritualPaper <= 0) {
    setMessage("No ritual paper left.");
    return;
  }
  state.player.ritualPaper -= 1;
  state.player.safeTimer = 2.5;
  spawnBurstEffect(state.player.x, state.player.y, {
    color: "#f5efe2",
    ringColor: "rgba(245, 239, 226, 0.96)",
    count: 16,
    speedMin: 40,
    speedMax: 110,
    life: 0.7,
    sizeMin: 2,
    sizeMax: 5,
    ringStart: 12,
    ringEnd: 76,
  });
  triggerScreenEffect("245, 239, 226", 0.2, 0.3);
  setMessage("Ritual paper burns bright. Nearby spirits recoil.");
  for (const entity of activeEntities()) {
    const dist = Math.hypot(entity.x - state.player.x, entity.y - state.player.y);
    if (dist < 150) {
      entity.stun = 2;
      entity.alert = 0;
    }
  }
}

function interact() {
  let chosen = null;
  let bestDist = Infinity;
  for (const item of activeInteractables()) {
    const dist = Math.hypot(item.x - state.player.x, item.y - state.player.y);
    if (dist < 52 && dist < bestDist) {
      chosen = item;
      bestDist = dist;
    }
  }
  if (chosen && typeof chosen.onInteract === "function") {
    chosen.onInteract();
    updateObjectives();
    syncWorldFlags();
    return true;
  }

  for (const exit of activeExits()) {
    if (exit.id === state.blockedExitId) {
      continue;
    }
    const dist = Math.hypot(exit.x - state.player.x, exit.y - state.player.y);
    if (dist < 48) {
      moveToRoom(exit.targetRoomId, exit.targetX, exit.targetY, exit.message);
      return true;
    }
  }

  return false;
}

function moveToRoom(roomId, x, y, message) {
  const previousRoomId = state.currentRoomId;
  const arrival = placePlayerInRoom(roomId, x, y);
  state.transitionCooldown = 0.45;
  state.blockedExitId = null;

  let nearestReturnExit = null;
  let nearestDistance = Infinity;
  for (const exit of activeExits()) {
    if (exit.targetRoomId !== previousRoomId) {
      continue;
    }
    const dist = Math.hypot(exit.x - arrival.x, exit.y - arrival.y);
    if (dist < nearestDistance) {
      nearestDistance = dist;
      nearestReturnExit = exit;
    }
  }
  if (nearestReturnExit && nearestDistance < 96) {
    state.blockedExitId = nearestReturnExit.id;
  }

  setMessage(message || `You enter ${rooms[roomId].name}.`);
}

function createInteractable(roomId, id, x, y, label, onInteract) {
  world.interactables.push({ roomId, id, x, y, label, onInteract, active: true });
}

function createShrine(roomId, x, y) {
  const shrineMode = world.shrines.length >= 2 ? "full" : "all";
  world.shrines.push({ roomId, x, y, lit: false, shrineMode });
}

function createDoor(id, roomId, x, y, locked) {
  world.doors.push({ id, roomId, x, y, locked });
}

function createExit(roomId, x, y, targetRoomId, targetX, targetY, message) {
  world.exits.push({
    id: `exit-${world.nextExitId}`,
    roomId,
    x,
    y,
    targetRoomId,
    targetX,
    targetY,
    message,
  });
  world.nextExitId += 1;
}

function createEntity(type, roomId, x, y, hearing, damage, speed) {
  const dir = Math.random() * Math.PI * 2;
  return {
    type,
    roomId,
    x,
    y,
    hearing,
    baseDamage: damage,
    damage,
    speed,
    alert: 0,
    stun: 0,
    attackTimer: 0,
    attackCooldown: 0,
    dir,
    facingX: Math.cos(dir),
    facingY: Math.sin(dir),
    appearance: world.entities.length % 3,
    patrolTimer: 0,
  };
}

function initWorld() {
  createDoor("dorm", "courtyard", 120, 216, true);

  createShrine("courtyard", 120, 120);
  // Keep the shrine and its save spawn point (34px below it) on walkable tiles.
  createShrine("shrine", 456, 264);
  createShrine("canteen", 456, 312);
  createShrine("assembly", 840, 408);

  createExit("courtyard", 120, 216, "dorm", 144, 264, "You slip into the dark dormitory.");
  createExit("dorm", 144, 408, "courtyard", 168, 264, "Rain hits your face as you step back outside.");
  createExit("courtyard", 456, 120, "shrine", 456, 360, "The shrine room smells of wet incense.");
  createExit("shrine", 456, 408, "courtyard", 456, 168, "You leave the shrine room for the courtyard.");
  createExit("courtyard", 264, 456, "canteen", 168, 408, "You shoulder open the old canteen doors.");
  createExit("canteen", 168, 408, "courtyard", 264, 408, "You step back into the wet courtyard.");
  createExit("courtyard", 744, 120, "science", 168, 408, "You enter the science building.");
  createExit("science", 168, 408, "courtyard", 744, 168, "You return to the courtyard.");
  createExit("dorm", 840, 120, "classroom", 168, 408, "You cross into an abandoned classroom block.");
  createExit("classroom", 168, 408, "dorm", 792, 168, "You slip back into the dorm corridor.");
  createExit("science", 456, 456, "infirmary", 168, 408, "You enter the school infirmary.");
  createExit("infirmary", 168, 408, "science", 456, 408, "You leave the infirmary for the science hall.");
  createExit("science", 840, 120, "archive", 168, 408, "The archive wing is flooded and cold.");
  createExit("archive", 168, 408, "science", 792, 168, "You back away from the archive into the science wing.");
  createExit("courtyard", 840, 456, "assembly", 120, 456, "You enter the assembly hall.");
  createExit("assembly", 120, 456, "courtyard", 792, 456, "You slip back into the courtyard rain.");

  createInteractable("courtyard", "dormKey", 600, 456, "Dormitory key", function onInteract() {
    state.flags.dormKey = true;
    this.active = false;
    addNote("A brass dormitory key hangs from a soaked jasmine ribbon.");
    setMessage("Dormitory key found. The dorm passage is open.");
  });

  createInteractable("canteen", "canteenPaper", 696, 120, "Ritual paper bundle", function onInteract() {
    state.player.ritualPaper += 1;
    this.active = false;
    addNote("Under a rusted lunch tray, you find ritual paper wrapped around old lunch debt lists.");
    setMessage("You found ritual paper in the canteen.");
  });

  createInteractable("classroom", "classroomNote", 696, 360, "Pinned class register", function onInteract() {
    this.active = false;
    addNote("A mould-stained class register marks absent students with red ink. Several names match the faces stalking the halls.");
    setMessage("You read the ruined class register.");
  });

  createInteractable("shrine", "chapelSeal", 456, 120, "Chapel seal", function onInteract() {
    if (state.player.ritualPaper <= 0) {
      setMessage("The seal rejects your empty hands. You need ritual paper.");
      return;
    }
    state.flags.chapelSealOpen = true;
    state.player.ritualPaper -= 1;
    this.active = false;
    state.player.charms += 1;
    addNote("Behind the altar, you find a jasmine charm and a record of a punished senior student.");
    setMessage("The chapel seal breaks. A jasmine charm is recovered.");
  });

  createInteractable("science", "labSeal", 792, 120, "Science seal", function onInteract() {
    if (!state.flags.dormKey) {
      setMessage("The chemical cabinet is chained from the dorm side. Find the key first.");
      return;
    }
    state.flags.labSealOpen = true;
    this.active = false;
    state.player.ritualPaper += 1;
    state.player.charms += 1;
    addNote("A dissected frog tray hides a second charm and a note about students used in occult experiments.");
    setMessage("The science seal is undone. You recover a charm and spare ritual paper.");
  });

  createInteractable("infirmary", "infirmaryKit", 744, 216, "Emergency medicine kit", function onInteract() {
    if (state.player.hp >= state.player.maxHp) {
      setMessage("You are steady enough. Save the medicine for later.");
      return;
    }
    state.player.hp = Math.min(state.player.maxHp, state.player.hp + 4);
    this.active = false;
    addNote("A forgotten medicine kit still smells of camphor and iodine. Someone hid beneath the infirmary beds for a long time.");
    setMessage("You patch yourself up in the infirmary.");
  });

  createInteractable("archive", "archiveSeal", 840, 120, "Archive seal", function onInteract() {
    if (!(state.flags.chapelSealOpen && state.flags.labSealOpen)) {
      setMessage("The archive seal reacts to unfinished rites elsewhere on campus.");
      return;
    }
    state.flags.archiveSealOpen = true;
    state.flags.truthLearned = true;
    this.active = false;
    state.player.charms += 1;
    addNote("The archive reveals the truth: a senior prefect died after exposing abuse, then was bound to patrol forever.");
    setMessage("The archive opens. You learn the truth behind the curse.");
  });

  createInteractable("archive", "vowStone", 600, 360, "Memorial vow stone", function onInteract() {
    if (!state.flags.truthLearned) {
      setMessage("The inscription is blurred by rain. You cannot understand it yet.");
      return;
    }
    state.flags.vowTaken = true;
    addNote("You promise to expose the school and carry the senior's name outside the grounds.");
    setMessage("You make a vow at the memorial stone.");
  });

  createInteractable("assembly", "bossTrigger", 744, 264, "Assembly hall stage", function onInteract() {
    if (!(state.flags.chapelSealOpen && state.flags.labSealOpen && state.flags.archiveSealOpen)) {
      setMessage("The stage is cold. The curse is still anchored elsewhere.");
      return;
    }
    state.flags.bossStarted = true;
    setMessage("The senior spirit steps onto the flooded stage.");
  });

  world.entities.push(
    createEntity("ghost", "courtyard", 600, 312, 72, 2, 90),
    createEntity("ghost", "dorm", 456, 168, 74, 2, 96),
    createEntity("ghost", "dorm", 264, 120, 70, 2, 92),
    createEntity("ghost", "canteen", 552, 216, 78, 2, 98),
    createEntity("ghost", "canteen", 408, 360, 74, 2, 94),
    createEntity("ghost", "classroom", 456, 168, 88, 2, 108),
    createEntity("ghost", "classroom", 696, 408, 82, 2, 102),
    createEntity("ghost", "shrine", 696, 312, 82, 2, 102),
    createEntity("ghost", "science", 456, 264, 90, 2, 114),
    createEntity("ghost", "science", 504, 360, 84, 2, 106),
    createEntity("ghost", "infirmary", 600, 264, 94, 2, 112),
    createEntity("ghost", "infirmary", 312, 360, 88, 2, 104),
    createEntity("ghost", "archive", 744, 216, 100, 2, 118),
    createEntity("ghost", "archive", 456, 360, 96, 2, 110),
    createEntity("monster", "assembly", 792, 456, 120, 10, 124)
  );

  rebuildRoomCache();
  for (const entity of world.entities) {
    ensureEntityOnWalkableGround(entity);
  }
  for (const room of Object.values(rooms)) {
    buildRoomBackground(room);
  }
  syncWorldFlags();
  applyDifficultySettings();
}

function isShrineActiveForDifficulty(shrine) {
  const shrineMode = state.difficulty ? state.difficulty.shrineMode : "full";
  if (shrineMode !== "reduced") {
    return true;
  }
  return shrine.shrineMode === "all";
}

function applyDifficultySettings() {
  const damageMultiplier = state.difficulty ? state.difficulty.damageMultiplier : 1;
  for (const entity of world.entities) {
    entity.damage = Math.max(1, Math.round(entity.baseDamage * damageMultiplier));
  }
}

function startGameWithDifficulty(difficultyId) {
  state.difficulty = DIFFICULTIES[difficultyId];
  state.selectedDifficultyIndex = START_MENU_OPTIONS.findIndex((option) => option.id === difficultyId);
  state.started = true;
  applyDifficultySettings();
  updateObjectives();
  updateObjectiveGuide();
  notesEl.textContent = "You are trapped inside the school. Search the courtyard first, use E to interact, and save at shrines whenever you can.";
  addNote("Your soaked school uniform clings to your skin as you wake inside the locked campus. Familiar faces move in the rain, but none of them breathe.");
  setMessage(
    difficultyId === "hard"
      ? "Hard mode: search the courtyard, use E on doors and objects, and save often at shrines."
      : "Search the courtyard first. Use E on doors and objects, and save at shrines."
  );
}

function updatePlayer(dt) {
  const player = state.player;
  ensurePlayerOnWalkableGround();
  let dx = 0;
  let dy = 0;

  if (keys.has("w")) dy -= 1;
  if (keys.has("s")) dy += 1;
  if (keys.has("a")) dx -= 1;
  if (keys.has("d")) dx += 1;

  const running = keys.has("shift");
  const moving = dx !== 0 || dy !== 0;
  const len = Math.hypot(dx, dy) || 1;
  const speed = running ? player.runSpeed : player.speed;
  const nx = dx / len;
  const ny = dy / len;

  if (moving && state.started && !state.ending) {
    player.facingX = nx;
    player.facingY = ny;
    const nextX = player.x + nx * speed * dt;
    const nextY = player.y + ny * speed * dt;
    if (!collidesWall(nextX, player.y, player.size)) {
      player.x = nextX;
    }
    if (!collidesWall(player.x, nextY, player.size)) {
      player.y = nextY;
    }
  }

  const targetNoise = !moving ? 0 : running ? 1 : 0.35;
  player.noise += (targetNoise - player.noise) * Math.min(1, dt * 6);
  player.safeTimer = Math.max(0, player.safeTimer - dt);
  state.transitionCooldown = Math.max(0, state.transitionCooldown - dt);
  updateBlockedExit();
}

function updateBlockedExit() {
  if (!state.blockedExitId) {
    return;
  }

  const blockedExit = activeExits().find((exit) => exit.id === state.blockedExitId);
  if (!blockedExit) {
    state.blockedExitId = null;
    return;
  }

  const dist = Math.hypot(blockedExit.x - state.player.x, blockedExit.y - state.player.y);
  if (dist > 78) {
    state.blockedExitId = null;
  }
}

function ensureEntityOnWalkableGround(entity) {
  if (!collidesRoomWall(entity.roomId, entity.x, entity.y, 12)) {
    return;
  }
  const safePosition = findSafeArrival(entity.roomId, entity.x, entity.y, 12);
  entity.x = safePosition.x;
  entity.y = safePosition.y;
  entity.dir += Math.PI / 2;
  entity.alert = 0;
}

function moveEntity(entity, moveX, moveY) {
  let moved = false;

  if (!collidesRoomWall(entity.roomId, entity.x + moveX, entity.y, 12)) {
    entity.x += moveX;
    moved = true;
  }
  if (!collidesRoomWall(entity.roomId, entity.x, entity.y + moveY, 12)) {
    entity.y += moveY;
    moved = true;
  }

  if (moved) {
    return true;
  }

  const turn = entity.appearance % 2 === 0 ? 1 : -1;
  const sideStepX = -moveY * turn;
  const sideStepY = moveX * turn;
  if (!collidesRoomWall(entity.roomId, entity.x + sideStepX, entity.y, 12)) {
    entity.x += sideStepX;
    return true;
  }
  if (!collidesRoomWall(entity.roomId, entity.x, entity.y + sideStepY, 12)) {
    entity.y += sideStepY;
    return true;
  }

  return false;
}

function updateEntities(dt) {
  for (const entity of activeEntities()) {
    ensureEntityOnWalkableGround(entity);
    entity.attackTimer = Math.max(0, entity.attackTimer - dt);
    entity.attackCooldown = Math.max(0, entity.attackCooldown - dt);
    if (entity.stun > 0) {
      entity.stun -= dt;
      continue;
    }

    const dx = state.player.x - entity.x;
    const dy = state.player.y - entity.y;
    const dist = Math.hypot(dx, dy);

    if (state.player.noise * 150 < entity.hearing && dist < entity.hearing * (0.7 + state.player.noise)) {
      entity.alert = Math.max(entity.alert, 2.4);
    }

    if (dist < entity.hearing * 0.55) {
      entity.alert = Math.max(entity.alert, 1.6);
    }

    if (state.flags.bossStarted && entity.type === "monster") {
      entity.alert = 999;
    }

    if (entity.alert > 0) {
      entity.alert -= dt;
      entity.facingX = dx / (dist || 1);
      entity.facingY = dy / (dist || 1);
      const moveX = (dx / (dist || 1)) * entity.speed * dt;
      const moveY = (dy / (dist || 1)) * entity.speed * dt;
      if (!moveEntity(entity, moveX, moveY)) {
        entity.dir += (entity.appearance % 2 === 0 ? 1 : -1) * Math.PI / 2;
        entity.alert = Math.max(entity.alert, 0.75);
      }
    } else {
      entity.patrolTimer -= dt;
      if (entity.patrolTimer <= 0) {
        entity.patrolTimer = 1 + Math.random() * 3;
        entity.dir += (Math.random() - 0.5) * 1.8;
      }
      entity.facingX = Math.cos(entity.dir);
      entity.facingY = Math.sin(entity.dir);
      const moveX = Math.cos(entity.dir) * entity.speed * 0.3 * dt;
      const moveY = Math.sin(entity.dir) * entity.speed * 0.3 * dt;
      if (!moveEntity(entity, moveX, moveY)) {
        entity.dir += Math.PI / 2 + (Math.random() - 0.5) * 0.8;
        entity.patrolTimer = 0;
      }
    }

    if (dist < 24 && entity.attackCooldown <= 0 && state.player.safeTimer <= 0) {
      entity.attackTimer = ATTACK_ANIMATION_DURATION;
      entity.attackCooldown = 1.05;
      takeDamage(entity.damage, entity);
    }
  }
}

function updateShrines() {
  for (const shrine of activeShrines()) {
    const dist = Math.hypot(shrine.x - state.player.x, shrine.y - state.player.y);
    shrine.lit = dist < 60;
    if (shrine.lit && state.messageTimer <= 0) {
      setMessage("A shrine is nearby. Press E to save.");
    }
  }
}

function processShrineInteraction() {
  for (const shrine of activeShrines()) {
    const dist = Math.hypot(shrine.x - state.player.x, shrine.y - state.player.y);
    if (dist < 58) {
      saveGame(shrine);
      return true;
    }
  }
  return false;
}

function updateBoss(dt) {
  if (!state.flags.bossStarted || state.ending) {
    return;
  }

  const boss = world.entities.find((entity) => entity.type === "monster");
  if (!boss || boss.roomId !== state.currentRoomId) {
    if (state.messageTimer <= 0) {
      setMessage("The final spirit waits in the assembly hall.");
    }
    return;
  }

  const onStage = Math.hypot(state.player.x - 744, state.player.y - 264) < 100;
  if (onStage && state.player.charms >= 3) {
    state.flags.bossWeakened = true;
  }

  if (state.flags.bossWeakened && state.player.safeTimer > 1.8 && Math.hypot(state.player.x - boss.x, state.player.y - boss.y) < 130) {
    resolveEnding();
  }

  if (state.elapsed > 600) {
    state.ending = "badTime";
  }

  if (state.messageTimer <= 0) {
    setMessage("Finale: lure the monster close, then burn ritual paper near the stage with 3 charms.");
  }
}

function resolveEnding() {
  if (state.flags.vowTaken && state.flags.truthLearned) {
    state.ending = "goodTruth";
  } else if (state.flags.truthLearned) {
    state.ending = "goodEscape";
  } else {
    state.ending = "badSeal";
  }
  state.endingTimer = 0;
}

function processAutomaticTransitions() {
}

function drawTile(tx, ty, ch) {
  const x = tx * TILE;
  const y = ty * TILE;
  const room = currentRoom();

  const colors = room.outdoors
    ? {
        "#": "#142129",
        ".": "#24333b",
        t: "#31453b",
        g: "#42533a",
      }
    : {
        "#": "#1a1f27",
        ".": "#2b3138",
      };

  ctx.fillStyle = colors[ch] || colors["."];
  ctx.fillRect(x, y, TILE, TILE);

  if (ch === "g") {
    ctx.fillStyle = "rgba(171, 129, 56, 0.55)";
    ctx.fillRect(x + 10, y + 10, TILE - 20, TILE - 20);
  }

  ctx.strokeStyle = "rgba(255,255,255,0.03)";
  ctx.strokeRect(x, y, TILE, TILE);
}

function getCameraPosition() {
  const halfViewWidth = canvas.width / CAMERA_ZOOM / 2;
  const halfViewHeight = canvas.height / CAMERA_ZOOM / 2;
  const minX = halfViewWidth;
  const maxX = WORLD_W - halfViewWidth;
  const minY = halfViewHeight;
  const maxY = WORLD_H - halfViewHeight;

  return {
    x: Math.max(minX, Math.min(maxX, state.player.x)),
    y: Math.max(minY, Math.min(maxY, state.player.y)),
  };
}

function isOpaqueTile(roomId, tx, ty) {
  if (tx < 0 || ty < 0 || tx >= ROOM_W || ty >= ROOM_H) {
    return true;
  }
  return rooms[roomId].map[ty][tx] === "#";
}

function hasLineOfSightToTile(targetX, targetY) {
  const roomId = state.currentRoomId;
  let currentX = Math.floor(state.player.x / TILE);
  let currentY = Math.floor(state.player.y / TILE);
  const deltaX = targetX - currentX;
  const deltaY = targetY - currentY;
  const stepX = Math.sign(deltaX);
  const stepY = Math.sign(deltaY);
  const absX = Math.abs(deltaX);
  const absY = Math.abs(deltaY);
  let error = absX - absY;

  while (currentX !== targetX || currentY !== targetY) {
    const doubleError = error * 2;
    if (doubleError > -absY) {
      error -= absY;
      currentX += stepX;
    }
    if (doubleError < absX) {
      error += absX;
      currentY += stepY;
    }

    if (currentX === targetX && currentY === targetY) {
      return true;
    }
    if (isOpaqueTile(roomId, currentX, currentY)) {
      return false;
    }
  }

  return true;
}

function isTileVisible(tx, ty) {
  const tileCenterX = (tx + 0.5) * TILE;
  const tileCenterY = (ty + 0.5) * TILE;
  if (Math.hypot(tileCenterX - state.player.x, tileCenterY - state.player.y) > VISION_RADIUS) {
    return false;
  }
  return hasLineOfSightToTile(tx, ty);
}

function drawLineOfSightFog(camera) {
  ctx.save();
  ctx.fillStyle = "rgba(3, 6, 9, 0.88)";

  for (let ty = 0; ty < ROOM_H; ty += 1) {
    for (let tx = 0; tx < ROOM_W; tx += 1) {
      if (isTileVisible(tx, ty)) {
        continue;
      }
      const screenX = (tx * TILE - camera.x) * CAMERA_ZOOM + canvas.width / 2;
      const screenY = (ty * TILE - camera.y) * CAMERA_ZOOM + canvas.height / 2;
      ctx.fillRect(screenX, screenY, TILE * CAMERA_ZOOM, TILE * CAMERA_ZOOM);
    }
  }

  ctx.restore();
}

function drawWorldLabel(x, y, text, color = "#efe5d2") {
  ctx.save();
  ctx.font = "bold 11px Trebuchet MS";
  ctx.textAlign = "center";
  const width = Math.ceil(ctx.measureText(text).width) + 14;
  ctx.fillStyle = "rgba(6, 10, 14, 0.82)";
  ctx.beginPath();
  ctx.roundRect(x - width / 2, y - 11, width, 18, 8);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.fillText(text, x, y + 2);
  ctx.restore();
  ctx.textAlign = "left";
}

function drawNearbyObjectLabels() {
  const labelDistance = 170;

  for (const exit of activeExits()) {
    if (Math.hypot(exit.x - state.player.x, exit.y - state.player.y) <= labelDistance) {
      drawWorldLabel(exit.x, exit.y - 24, `Press E: Door to ${rooms[exit.targetRoomId].name}`, "#c6dee8");
    }
  }

  for (const door of activeDoors()) {
    if (!door.locked) {
      continue;
    }
    if (Math.hypot(door.x - state.player.x, door.y - state.player.y) <= labelDistance) {
      drawWorldLabel(door.x, door.y - 28, "Locked door", "#dfb38b");
    }
  }

  for (const shrine of activeShrines()) {
    if (Math.hypot(shrine.x - state.player.x, shrine.y - state.player.y) <= labelDistance) {
      drawWorldLabel(shrine.x, shrine.y - 26, "Shrine", "#f0d496");
    }
  }

  for (const item of activeInteractables()) {
    if (Math.hypot(item.x - state.player.x, item.y - state.player.y) > labelDistance) {
      continue;
    }
    drawWorldLabel(item.x, item.y - 24, item.label, "#dce7cb");
  }
}

function drawEffects() {
  for (const effect of state.effects) {
    if (effect.type !== "burst") {
      continue;
    }

    const progress = 1 - effect.life / effect.maxLife;
    const ringRadius = effect.ringStart + (effect.ringEnd - effect.ringStart) * progress;
    ctx.strokeStyle = effect.ringColor;
    ctx.globalAlpha = Math.max(0, 1 - progress);
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(effect.x, effect.y, ringRadius, 0, Math.PI * 2);
    ctx.stroke();

    for (const particle of effect.particles) {
      const particleAlpha = Math.max(0, particle.life ? effect.life / effect.maxLife : 0);
      ctx.fillStyle = particle.color;
      ctx.globalAlpha = particleAlpha;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.globalAlpha = 1;
}

function drawWorld() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const camera = getCameraPosition();
  ctx.save();
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.scale(CAMERA_ZOOM, CAMERA_ZOOM);
  ctx.translate(-camera.x, -camera.y);
  ctx.drawImage(currentRoom().backgroundCanvas, 0, 0);

  for (const exit of activeExits()) {
    ctx.fillStyle = "rgba(98, 142, 162, 0.35)";
    ctx.fillRect(exit.x - 16, exit.y - 16, 32, 32);
  }

  for (const door of activeDoors()) {
    if (!door.locked) {
      continue;
    }
    ctx.fillStyle = "#6f4d2d";
    ctx.fillRect(door.x - 22, door.y - 22, 44, 44);
  }

  for (const shrine of activeShrines()) {
    ctx.fillStyle = shrine.lit ? "#c89f4b" : "#7f6740";
    ctx.beginPath();
    ctx.arc(shrine.x, shrine.y, 14, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const item of activeInteractables()) {
    ctx.fillStyle =
      item.id.includes("Seal")
        ? "#9a3f3f"
        : item.id.includes("gender")
          ? "#9ea9b3"
          : item.id.includes("boss")
            ? "#7d4b4b"
            : "#83a071";
    ctx.fillRect(item.x - 12, item.y - 12, 24, 24);
  }

  for (const entity of activeEntities()) {
    if (entity.type === "ghost") {
      drawGhostStudent(entity);
    } else {
      drawSeniorSpirit(entity);
    }

    if (entity.alert > 0) {
      ctx.strokeStyle = "rgba(204, 64, 64, 0.95)";
      ctx.beginPath();
      ctx.arc(entity.x, entity.y, 26 + Math.sin(state.elapsed * 10) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  if (state.player.noise > 0.55) {
    ctx.strokeStyle = "rgba(190, 55, 55, 0.9)";
    ctx.beginPath();
    ctx.arc(state.player.x, state.player.y, 30 + Math.sin(state.elapsed * 18) * 5, 0, Math.PI * 2);
    ctx.stroke();
  }

  drawEffects();
  drawNearbyObjectLabels();

  drawPlayer();

  if (currentRoom().outdoors) {
    ctx.fillStyle = "rgba(132, 165, 185, 0.35)";
    for (const drop of rain) {
      ctx.fillRect(drop.x, drop.y, 2, drop.len);
    }
  }

  ctx.restore();
  drawLineOfSightFog(camera);
  drawRoomLabel();

  if (state.screenEffect) {
    const alpha = (state.screenEffect.timer / state.screenEffect.duration) * state.screenEffect.strength;
    ctx.fillStyle = `rgba(${state.screenEffect.color}, ${alpha})`;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  if (nearestThreatDistance() < 130) {
    ctx.fillStyle = `rgba(180, 30, 30, ${0.15 + Math.sin(state.elapsed * 12) * 0.05})`;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  if (state.ending) {
    drawOverlay(getEndingText());
  }

  if (state.death) {
    drawDeathSequence();
  } else if (!state.started) {
    drawStartScreen();
  }
}

function drawStartScreen() {
  const selected = START_MENU_OPTIONS[state.selectedDifficultyIndex];

  ctx.save();
  ctx.fillStyle = "rgba(4, 8, 12, 0.74)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = "#efe5d2";
  ctx.textAlign = "center";
  ctx.font = "bold 40px Georgia";
  ctx.fillText("Choose Your Difficulty", canvas.width / 2, 130);

  ctx.fillStyle = "#a9b0b4";
  ctx.font = "18px Trebuchet MS";
  ctx.fillText("Use A/D or Left/Right, then press Enter.", canvas.width / 2, 168);

  const cardWidth = 260;
  const cardHeight = 180;
  const gap = 36;
  const totalWidth = cardWidth * START_MENU_OPTIONS.length + gap;
  const startX = (canvas.width - totalWidth) / 2;
  const cardY = 214;

  START_MENU_OPTIONS.forEach((option, index) => {
    const x = startX + index * (cardWidth + gap);
    const isSelected = option.id === selected.id;
    ctx.fillStyle = isSelected ? "rgba(121, 75, 36, 0.92)" : "rgba(18, 28, 34, 0.92)";
    ctx.strokeStyle = isSelected ? "#f0d7a5" : "#29414c";
    ctx.lineWidth = isSelected ? 3 : 2;
    ctx.beginPath();
    ctx.roundRect(x, cardY, cardWidth, cardHeight, 18);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#f1e6d8";
    ctx.font = "bold 28px Georgia";
    ctx.fillText(option.label, x + cardWidth / 2, cardY + 50);

    ctx.fillStyle = "#c3c8cb";
    ctx.font = "16px Trebuchet MS";
    const lines = option.description.split(". ");
    lines.forEach((line, lineIndex) => {
      ctx.fillText(line.trim(), x + cardWidth / 2, cardY + 92 + lineIndex * 24);
    });

    ctx.fillStyle = isSelected ? "#f8e8c8" : "#8f979b";
    ctx.font = "bold 14px Trebuchet MS";
    ctx.fillText(isSelected ? "Press Enter to Start" : "Select", x + cardWidth / 2, cardY + 145);
  });

  ctx.fillStyle = "#8f979b";
  ctx.font = "15px Trebuchet MS";
  ctx.fillText("Normal keeps the current game rules. Hard mode boosts monster damage by 50% and removes half the shrines.", canvas.width / 2, 440);
  ctx.restore();
  ctx.textAlign = "left";
}

function drawDeathSequence() {
  const death = state.death;
  const details = getDeathDetails(death);
  const flash = Math.max(0, 1 - death.timer / 0.18);
  const jitter = Math.sin(death.timer * 85) * (10 - Math.min(death.timer * 4, 8));

  ctx.save();
  ctx.fillStyle = "rgba(8, 0, 4, 0.9)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  if (flash > 0) {
    ctx.fillStyle = `rgba(255, 240, 232, ${flash})`;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  ctx.strokeStyle = "rgba(209, 47, 58, 0.5)";
  ctx.lineWidth = 5;
  for (let y = 12; y < canvas.height; y += 34) {
    const offset = Math.sin(y + death.timer * 30) * 18;
    ctx.beginPath();
    ctx.moveTo(0, y + offset);
    ctx.lineTo(canvas.width, y - offset);
    ctx.stroke();
  }

  ctx.save();
  ctx.translate(canvas.width / 2 + jitter, canvas.height / 2 - 20);
  const scale = death.type === "monster" ? 7.4 : 8.4;
  ctx.scale(scale, scale);
  if (death.type === "monster") {
    drawSeniorSpirit({ x: 0, y: 0, alert: 999 });
  } else {
    drawGhostStudent({ x: 0, y: 4, appearance: death.appearance, stun: 0, alert: 999 });
  }
  ctx.restore();

  ctx.fillStyle = "rgba(9, 0, 3, 0.72)";
  ctx.fillRect(0, canvas.height - 112, canvas.width, 112);
  ctx.fillStyle = "#f0d7d1";
  ctx.textAlign = "center";
  ctx.font = "bold 26px Georgia";
  ctx.fillText(details.title, canvas.width / 2, canvas.height - 72);
  ctx.fillStyle = "#d7a8a2";
  ctx.font = "16px Trebuchet MS";
  ctx.fillText(details.description, canvas.width / 2, canvas.height - 42);
  ctx.restore();
  ctx.textAlign = "left";
}

function drawGhostStudent(entity) {
  const bob = Math.sin(state.elapsed * 4 + entity.appearance * 1.7) * 1.8;
  const fade = entity.stun > 0 ? 0.36 : entity.alert > 0 ? 0.92 : 0.78;
  const terror = entity.alert > 0 ? 1 : 0.45;
  const attackProgress = Math.max(0, Math.min(1, 1 - (entity.attackTimer || 0) / ATTACK_ANIMATION_DURATION));
  const attackLunge = Math.sin(attackProgress * Math.PI);
  const facingX = entity.facingX || 0;
  const facingY = entity.facingY || 1;
  const skinTones = ["#d9d2c2", "#b98e73", "#9d705b"];
  const hairColors = ["#20202a", "#2c1c1b", "#151b24"];
  const skirtColors = ["#3d5875", "#485a68", "#394d64"];
  const skin = skinTones[entity.appearance];
  const hair = hairColors[entity.appearance];
  const uniform = skirtColors[entity.appearance];

  ctx.save();
  ctx.translate(entity.x + facingX * attackLunge * 7, entity.y + bob + facingY * attackLunge * 7);
  ctx.scale(1 + attackLunge * 0.1, 1 + attackLunge * 0.1);
  ctx.globalAlpha = fade;

  ctx.fillStyle = "rgba(19, 25, 37, 0.38)";
  ctx.beginPath();
  ctx.ellipse(0, 18, 15, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = `rgba(185, 45, 58, ${0.08 + terror * 0.14})`;
  ctx.beginPath();
  ctx.arc(0, -3, 23 + Math.sin(state.elapsed * 5) * (2 + terror * 2), 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "rgba(207, 220, 238, 0.62)";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-8, 2);
  ctx.lineTo(-15 + facingX * attackLunge * 18, 14 + facingY * attackLunge * 18);
  ctx.moveTo(8, 2);
  ctx.lineTo(15 + facingX * attackLunge * 18, 14 + facingY * attackLunge * 18);
  ctx.stroke();

  if (attackLunge > 0) {
    ctx.strokeStyle = "rgba(244, 85, 94, 0.72)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(facingX * 25, facingY * 25, 10 + attackLunge * 6, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.fillStyle = "rgba(224, 229, 232, 0.88)";
  ctx.beginPath();
  ctx.roundRect(-10, -2, 20, 18, 5);
  ctx.fill();

  ctx.fillStyle = uniform;
  ctx.beginPath();
  ctx.moveTo(-10, 13);
  ctx.lineTo(-14, 23);
  ctx.lineTo(14, 23);
  ctx.lineTo(10, 13);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = "rgba(210, 217, 224, 0.7)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-5, 22);
  ctx.lineTo(-7, 29);
  ctx.moveTo(5, 22);
  ctx.lineTo(7, 29);
  ctx.stroke();

  ctx.fillStyle = hair;
  ctx.beginPath();
  ctx.arc(0, -11, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(0, -10, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = hair;
  ctx.beginPath();
  ctx.arc(0, -15, 9, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-9, -14, 4, 12);
  if (entity.appearance === 0) {
    ctx.fillRect(5, -14, 4, 15);
  }

  ctx.fillStyle = "#d95757";
  ctx.beginPath();
  ctx.ellipse(-3, -10, 2.8, 3.8, 0, 0, Math.PI * 2);
  ctx.ellipse(3, -10, 2.8, 3.8, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#090b10";
  ctx.beginPath();
  ctx.arc(-3, -10, 1.2, 0, Math.PI * 2);
  ctx.arc(3, -10, 1.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#77252f";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-4, -4);
  ctx.lineTo(-1, -2);
  ctx.lineTo(1, -4);
  ctx.lineTo(4, -2);
  ctx.stroke();

  ctx.fillStyle = "rgba(244, 240, 232, 0.84)";
  ctx.fillRect(-5, 1, 10, 2);
  ctx.fillStyle = "#a63e3e";
  ctx.fillRect(-2, 1, 4, 7);
  ctx.fillRect(-11, 14, 2, 8);
  ctx.fillRect(9, 16, 2, 6);
  ctx.restore();
}

function drawSeniorSpirit(entity) {
  const pulse = 1 + Math.sin(state.elapsed * 7) * 0.08;
  const bob = Math.sin(state.elapsed * 3) * 2;
  const active = entity.alert > 0;
  const attackProgress = Math.max(0, Math.min(1, 1 - (entity.attackTimer || 0) / ATTACK_ANIMATION_DURATION));
  const attackLunge = Math.sin(attackProgress * Math.PI);
  const facingX = entity.facingX || 0;
  const facingY = entity.facingY || 1;

  ctx.save();
  ctx.translate(entity.x + facingX * attackLunge * 12, entity.y + bob + facingY * attackLunge * 12);
  ctx.scale(pulse * (1 + attackLunge * 0.12), pulse * (1 + attackLunge * 0.12));

  ctx.fillStyle = "rgba(31, 7, 12, 0.44)";
  ctx.beginPath();
  ctx.ellipse(0, 27, 25, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = active ? "rgba(185, 43, 52, 0.18)" : "rgba(118, 39, 54, 0.13)";
  ctx.beginPath();
  ctx.arc(0, -1, 34 + Math.sin(state.elapsed * 5) * 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#521d2b";
  ctx.lineWidth = 7;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-13, -6);
  ctx.lineTo(-25 + facingX * attackLunge * 19, 16 + facingY * attackLunge * 19);
  ctx.lineTo(-30 + facingX * attackLunge * 24, 25 + facingY * attackLunge * 24);
  ctx.moveTo(13, -6);
  ctx.lineTo(25 + facingX * attackLunge * 19, 16 + facingY * attackLunge * 19);
  ctx.lineTo(30 + facingX * attackLunge * 24, 25 + facingY * attackLunge * 24);
  ctx.stroke();

  if (attackLunge > 0) {
    ctx.save();
    ctx.rotate(Math.atan2(facingY, facingX));
    ctx.strokeStyle = "rgba(247, 92, 98, 0.9)";
    ctx.lineWidth = 2.4;
    for (const offset of [-7, 0, 7]) {
      ctx.beginPath();
      ctx.moveTo(16, offset - 4);
      ctx.lineTo(38, offset + 4);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.fillStyle = "#d2c0b9";
  ctx.beginPath();
  ctx.moveTo(-31, 25);
  ctx.lineTo(-35, 30);
  ctx.lineTo(-28, 28);
  ctx.moveTo(31, 25);
  ctx.lineTo(35, 30);
  ctx.lineTo(28, 28);
  ctx.fill();

  ctx.fillStyle = "#3a1723";
  ctx.beginPath();
  ctx.moveTo(-15, -8);
  ctx.lineTo(15, -8);
  ctx.lineTo(23, 29);
  ctx.lineTo(-23, 29);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#9e3d48";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = "#c4b6b5";
  ctx.beginPath();
  ctx.arc(0, -20, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#160f17";
  ctx.beginPath();
  ctx.arc(0, -24, 13, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-12, -23, 4, 14);
  ctx.fillRect(8, -23, 4, 14);

  ctx.fillStyle = "#f06a61";
  ctx.beginPath();
  ctx.arc(-4, -19, 2.2, 0, Math.PI * 2);
  ctx.arc(4, -19, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#8e2d38";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-5, -11);
  ctx.quadraticCurveTo(0, -8, 5, -11);
  ctx.stroke();

  ctx.fillStyle = "#12080d";
  ctx.beginPath();
  ctx.ellipse(0, -11, 6, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#e7dbca";
  for (let tooth = -4; tooth <= 4; tooth += 4) {
    ctx.beginPath();
    ctx.moveTo(tooth - 1, -12);
    ctx.lineTo(tooth + 1, -12);
    ctx.lineTo(tooth, -9);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = "#b8904f";
  ctx.fillRect(-4, -3, 8, 6);
  ctx.fillStyle = "rgba(245, 231, 192, 0.88)";
  ctx.font = "bold 8px Trebuchet MS";
  ctx.textAlign = "center";
  ctx.fillText("PREFECT", 0, 1);
  ctx.restore();
  ctx.textAlign = "left";
}

function drawPlayer() {
  const player = state.player;
  const bodyColor = player.gender === "female" ? "#d9d2c2" : "#cfd6db";
  const uniformColor = player.gender === "female" ? "#3b5875" : "#45606c";
  const outlineColor = player.safeTimer > 0 ? "#f2d99a" : "#f5f1e8";
  const fx = player.facingX || 0;
  const fy = player.facingY || 1;

  ctx.save();
  ctx.translate(player.x, player.y);

  ctx.fillStyle = "rgba(247, 234, 168, 0.1)";
  ctx.beginPath();
  ctx.moveTo(fx * 42, fy * 42);
  ctx.lineTo(-fy * 18, fx * 18);
  ctx.lineTo(fy * 18, -fx * 18);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = outlineColor;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, player.size + 5, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = bodyColor;
  ctx.beginPath();
  ctx.arc(0, -8, 7, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = player.gender === "female" ? "#2a3542" : "#202a33";
  ctx.beginPath();
  ctx.arc(0, -12, 8, Math.PI, Math.PI * 2);
  ctx.fill();
  if (player.gender === "female") {
    ctx.fillRect(-8, -12, 3, 13);
    ctx.fillRect(5, -12, 3, 13);
  }

  ctx.strokeStyle = bodyColor;
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-8, 3);
  ctx.lineTo(-14, 13);
  ctx.moveTo(8, 3);
  ctx.lineTo(14, 13);
  ctx.stroke();

  ctx.fillStyle = uniformColor;
  ctx.beginPath();
  ctx.roundRect(-10, -2, 20, 22, 6);
  ctx.fill();

  ctx.strokeStyle = "#f5f1e8";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-3, 1);
  ctx.lineTo(0, 8);
  ctx.lineTo(3, 1);
  ctx.stroke();

  if (player.gender === "female") {
    ctx.fillStyle = "#314556";
    ctx.beginPath();
    ctx.moveTo(-10, 18);
    ctx.lineTo(0, 28);
    ctx.lineTo(10, 18);
    ctx.closePath();
    ctx.fill();
  }

  ctx.strokeStyle = "#c7ced2";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-4, 20);
  ctx.lineTo(-5, 27);
  ctx.moveTo(4, 20);
  ctx.lineTo(5, 27);
  ctx.stroke();

  ctx.fillStyle = "#f5f1e8";
  ctx.font = "bold 12px Trebuchet MS";
  ctx.textAlign = "center";
  ctx.fillText("YOU", 0, -24);
  ctx.restore();
  ctx.textAlign = "left";
}

function drawRoomLabel() {
  ctx.fillStyle = "rgba(6, 10, 14, 0.58)";
  ctx.fillRect(16, 16, 250, 42);
  ctx.fillStyle = "#e4ddd1";
  ctx.font = "20px Georgia";
  ctx.fillText(currentRoom().name, 28, 42);
}

function nearestThreatDistance() {
  let min = Infinity;
  for (const entity of activeEntities()) {
    min = Math.min(min, Math.hypot(entity.x - state.player.x, entity.y - state.player.y));
  }
  return min;
}

function drawOverlay(text) {
  ctx.fillStyle = "rgba(0, 0, 0, 0.7)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#e4ddd1";
  ctx.textAlign = "center";
  ctx.font = "28px Georgia";
  const lines = text.split("\n");
  lines.forEach((line, index) => {
    ctx.fillText(line, canvas.width / 2, 180 + index * 36);
  });
  ctx.textAlign = "left";
}

function getEndingText() {
  switch (state.ending) {
    case "goodTruth":
      return "Ending 3: Good Truth\n\nYou release the senior spirit, expose the school, and walk out carrying her name into the rain.";
    case "goodEscape":
      return "Ending 1: Good Escape\n\nThe curse breaks enough for you to leave, but the full truth stays buried in the flooded archive.";
    case "badSeal":
      return "Ending 2: Bad Mercy\n\nYou destroy the body of the curse without honoring the dead. The gate opens, but another student takes your place.";
    case "badTime":
      return "Ending: Bad Night\n\nDawn never comes. The school keeps you as one more familiar face in uniform.";
    case "badLose":
      return "Ending: Bad Death\n\nYour body falls. Your footsteps join the patrol forever.";
    default:
      return "";
  }
}

function updateRain(dt) {
  for (const drop of rain) {
    drop.x -= dt * 40;
    drop.y += dt * drop.speed;
    if (drop.y > canvas.height) {
      drop.y = -20;
      drop.x = Math.random() * canvas.width;
    }
    if (drop.x < -10) {
      drop.x = canvas.width + 10;
    }
  }
}

function updateUI() {
  const statsHtml = `
    <span>Difficulty</span><strong>${state.difficulty ? state.difficulty.label : "Choose"}</strong>
    <span>Room</span><strong>${currentRoom().name}</strong>
    <span>HP</span><strong>${state.player.hp}/${state.player.maxHp}</strong>
    <span>Ritual Paper</span><strong>${state.player.ritualPaper}</strong>
    <span>Charms</span><strong>${state.player.charms}/3</strong>
    <span>Noise</span><strong>${Math.round(state.player.noise * 100)}%</strong>
  `;
  if (statsHtml !== state.uiCache.statsHtml) {
    statsEl.innerHTML = statsHtml;
    state.uiCache.statsHtml = statsHtml;
  }
  updateObjectives();
  updateObjectiveGuide();
}

function loop(ts) {
  if (!loop.last) {
    loop.last = ts;
  }
  const dt = Math.min(0.033, (ts - loop.last) / 1000);
  loop.last = ts;

  if (!state.started) {
    updateRain(dt);
  } else if (!state.ending && !state.death) {
    state.elapsed += dt;
    state.messageTimer = Math.max(0, state.messageTimer - dt);
    updateEffects(dt);
    updatePlayer(dt);
    updateEntities(dt);
    updateShrines();
    updateBoss(dt);
    updateRain(dt);
  } else if (state.death) {
    state.death.timer += dt;
    updateEffects(dt);
    updateRain(dt);
    if (state.death.timer >= 2.6) {
      finishDeathSequence();
    }
  } else {
    state.endingTimer += dt;
    updateEffects(dt);
  }

  drawWorld();
  updateUI();
  requestAnimationFrame(loop);
}

window.addEventListener("keydown", (event) => {
  if (state.death) {
    return;
  }
  const key = event.key.toLowerCase();
  if (!state.started) {
    if (["a", "arrowleft"].includes(key)) {
      state.selectedDifficultyIndex =
        (state.selectedDifficultyIndex + START_MENU_OPTIONS.length - 1) % START_MENU_OPTIONS.length;
    }
    if (["d", "arrowright"].includes(key)) {
      state.selectedDifficultyIndex = (state.selectedDifficultyIndex + 1) % START_MENU_OPTIONS.length;
    }
    if (key === "enter" || key === " ") {
      startGameWithDifficulty(START_MENU_OPTIONS[state.selectedDifficultyIndex].id);
    }
    return;
  }
  if (["w", "a", "s", "d", "shift"].includes(key)) {
    keys.add(key);
  }
  if (key === "e") {
    if (!processShrineInteraction()) {
      interact();
    }
  }
  if (key === "q" && state.started) {
    useRitualPaper();
  }
  if (key === "m") {
    notesEl.textContent = state.notes.join("\n\n") || "No diary notes yet.";
  }
  if (key === "r" && state.ending) {
    window.location.reload();
  }
});

window.addEventListener("keyup", (event) => {
  keys.delete(event.key.toLowerCase());
});

hintButton.addEventListener("click", showHint);

initWorld();
updateObjectives();
updateObjectiveGuide();
notesEl.textContent = "Choose a difficulty to begin. On your first run, Normal is recommended.";
setMessage("Select a difficulty. After that, search the courtyard and press E to interact.");
requestAnimationFrame(loop);
