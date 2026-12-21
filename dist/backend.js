// src/model.ts
var emptyConfig = () => ({ schema: 1, revision: 0, enabled: true, components: [] });
function applicable(c, config, chatId, characterId) {
  if (!config.enabled || !c.enabled || !chatId) return false;
  if (Object.hasOwn(c.scope.overrides, chatId)) return c.scope.overrides[chatId];
  return c.scope.mode === "global" || (c.scope.mode === "chats" ? c.scope.chats.includes(chatId) : c.scope.chats.includes(chatId) || !!characterId && c.scope.characters.includes(characterId));
}
function validateConfig(value) {
  if (!value || typeof value !== "object") throw Error("\uBC31\uC5C5 \uD615\uC2DD\uC774 \uC62C\uBC14\uB974\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4.");
  const cfg = value;
  if (cfg.schema !== 1 || !Array.isArray(cfg.components) || typeof cfg.enabled !== "boolean") throw Error("\uC9C0\uC6D0\uD558\uC9C0 \uC54A\uB294 \uBC31\uC5C5 \uBC84\uC804\uC785\uB2C8\uB2E4.");
  if (cfg.components.length > 300) throw Error("\uCEF4\uD3EC\uB10C\uD2B8\uB294 \uCD5C\uB300 300\uAC1C\uAE4C\uC9C0 \uC800\uC7A5\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4.");
  if (cfg.sharedAssets !== void 0) {
    checkMap(cfg.sharedAssets);
    for (const [key, a] of Object.entries(cfg.sharedAssets)) {
      if (!a || a.name !== key || typeof a.mime !== "string" || typeof a.data !== "string" || !a.data.startsWith("data:" + a.mime + ";base64,") || !validData(a.data))
        throw Error("\uACF5\uC6A9 \uC5D0\uC14B \uD615\uC2DD \uC624\uB958 \xB7 " + key);
    }
  }
  const ids = /* @__PURE__ */ new Set(), tags = /* @__PURE__ */ new Set();
  for (const c of cfg.components) {
    if (!c || typeof c.id !== "string" || ids.has(c.id)) throw Error("\uCEF4\uD3EC\uB10C\uD2B8 ID\uAC00 \uB204\uB77D\uB418\uAC70\uB098 \uC911\uBCF5\uB418\uC5C8\uC2B5\uB2C8\uB2E4.");
    if (typeof c.tag !== "string" || !/^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(c.tag)) throw Error("\uD638\uCD9C \uD0DC\uADF8\uB294 \uC601\uBB38\uC73C\uB85C \uC2DC\uC791\uD558\uB294 \uC601\uBB38\xB7\uC22B\uC790\xB7\uBC11\uC904\xB7\uD558\uC774\uD508 64\uC790 \uC774\uB0B4\uC5EC\uC57C \uD569\uB2C8\uB2E4.");
    if (tags.has(c.tag.toLowerCase())) throw Error(`\uD638\uCD9C \uD0DC\uADF8 \uCDA9\uB3CC: ${c.tag}`);
    ids.add(c.id);
    tags.add(c.tag.toLowerCase());
    for (const key of ["name", "description", "folder", "source", "css", "originalSource", "originalPrompt", "entry", "preview", "createdAt", "updatedAt"]) if (typeof c[key] !== "string") throw Error(`\uBB38\uC790\uC5F4 \uC124\uC815 \uB204\uB77D: ${key}`);
    if (!["jsx", "html", "javascript"].includes(c.format) || !["assistant", "user", "both"].includes(c.target)) throw Error("\uCF54\uB4DC \uD615\uC2DD \uB610\uB294 \uC801\uC6A9 \uB300\uC0C1\uC774 \uC62C\uBC14\uB974\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4.");
    if (!c.scope || !["global", "characters", "chats"].includes(c.scope.mode) || !Array.isArray(c.scope.characters) || !Array.isArray(c.scope.chats) || !c.scope.overrides || typeof c.scope.overrides !== "object") throw Error("\uC5F0\uACB0 \uC124\uC815\uC774 \uC62C\uBC14\uB974\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4.");
    if (![...c.scope.characters, ...c.scope.chats].every((x) => typeof x === "string") || !Object.values(c.scope.overrides).every((x) => typeof x === "boolean")) throw Error("\uC5F0\uACB0 ID \uB610\uB294 \uBC29\uBCC4 \uC0C1\uD0DC\uAC00 \uC62C\uBC14\uB974\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4.");
    if (!c.props || typeof c.props !== "object" || !c.condition || typeof c.condition !== "object" || !Object.values(c.condition).every((x) => typeof x === "string")) throw Error("\uC18D\uC131\xB7\uC870\uAC74 \uC124\uC815\uC774 \uC62C\uBC14\uB974\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4.");
    for (const [key, rule] of Object.entries(c.props)) if (!/^[A-Za-z_][\w.-]*$/.test(key) || !rule || !["string", "number", "boolean", "json"].includes(rule.type)) throw Error(`\uC18D\uC131 \uADDC\uCE59 \uC624\uB958: ${key}`);
    if (!c.prompt || typeof c.prompt.text !== "string" || typeof c.prompt.enabled !== "boolean" || !["start", "end", "beforeLastUser"].includes(c.prompt.position)) throw Error("\uCD9C\uB825 \uC9C0\uCE68 \uC124\uC815\uC774 \uC62C\uBC14\uB974\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4.");
    if (typeof c.enabled !== "boolean" || typeof c.trusted !== "boolean" || typeof c.favorite !== "boolean" || !Number.isFinite(c.order) || !Array.isArray(c.tags) || !c.tags.every((t) => typeof t === "string")) throw Error("\uCEF4\uD3EC\uB10C\uD2B8 \uC124\uC815\uC774 \uC62C\uBC14\uB974\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4.");
    if (!c.assets || typeof c.assets !== "object" || Object.values(c.assets).some((a) => !a || typeof a.data !== "string" || !validData(a.data))) throw Error("\uC5D0\uC14B\uC740 \uC9C0\uC6D0\uB418\uB294 \uC774\uBBF8\uC9C0\xB7\uD3F0\uD2B8 \uB370\uC774\uD130 \uD615\uC2DD\uC774\uC5B4\uC57C \uD569\uB2C8\uB2E4.");
    if (c.sharedRefs !== void 0) {
      checkMap(c.sharedRefs);
      for (const [alias, key] of Object.entries(c.sharedRefs)) {
        if (typeof key !== "string" || !Object.hasOwn(cfg.sharedAssets ?? {}, key) || Object.hasOwn(c.assets, alias))
          throw Error(c.name + " \xB7 \uACF5\uC6A9 \uC5D0\uC14B \uC5F0\uACB0\uC774 \uC5C6\uAC70\uB098 \uC774\uB984\uC774 \uACB9\uCE69\uB2C8\uB2E4 \xB7 " + alias);
      }
    }
    if (c.source.length > 1e6 || c.css.length > 3e5) throw Error("\uCEF4\uD3EC\uB10C\uD2B8 \uCF54\uB4DC\uAC00 \uD06C\uAE30 \uC81C\uD55C\uC744 \uCD08\uACFC\uD588\uC2B5\uB2C8\uB2E4.");
  }
  if (JSON.stringify(cfg).length > 16e6) throw Error("\uBC31\uC5C5\uC740 16MB \uC774\uB0B4\uC5EC\uC57C \uD569\uB2C8\uB2E4.");
  return JSON.parse(JSON.stringify(cfg));
}
function validData(data) {
  return /^data:(image\/(png|jpeg|gif|webp|svg\+xml)|font\/(woff2?|ttf|otf));base64,[A-Za-z0-9+/=]+$/.test(data);
}
function checkMap(map) {
  if (!map || typeof map !== "object" || Array.isArray(map) || Object.keys(map).some((k) => !k.trim() || Object.hasOwn(Object.prototype, k)))
    throw Error("\uACF5\uC6A9 \uC5D0\uC14B \uC774\uB984 \uB610\uB294 \uBAA9\uB85D \uD615\uC2DD\uC774 \uC798\uBABB\uB418\uC5C8\uC2B5\uB2C8\uB2E4.");
}

// src/parser.ts
var escapeHtml = (s) => String(s ?? "").replace(/[&<>"']/g, (x) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[x]);
var decode = (s) => s.replace(/&(?:amp|quot|apos|lt|gt|#\d+|#x[\da-f]+);/gi, (x) => {
  const names = { "&amp;": "&", "&quot;": '"', "&apos;": "'", "&lt;": "<", "&gt;": ">" };
  if (names[x.toLowerCase()]) return names[x.toLowerCase()];
  const n = x[2].toLowerCase() === "x" ? parseInt(x.slice(3, -1), 16) : parseInt(x.slice(2, -1), 10);
  return n > 0 && n <= 1114111 ? String.fromCodePoint(n) : x;
});
function parseAttrs(raw) {
  const attrs = /* @__PURE__ */ Object.create(null);
  let i = 0;
  while (i < raw.length) {
    const ws = /^\s+/.exec(raw.slice(i));
    if (ws) i += ws[0].length;
    if (i === raw.length) break;
    const m = /^([A-Za-z_][\w.:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|\{(true|false|-?\d+(?:\.\d+)?)\})/.exec(raw.slice(i));
    if (!m) throw Error(`\uD638\uCD9C \uC18D\uC131 \uBB38\uBC95 \uC624\uB958: ${i + 1}\uBC88\uC9F8 \uBB38\uC790. \uC18D\uC131\uAC12\uC740 \uB530\uC634\uD45C\uB85C \uAC10\uC2F8 \uC8FC\uC138\uC694.`);
    if (Object.hasOwn(attrs, m[1])) throw Error(`\uC18D\uC131 \uC911\uBCF5: ${m[1]}`);
    attrs[m[1]] = decode(m[2] ?? m[3] ?? m[4]);
    i += m[0].length;
    if (i < raw.length && !/\s/.test(raw[i]) && !/^[A-Za-z_][\w.:-]*\s*=/.test(raw.slice(i))) throw Error("\uC18D\uC131 \uC0AC\uC774\uC5D0 \uACF5\uBC31\uC774 \uD544\uC694\uD569\uB2C8\uB2E4.");
  }
  return attrs;
}
function parseCalls(text, tags) {
  const known = new Map(tags.map((t) => [t.toLowerCase(), t]));
  const calls = [];
  let i = 0, fence = "", inline = 0;
  while (i < text.length) {
    if (i === 0 || text[i - 1] === "\n") {
      const f = /^[ \t]{0,3}(`{3,}|~{3,})[^\n]*(?:\n|$)/.exec(text.slice(i));
      if (f) {
        if (!fence) fence = f[1];
        else if (f[1][0] === fence[0] && f[1].length >= fence.length) fence = "";
        i += f[0].length;
        continue;
      }
    }
    if (fence) {
      i++;
      continue;
    }
    if (text[i] === "`") {
      const n = /^`+/.exec(text.slice(i))[0].length;
      inline = inline === n ? 0 : !inline ? n : inline;
      i += n;
      continue;
    }
    if (inline || text[i] !== "<" || text[i - 1] === "\\") {
      i++;
      continue;
    }
    const m = /^<([A-Za-z][\w-]*)\b/.exec(text.slice(i));
    if (!m || !known.has(m[1].toLowerCase())) {
      i++;
      continue;
    }
    let j = i + m[0].length, quote = "";
    for (; j < text.length; j++) {
      const ch = text[j];
      if (quote) {
        if (ch === quote) quote = "";
      } else if (ch === '"' || ch === "'") quote = ch;
      else if (ch === ">") break;
    }
    if (j === text.length) break;
    const opening = text.slice(i, j + 1), self = /\/\s*>$/.test(opening);
    let end = j + 1;
    if (!self) {
      const close = new RegExp(`^\\s*</${m[1]}\\s*>`, "i").exec(text.slice(j + 1));
      if (!close) {
        i = j + 1;
        continue;
      }
      end += close[0].length;
    }
    const raw = opening.slice(m[0].length).replace(/\/\s*>$|>$/, "");
    const call = { start: i, end, tag: known.get(m[1].toLowerCase()), attrs: {}, full: text.slice(i, end) };
    try {
      call.attrs = parseAttrs(raw);
    } catch (e) {
      call.error = String(e.message);
    }
    calls.push(call);
    i = end;
  }
  return calls;
}
function typedProps(c, attrs) {
  const out = /* @__PURE__ */ Object.create(null);
  for (const [key, value] of Object.entries(attrs)) out[key] = value;
  for (const [key, rule] of Object.entries(c.props)) {
    const value = attrs[key] ?? rule.default;
    if (value === void 0) {
      if (rule.required) throw Error(`\uD544\uC218 \uC18D\uC131 \uB204\uB77D: ${key}`);
      continue;
    }
    if (rule.type === "number") {
      const n = Number(value);
      if (!Number.isFinite(n) || value.trim() === "") throw Error(`\uC22B\uC790 \uC18D\uC131 \uC624\uB958: ${key}`);
      out[key] = n;
    } else if (rule.type === "boolean") {
      if (!["true", "false"].includes(value)) throw Error(`\uCC38/\uAC70\uC9D3 \uC18D\uC131 \uC624\uB958: ${key}`);
      out[key] = value === "true";
    } else if (rule.type === "json") {
      try {
        out[key] = JSON.parse(value);
      } catch {
        throw Error(`JSON \uC18D\uC131 \uC624\uB958: ${key}`);
      }
    } else out[key] = value;
  }
  return out;
}

// src/transfer.ts
var CHUNK = 128 * 1024;
var MAX_TEXT = 16e6;
var TTL = 12e4;
function splitConfig(text) {
  if (!text.length || text.length > MAX_TEXT) throw Error("\uC124\uC815 \uC804\uC1A1 \uD06C\uAE30 \uC81C\uD55C \uCD08\uACFC");
  const parts = [];
  for (let i = 0; i < text.length; i += CHUNK) parts.push(text.slice(i, i + CHUNK));
  return parts;
}
function checksum(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  return (hash >>> 0).toString(16).padStart(8, "0");
}
function manifest(text) {
  return { length: text.length, count: Math.ceil(text.length / CHUNK), checksum: checksum(text) };
}
function checkManifest(m) {
  if (!Number.isSafeInteger(m?.length) || m.length < 1 || m.length > MAX_TEXT || m.count !== Math.ceil(m.length / CHUNK) || typeof m.checksum !== "string" || !/^[0-9a-f]{8}$/.test(m.checksum)) throw Error("\uC798\uBABB\uB41C \uBD84\uD560 \uC804\uC1A1 \uC815\uBCF4");
}
function assemble(m, parts) {
  checkManifest(m);
  if (parts.length !== m.count || parts.some((s, i) => typeof s !== "string" || s.length !== (i === m.count - 1 ? m.length - i * CHUNK : CHUNK))) throw Error("\uC124\uC815 \uC804\uC1A1 \uC870\uAC01 \uB204\uB77D \uB610\uB294 \uAE38\uC774 \uBD88\uC77C\uCE58");
  const text = parts.join("");
  if (checksum(text) !== m.checksum) throw Error("\uC124\uC815 \uC804\uC1A1 \uBB34\uACB0\uC131 \uAC80\uC0AC \uC2E4\uD328");
  return text;
}

// components/SpyHUD.component.json
var SpyHUD_component_default = {
  kind: "component-studio-component",
  schema: 1,
  component: {
    id: "cs_spyhud_field_link",
    name: "SpyHUD \xB7 FIELD LINK",
    tag: "SpyHUD",
    description: "\uBCF4\uC874\uB41C SpyHUD JSX \uAE30\uBC18. situation\u2192wadeThought \uBC0F \uB450 \uD45C\uC81C \uBCC0\uACBD. \uCD5C\uC2E0 \uC6D0\uBCF8 \uC804\uBB38 \uB300\uC870\uB294 \uBBF8\uAC80\uC99D.",
    tags: [
      "\uC0C1\uD0DC\uCC3D",
      "\uC2A4\uD30C\uC774",
      "\uC608\uC81C"
    ],
    folder: "\uC608\uC81C",
    enabled: false,
    favorite: true,
    order: 0,
    format: "jsx",
    source: `function SpyHUD({
  turn = "1",
  mission = "\u{1F54A}\uFE0F",
  status = "\u26AA\uFE0F",
  sceneTime = "",
  wadeTimeZone = "",
  userTimeZone = "",
  wadeLocation = "",
  userLocation = "",
  wadeWeather = "",
  userWeather = "",
  userName = "\uC720\uC800",
  userOutfit = "",
  userPose = "",
  wadeOutfit = "",
  wadePose = "",
  wadeThought = "",
  operationName = "",
  objective = "",
  cover = "",
  comms = "",
  exfil = "",
  vitals = "",
  timeLimit = "",
  gear = "",
  latestIntel = "",
  analysisTitle = "",
  analysisDetails = "",
  intelTitle = "",
  intelDetails = "",
  defaultMissionOpen = false,
  defaultPeopleOpen = false
}) {
  const [missionOpen, setMissionOpen] = useState(defaultMissionOpen === true || defaultMissionOpen === "true");
  const [peopleOpen, setPeopleOpen] = useState(defaultPeopleOpen === true || defaultPeopleOpen === "true");
  const clean = (value) => value === null || value === undefined ? "" : String(value).trim();
  const known = (value) => clean(value) || "\uBBF8\uD655\uC778";
  const isMission = clean(mission).includes("\u{1F52B}");
  const hasAnalysis = Boolean(clean(analysisTitle) || clean(analysisDetails));
  const hasIntel = Boolean(clean(intelTitle) || clean(intelDetails));
  const colors = {
    bg: "#141918", panel: "#1b2220", raised: "#202924",
    text: "#e4e9e3", secondary: "#afbdb1", green: "#a3bd9e", line: "#354039"
  };
  const mono = "ui-monospace, SFMono-Regular, Consolas, monospace";
  const wrap = { minWidth: 0, overflowWrap: "anywhere", whiteSpace: "pre-wrap" };
  const thinRule = "1px solid " + colors.line;

  // \uC791\uD488 \uC18D \uB3D9\uC77C\uD55C \uC21C\uAC04\uC744 \uB450 \uC9C0\uC5ED\uC758 \uD604\uC9C0 \uC2DC\uAC01\uC73C\uB85C \uBCC0\uD658\uD569\uB2C8\uB2E4.
  // \uC2DC\uAC04\uB300 \uC5C6\uB294 \uB0A0\uC9DC\uB97C \uAE30\uAE30 \uC2DC\uAC04\uB300\uB85C \uD574\uC11D\uD558\uAC70\uB098 \uC2E4\uC81C \uD604\uC7AC \uC2DC\uAC01\uC744 \uC0AC\uC6A9\uD558\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4.
  const localTime = (zoneValue) => {
    const stamp = clean(sceneTime);
    const zone = clean(zoneValue);
    const missing = { time: "--:--", date: "\uB0A0\uC9DC \uBBF8\uD655\uC778", zone: "" };
    if (!/^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}(?::\\d{2}(?:\\.\\d+)?)?(?:Z|[+-]\\d{2}:\\d{2})$/i.test(stamp)) {
      return { ...missing, zone: "\uAE30\uC900 \uC2DC\uAC01 \uBBF8\uD655\uC778" };
    }
    if (!zone) return { ...missing, zone: "\uC2DC\uAC04\uB300 \uBBF8\uD655\uC778" };
    try {
      const instant = new Date(stamp);
      if (!Number.isFinite(instant.getTime())) return { ...missing, zone: "\uAE30\uC900 \uC2DC\uAC01 \uD655\uC778 \uD544\uC694" };
      const formatter = new Intl.DateTimeFormat("en-GB", {
        timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit",
        weekday: "short", hour: "2-digit", minute: "2-digit",
        hourCycle: "h23", timeZoneName: "shortOffset"
      });
      const parts = {};
      formatter.formatToParts(instant).forEach((part) => { parts[part.type] = part.value; });
      const weekdays = { Mon: "\uC6D4\uC694\uC77C", Tue: "\uD654\uC694\uC77C", Wed: "\uC218\uC694\uC77C", Thu: "\uBAA9\uC694\uC77C", Fri: "\uAE08\uC694\uC77C", Sat: "\uD1A0\uC694\uC77C", Sun: "\uC77C\uC694\uC77C" };
      return {
        time: parts.hour + ":" + parts.minute,
        date: parts.year + "." + parts.month + "." + parts.day + " \xB7 " + (weekdays[parts.weekday] || parts.weekday),
        zone: (parts.timeZoneName || zone).replace("GMT", "UTC")
      };
    } catch (error) {
      return { ...missing, zone: "\uC2DC\uAC04\uB300 \uD655\uC778 \uD544\uC694" };
    }
  };

  const locations = [
    { key: "wade", name: "\uC6E8\uC774\uB4DC", place: wadeLocation, weather: wadeWeather, clock: localTime(wadeTimeZone) },
    { key: "user", name: clean(userName) || "\uC720\uC800", place: userLocation, weather: userWeather, clock: localTime(userTimeZone) }
  ];
  const people = [
    { key: "user", name: clean(userName) || "\uC720\uC800", label: "USER", outfit: userOutfit, pose: userPose },
    { key: "wade", name: "\uC6E8\uC774\uB4DC \uAE00\uB85C\uBC84", label: "WADE GLOVER", outfit: wadeOutfit, pose: wadePose }
  ];
  const missionRows = [
    ["OBJECTIVE", objective], ["COVER", cover], ["COMMS", comms],
    ["EXFIL", exfil], ["VITALS", vitals],
    ...(clean(timeLimit) ? [["TIME LIMIT", timeLimit]] : []),
    ["GEAR", gear], ["LATEST INTEL", latestIntel]
  ];
  const requests = [
    { key: "analysis", emoji: "\u{1F50D}", label: "ANALYSIS NEEDED", active: hasAnalysis, title: analysisTitle, details: analysisDetails },
    { key: "intel", emoji: "\u{1F310}", label: "INTEL REQUEST", active: hasIntel, title: intelTitle, details: intelDetails }
  ];
  const disclosureStyle = {
    boxSizing: "border-box", width: "100%", minHeight: 46, display: "flex",
    alignItems: "center", justifyContent: "space-between", gap: 14,
    padding: "12px 18px", border: 0, borderTop: thinRule,
    background: colors.panel, color: colors.text, fontFamily: "inherit",
    fontSize: 12, lineHeight: 1.6, textAlign: "left"
  };

  return (
    <section aria-label="\uC2A4\uD30C\uC774 \uC2A4\uB9B4\uB7EC \uC0C1\uD0DC\uCC3D" style={{
      boxSizing: "border-box", width: "100%", maxWidth: 600, minWidth: 0,
      margin: "12px auto", border: thinRule, borderRadius: 8, overflow: "hidden",
      background: colors.bg, color: colors.text, colorScheme: "dark",
      fontFamily: "'Noto Sans KR', 'Apple SD Gothic Neo', sans-serif", fontSize: 14, lineHeight: 1.6
    }}>
      <div style={{ padding: "16px 18px 13px", display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "10px 14px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, color: colors.green, fontFamily: mono, fontSize: 12, letterSpacing: "0.12em" }}>
          <Radio size={17} aria-hidden="true" />FIELD LINK
        </div>
        <div style={{ color: colors.secondary, fontFamily: mono, fontSize: 11, letterSpacing: "0.06em", whiteSpace: "nowrap" }}>
          TURN <span style={{ color: colors.text, fontSize: 13, marginLeft: 5, fontVariantNumeric: "tabular-nums" }}>{clean(turn).replace(/^#|^T/i, "").padStart(2, "0")}</span>
        </div>
      </div>

      <div style={{ display: "flex", justifyContent: "flex-end", flexWrap: "wrap", gap: 8, padding: "0 18px 14px" }}>
        <span aria-label={isMission ? "\uC784\uBB34 \uC9C4\uD589 \uC911" : "\uBE44\uC784\uBB34"} style={{ boxSizing: "border-box", minHeight: 32, padding: "3px 10px", background: colors.panel, border: thinRule, borderRadius: 5, fontSize: 15 }}>{isMission ? "\u{1F52B}" : "\u{1F54A}\uFE0F"}</span>
        <span aria-label={"\uD604\uC7AC \uC0C1\uD0DC " + (clean(status) || "\u26AA\uFE0F")} style={{ ...wrap, boxSizing: "border-box", maxWidth: "100%", minHeight: 32, padding: "3px 10px", background: colors.panel, border: thinRule, borderRadius: 5, fontSize: 15 }}>{clean(status) || "\u26AA\uFE0F"}</span>
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 1, borderTop: thinRule, background: colors.line }}>
        {locations.map((person) => (
          <section key={person.key} aria-label={person.name + " \uD604\uC9C0 \uC815\uBCF4"} style={{ boxSizing: "border-box", flex: "1 1 260px", minWidth: 0, padding: "16px 18px 18px", background: colors.panel }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
              <div style={{ ...wrap, flex: "1 1 0" }}>
                <div style={{ display: "flex", alignItems: "flex-start", gap: 7, color: colors.green, fontSize: 12, marginBottom: 4 }}>
                  {person.key === "wade" ? <MapPin size={14} aria-hidden="true" style={{ flexShrink: 0, marginTop: 3 }} /> : <Headphones size={14} aria-hidden="true" style={{ flexShrink: 0, marginTop: 3 }} />}
                  <span style={wrap}>{person.name}</span>
                </div>
                <div style={{ ...wrap, fontSize: 13 }}>{known(person.place)}</div>
                <div style={{ ...wrap, marginTop: 8, fontSize: 12, color: colors.secondary }}>{known(person.weather)}</div>
              </div>
              <div style={{ flex: "0 1 auto", minWidth: 0, textAlign: "right" }}>
                <div style={{ fontFamily: mono, fontSize: 25, lineHeight: 1.2, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{person.clock.time}</div>
                <div style={{ color: colors.secondary, fontSize: 12, marginTop: 5, fontVariantNumeric: "tabular-nums", overflowWrap: "anywhere" }}>{person.clock.date}</div>
                <div style={{ color: colors.secondary, fontFamily: mono, fontSize: 11, marginTop: 6, overflowWrap: "anywhere" }}>{person.clock.zone}</div>
              </div>
            </div>
          </section>
        ))}
      </div>

      {isMission && (
        <div>
          <button type="button" aria-expanded={missionOpen} onClick={() => setMissionOpen(!missionOpen)} style={disclosureStyle}>
            <span style={{ ...wrap, display: "flex", flexWrap: "wrap", alignItems: "center", gap: "5px 9px" }}>
              <span>\uC784\uBB34 \uC815\uBCF4</span>
              {clean(operationName) && <span style={{ ...wrap, color: colors.secondary, fontFamily: mono, fontSize: 11 }}>{clean(operationName)}</span>}
              {!missionOpen && (hasAnalysis || hasIntel) && <span aria-label="\uC9C4\uD589 \uC911\uC778 \uC694\uCCAD" style={{ fontSize: 12 }}>{hasAnalysis ? "\u{1F50D}" : ""}{hasIntel ? "\u{1F310}" : ""}</span>}
            </span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 5, color: colors.secondary, fontSize: 11, flexShrink: 0 }}>
              {missionOpen ? "\uC811\uAE30" : "\uD3BC\uCE58\uAE30"}<ChevronDown size={14} aria-hidden="true" style={{ transform: missionOpen ? "rotate(180deg)" : "none" }} />
            </span>
          </button>

          {missionOpen && (
            <div style={{ padding: "17px 18px 20px" }}>
              <div style={{ ...wrap, color: colors.green, fontFamily: mono, fontSize: 12, letterSpacing: "0.05em", marginBottom: 14 }}>OPERATION / {known(operationName)}</div>
              <dl style={{ display: "grid", gridTemplateColumns: "84px minmax(0, 1fr)", gap: "12px 10px", margin: 0 }}>
                {missionRows.map(([label, value]) => (
                  <div key={label} style={{ display: "contents" }}>
                    <dt style={{ margin: 0, color: colors.secondary, fontFamily: mono, fontSize: 11, paddingTop: 2, overflowWrap: "anywhere" }}>{label}</dt>
                    <dd style={{ ...wrap, margin: 0, fontSize: 13, ...(label === "TIME LIMIT" ? { fontFamily: mono, fontVariantNumeric: "tabular-nums" } : {}) }}>{known(value)}</dd>
                  </div>
                ))}
              </dl>

              <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 18, paddingTop: 17, borderTop: thinRule }}>
                {requests.map((request) => (
                  <section key={request.key} aria-label={request.label + (request.active ? ": \uC694\uCCAD \uC788\uC74C" : ": \uC694\uCCAD \uC5C6\uC74C")} style={{ boxSizing: "border-box", flex: "1 1 200px", minWidth: 0, minHeight: 66, padding: 12, border: thinRule, borderRadius: 5, background: request.active ? colors.raised : colors.panel }}>
                    <div style={{ display: "flex", alignItems: "flex-start", gap: 7, marginBottom: request.active ? 8 : 0 }}>
                      <span aria-hidden="true" style={{ fontSize: 16, flexShrink: 0 }}>{request.emoji}</span>
                      <span style={{ ...wrap, paddingTop: 3, color: colors.green, fontFamily: mono, fontSize: 11, lineHeight: 1.5, letterSpacing: "0.035em" }}>{request.label}</span>
                    </div>
                    {clean(request.title) && <div style={{ ...wrap, color: colors.text, fontSize: 13, fontWeight: 500, marginBottom: clean(request.details) ? 5 : 0 }}>{clean(request.title)}</div>}
                    {clean(request.details) && <p style={{ ...wrap, margin: 0, color: colors.secondary, fontSize: 12 }}>{clean(request.details)}</p>}
                  </section>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <button type="button" aria-expanded={peopleOpen} onClick={() => setPeopleOpen(!peopleOpen)} style={disclosureStyle}>
        <span>\uC778\uBB3C\uACFC \uC18D\uB9C8\uC74C</span>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 5, color: colors.secondary, fontSize: 11, flexShrink: 0 }}>
          {peopleOpen ? "\uC811\uAE30" : "\uD3BC\uCE58\uAE30"}<ChevronDown size={14} aria-hidden="true" style={{ transform: peopleOpen ? "rotate(180deg)" : "none" }} />
        </span>
      </button>
      {peopleOpen && (
        <div style={{ padding: "0 18px 18px" }}>
          {people.map((person, index) => (
            <div key={person.key} style={{ padding: "16px 0", borderTop: index ? thinRule : "none" }}>
              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: "6px 9px", marginBottom: 9 }}>
                <span style={{ ...wrap, fontSize: 14, fontWeight: 500 }}>{person.name}</span>
                <span style={{ color: colors.secondary, fontFamily: mono, fontSize: 11, letterSpacing: "0.05em" }}>{person.label}</span>
              </div>
              <dl style={{ display: "grid", gridTemplateColumns: "30px minmax(0, 1fr)", gap: "7px 10px", margin: 0 }}>
                <dt style={{ margin: 0, paddingTop: 2, color: colors.green, fontSize: 11 }}>\uBCF5\uC7A5</dt><dd style={{ ...wrap, margin: 0, fontSize: 13 }}>{known(person.outfit)}</dd>
                <dt style={{ margin: 0, paddingTop: 2, color: colors.green, fontSize: 11 }}>\uC790\uC138</dt><dd style={{ ...wrap, margin: 0, fontSize: 13 }}>{known(person.pose)}</dd>
              </dl>
            </div>
          ))}
          <div style={{ borderTop: thinRule, paddingTop: 14 }}>
            <div style={{ color: colors.green, fontSize: 11, marginBottom: 7 }}>\uC6E8\uC774\uB4DC\uC758 \uC18D\uB9C8\uC74C</div>
            <p style={{ ...wrap, margin: 0, borderLeft: "2px solid " + colors.green, paddingLeft: 11, fontSize: 13 }}>{known(wadeThought)}</p>
          </div>
        </div>
      )}
    </section>
  );
}
`,
    css: "",
    originalSource: `function SpyHUD({
  turn = "1",
  mission = "\u{1F54A}\uFE0F",
  status = "\u26AA\uFE0F",
  sceneTime = "",
  wadeTimeZone = "",
  userTimeZone = "",
  wadeLocation = "",
  userLocation = "",
  wadeWeather = "",
  userWeather = "",
  userName = "\uC720\uC800",
  userOutfit = "",
  userPose = "",
  wadeOutfit = "",
  wadePose = "",
  situation = "",
  operationName = "",
  objective = "",
  cover = "",
  comms = "",
  exfil = "",
  vitals = "",
  timeLimit = "",
  gear = "",
  latestIntel = "",
  analysisTitle = "",
  analysisDetails = "",
  intelTitle = "",
  intelDetails = "",
  defaultMissionOpen = false,
  defaultPeopleOpen = false
}) {
  const [missionOpen, setMissionOpen] = useState(defaultMissionOpen === true || defaultMissionOpen === "true");
  const [peopleOpen, setPeopleOpen] = useState(defaultPeopleOpen === true || defaultPeopleOpen === "true");
  const clean = (value) => value === null || value === undefined ? "" : String(value).trim();
  const known = (value) => clean(value) || "\uBBF8\uD655\uC778";
  const isMission = clean(mission).includes("\u{1F52B}");
  const hasAnalysis = Boolean(clean(analysisTitle) || clean(analysisDetails));
  const hasIntel = Boolean(clean(intelTitle) || clean(intelDetails));
  const colors = {
    bg: "#141918", panel: "#1b2220", raised: "#202924",
    text: "#e4e9e3", secondary: "#afbdb1", green: "#a3bd9e", line: "#354039"
  };
  const mono = "ui-monospace, SFMono-Regular, Consolas, monospace";
  const wrap = { minWidth: 0, overflowWrap: "anywhere", whiteSpace: "pre-wrap" };
  const thinRule = "1px solid " + colors.line;

  // \uC791\uD488 \uC18D \uB3D9\uC77C\uD55C \uC21C\uAC04\uC744 \uB450 \uC9C0\uC5ED\uC758 \uD604\uC9C0 \uC2DC\uAC01\uC73C\uB85C \uBCC0\uD658\uD569\uB2C8\uB2E4.
  // \uC2DC\uAC04\uB300 \uC5C6\uB294 \uB0A0\uC9DC\uB97C \uAE30\uAE30 \uC2DC\uAC04\uB300\uB85C \uD574\uC11D\uD558\uAC70\uB098 \uC2E4\uC81C \uD604\uC7AC \uC2DC\uAC01\uC744 \uC0AC\uC6A9\uD558\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4.
  const localTime = (zoneValue) => {
    const stamp = clean(sceneTime);
    const zone = clean(zoneValue);
    const missing = { time: "--:--", date: "\uB0A0\uC9DC \uBBF8\uD655\uC778", zone: "" };
    if (!/^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}(?::\\d{2}(?:\\.\\d+)?)?(?:Z|[+-]\\d{2}:\\d{2})$/i.test(stamp)) {
      return { ...missing, zone: "\uAE30\uC900 \uC2DC\uAC01 \uBBF8\uD655\uC778" };
    }
    if (!zone) return { ...missing, zone: "\uC2DC\uAC04\uB300 \uBBF8\uD655\uC778" };
    try {
      const instant = new Date(stamp);
      if (!Number.isFinite(instant.getTime())) return { ...missing, zone: "\uAE30\uC900 \uC2DC\uAC01 \uD655\uC778 \uD544\uC694" };
      const formatter = new Intl.DateTimeFormat("en-GB", {
        timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit",
        weekday: "short", hour: "2-digit", minute: "2-digit",
        hourCycle: "h23", timeZoneName: "shortOffset"
      });
      const parts = {};
      formatter.formatToParts(instant).forEach((part) => { parts[part.type] = part.value; });
      const weekdays = { Mon: "\uC6D4\uC694\uC77C", Tue: "\uD654\uC694\uC77C", Wed: "\uC218\uC694\uC77C", Thu: "\uBAA9\uC694\uC77C", Fri: "\uAE08\uC694\uC77C", Sat: "\uD1A0\uC694\uC77C", Sun: "\uC77C\uC694\uC77C" };
      return {
        time: parts.hour + ":" + parts.minute,
        date: parts.year + "." + parts.month + "." + parts.day + " \xB7 " + (weekdays[parts.weekday] || parts.weekday),
        zone: (parts.timeZoneName || zone).replace("GMT", "UTC")
      };
    } catch (error) {
      return { ...missing, zone: "\uC2DC\uAC04\uB300 \uD655\uC778 \uD544\uC694" };
    }
  };

  const locations = [
    { key: "wade", name: "\uC6E8\uC774\uB4DC", place: wadeLocation, weather: wadeWeather, clock: localTime(wadeTimeZone) },
    { key: "user", name: clean(userName) || "\uC720\uC800", place: userLocation, weather: userWeather, clock: localTime(userTimeZone) }
  ];
  const people = [
    { key: "user", name: clean(userName) || "\uC720\uC800", label: "USER", outfit: userOutfit, pose: userPose },
    { key: "wade", name: "\uC6E8\uC774\uB4DC \uAE00\uB85C\uBC84", label: "WADE GLOVER", outfit: wadeOutfit, pose: wadePose }
  ];
  const missionRows = [
    ["OBJECTIVE", objective], ["COVER", cover], ["COMMS", comms],
    ["EXFIL", exfil], ["VITALS", vitals],
    ...(clean(timeLimit) ? [["TIME LIMIT", timeLimit]] : []),
    ["GEAR", gear], ["LATEST INTEL", latestIntel]
  ];
  const requests = [
    { key: "analysis", emoji: "\u{1F50D}", label: "ANALYSIS NEEDED", active: hasAnalysis, title: analysisTitle, details: analysisDetails },
    { key: "intel", emoji: "\u{1F310}", label: "INTEL REQUEST", active: hasIntel, title: intelTitle, details: intelDetails }
  ];
  const disclosureStyle = {
    boxSizing: "border-box", width: "100%", minHeight: 46, display: "flex",
    alignItems: "center", justifyContent: "space-between", gap: 14,
    padding: "12px 18px", border: 0, borderTop: thinRule,
    background: colors.panel, color: colors.text, fontFamily: "inherit",
    fontSize: 12, lineHeight: 1.6, textAlign: "left"
  };

  return (
    <section aria-label="\uC2A4\uD30C\uC774 \uC2A4\uB9B4\uB7EC \uC0C1\uD0DC\uCC3D" style={{
      boxSizing: "border-box", width: "100%", maxWidth: 600, minWidth: 0,
      margin: "12px auto", border: thinRule, borderRadius: 8, overflow: "hidden",
      background: colors.bg, color: colors.text, colorScheme: "dark",
      fontFamily: "'Noto Sans KR', 'Apple SD Gothic Neo', sans-serif", fontSize: 14, lineHeight: 1.6
    }}>
      <div style={{ padding: "16px 18px 13px", display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "10px 14px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, color: colors.green, fontFamily: mono, fontSize: 12, letterSpacing: "0.12em" }}>
          <Radio size={17} aria-hidden="true" />FIELD LINK
        </div>
        <div style={{ color: colors.secondary, fontFamily: mono, fontSize: 11, letterSpacing: "0.06em", whiteSpace: "nowrap" }}>
          TURN <span style={{ color: colors.text, fontSize: 13, marginLeft: 5, fontVariantNumeric: "tabular-nums" }}>{clean(turn).replace(/^#|^T/i, "").padStart(2, "0")}</span>
        </div>
      </div>

      <div style={{ display: "flex", justifyContent: "flex-end", flexWrap: "wrap", gap: 8, padding: "0 18px 14px" }}>
        <span aria-label={isMission ? "\uC784\uBB34 \uC9C4\uD589 \uC911" : "\uBE44\uC784\uBB34"} style={{ boxSizing: "border-box", minHeight: 32, padding: "3px 10px", background: colors.panel, border: thinRule, borderRadius: 5, fontSize: 15 }}>{isMission ? "\u{1F52B}" : "\u{1F54A}\uFE0F"}</span>
        <span aria-label={"\uD604\uC7AC \uC0C1\uD0DC " + (clean(status) || "\u26AA\uFE0F")} style={{ ...wrap, boxSizing: "border-box", maxWidth: "100%", minHeight: 32, padding: "3px 10px", background: colors.panel, border: thinRule, borderRadius: 5, fontSize: 15 }}>{clean(status) || "\u26AA\uFE0F"}</span>
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 1, borderTop: thinRule, background: colors.line }}>
        {locations.map((person) => (
          <section key={person.key} aria-label={person.name + " \uD604\uC9C0 \uC815\uBCF4"} style={{ boxSizing: "border-box", flex: "1 1 260px", minWidth: 0, padding: "16px 18px 18px", background: colors.panel }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
              <div style={{ ...wrap, flex: "1 1 0" }}>
                <div style={{ display: "flex", alignItems: "flex-start", gap: 7, color: colors.green, fontSize: 12, marginBottom: 4 }}>
                  {person.key === "wade" ? <MapPin size={14} aria-hidden="true" style={{ flexShrink: 0, marginTop: 3 }} /> : <Headphones size={14} aria-hidden="true" style={{ flexShrink: 0, marginTop: 3 }} />}
                  <span style={wrap}>{person.name}</span>
                </div>
                <div style={{ ...wrap, fontSize: 13 }}>{known(person.place)}</div>
                <div style={{ ...wrap, marginTop: 8, fontSize: 12, color: colors.secondary }}>{known(person.weather)}</div>
              </div>
              <div style={{ flex: "0 1 auto", minWidth: 0, textAlign: "right" }}>
                <div style={{ fontFamily: mono, fontSize: 25, lineHeight: 1.2, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{person.clock.time}</div>
                <div style={{ color: colors.secondary, fontSize: 12, marginTop: 5, fontVariantNumeric: "tabular-nums", overflowWrap: "anywhere" }}>{person.clock.date}</div>
                <div style={{ color: colors.secondary, fontFamily: mono, fontSize: 11, marginTop: 6, overflowWrap: "anywhere" }}>{person.clock.zone}</div>
              </div>
            </div>
          </section>
        ))}
      </div>

      {isMission && (
        <div>
          <button type="button" aria-expanded={missionOpen} onClick={() => setMissionOpen(!missionOpen)} style={disclosureStyle}>
            <span style={{ ...wrap, display: "flex", flexWrap: "wrap", alignItems: "center", gap: "5px 9px" }}>
              <span>\uC784\uBB34 \uC815\uBCF4</span>
              {clean(operationName) && <span style={{ ...wrap, color: colors.secondary, fontFamily: mono, fontSize: 11 }}>{clean(operationName)}</span>}
              {!missionOpen && (hasAnalysis || hasIntel) && <span aria-label="\uC9C4\uD589 \uC911\uC778 \uC694\uCCAD" style={{ fontSize: 12 }}>{hasAnalysis ? "\u{1F50D}" : ""}{hasIntel ? "\u{1F310}" : ""}</span>}
            </span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 5, color: colors.secondary, fontSize: 11, flexShrink: 0 }}>
              {missionOpen ? "\uC811\uAE30" : "\uD3BC\uCE58\uAE30"}<ChevronDown size={14} aria-hidden="true" style={{ transform: missionOpen ? "rotate(180deg)" : "none" }} />
            </span>
          </button>

          {missionOpen && (
            <div style={{ padding: "17px 18px 20px" }}>
              <div style={{ ...wrap, color: colors.green, fontFamily: mono, fontSize: 12, letterSpacing: "0.05em", marginBottom: 14 }}>OPERATION / {known(operationName)}</div>
              <dl style={{ display: "grid", gridTemplateColumns: "84px minmax(0, 1fr)", gap: "12px 10px", margin: 0 }}>
                {missionRows.map(([label, value]) => (
                  <div key={label} style={{ display: "contents" }}>
                    <dt style={{ margin: 0, color: colors.secondary, fontFamily: mono, fontSize: 11, paddingTop: 2, overflowWrap: "anywhere" }}>{label}</dt>
                    <dd style={{ ...wrap, margin: 0, fontSize: 13, ...(label === "TIME LIMIT" ? { fontFamily: mono, fontVariantNumeric: "tabular-nums" } : {}) }}>{known(value)}</dd>
                  </div>
                ))}
              </dl>

              <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 18, paddingTop: 17, borderTop: thinRule }}>
                {requests.map((request) => (
                  <section key={request.key} aria-label={request.label + (request.active ? ": \uC694\uCCAD \uC788\uC74C" : ": \uC694\uCCAD \uC5C6\uC74C")} style={{ boxSizing: "border-box", flex: "1 1 200px", minWidth: 0, minHeight: 66, padding: 12, border: thinRule, borderRadius: 5, background: request.active ? colors.raised : colors.panel }}>
                    <div style={{ display: "flex", alignItems: "flex-start", gap: 7, marginBottom: request.active ? 8 : 0 }}>
                      <span aria-hidden="true" style={{ fontSize: 16, flexShrink: 0 }}>{request.emoji}</span>
                      <span style={{ ...wrap, paddingTop: 3, color: colors.green, fontFamily: mono, fontSize: 11, lineHeight: 1.5, letterSpacing: "0.035em" }}>{request.label}</span>
                    </div>
                    {clean(request.title) && <div style={{ ...wrap, color: colors.text, fontSize: 13, fontWeight: 500, marginBottom: clean(request.details) ? 5 : 0 }}>{clean(request.title)}</div>}
                    {clean(request.details) && <p style={{ ...wrap, margin: 0, color: colors.secondary, fontSize: 12 }}>{clean(request.details)}</p>}
                  </section>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <button type="button" aria-expanded={peopleOpen} onClick={() => setPeopleOpen(!peopleOpen)} style={disclosureStyle}>
        <span>\uC778\uBB3C\uACFC \uD604\uC7AC \uC0C1\uD669</span>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 5, color: colors.secondary, fontSize: 11, flexShrink: 0 }}>
          {peopleOpen ? "\uC811\uAE30" : "\uD3BC\uCE58\uAE30"}<ChevronDown size={14} aria-hidden="true" style={{ transform: peopleOpen ? "rotate(180deg)" : "none" }} />
        </span>
      </button>
      {peopleOpen && (
        <div style={{ padding: "0 18px 18px" }}>
          {people.map((person, index) => (
            <div key={person.key} style={{ padding: "16px 0", borderTop: index ? thinRule : "none" }}>
              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: "6px 9px", marginBottom: 9 }}>
                <span style={{ ...wrap, fontSize: 14, fontWeight: 500 }}>{person.name}</span>
                <span style={{ color: colors.secondary, fontFamily: mono, fontSize: 11, letterSpacing: "0.05em" }}>{person.label}</span>
              </div>
              <dl style={{ display: "grid", gridTemplateColumns: "30px minmax(0, 1fr)", gap: "7px 10px", margin: 0 }}>
                <dt style={{ margin: 0, paddingTop: 2, color: colors.green, fontSize: 11 }}>\uBCF5\uC7A5</dt><dd style={{ ...wrap, margin: 0, fontSize: 13 }}>{known(person.outfit)}</dd>
                <dt style={{ margin: 0, paddingTop: 2, color: colors.green, fontSize: 11 }}>\uC790\uC138</dt><dd style={{ ...wrap, margin: 0, fontSize: 13 }}>{known(person.pose)}</dd>
              </dl>
            </div>
          ))}
          <div style={{ borderTop: thinRule, paddingTop: 14 }}>
            <div style={{ color: colors.green, fontSize: 11, marginBottom: 7 }}>\uD604\uC7AC \uC0C1\uD669</div>
            <p style={{ ...wrap, margin: 0, borderLeft: "2px solid " + colors.green, paddingLeft: 11, fontSize: 13 }}>{known(situation)}</p>
          </div>
        </div>
      )}
    </section>
  );
}
`,
    originalPrompt: "",
    entry: "SpyHUD",
    trusted: false,
    props: {
      turn: {
        type: "string",
        required: true
      },
      mission: {
        type: "string",
        required: true
      },
      status: {
        type: "string"
      },
      sceneTime: {
        type: "string"
      },
      wadeTimeZone: {
        type: "string"
      },
      userTimeZone: {
        type: "string"
      },
      wadeLocation: {
        type: "string"
      },
      userLocation: {
        type: "string"
      },
      wadeWeather: {
        type: "string"
      },
      userWeather: {
        type: "string"
      },
      userName: {
        type: "string"
      },
      userOutfit: {
        type: "string"
      },
      userPose: {
        type: "string"
      },
      wadeOutfit: {
        type: "string"
      },
      wadePose: {
        type: "string"
      },
      wadeThought: {
        type: "string"
      },
      operationName: {
        type: "string"
      },
      objective: {
        type: "string"
      },
      cover: {
        type: "string"
      },
      comms: {
        type: "string"
      },
      exfil: {
        type: "string"
      },
      vitals: {
        type: "string"
      },
      timeLimit: {
        type: "string"
      },
      gear: {
        type: "string"
      },
      latestIntel: {
        type: "string"
      },
      analysisTitle: {
        type: "string"
      },
      analysisDetails: {
        type: "string"
      },
      intelTitle: {
        type: "string"
      },
      intelDetails: {
        type: "string"
      },
      defaultMissionOpen: {
        type: "boolean"
      },
      defaultPeopleOpen: {
        type: "boolean"
      }
    },
    target: "assistant",
    scope: {
      mode: "chats",
      characters: [],
      chats: [],
      overrides: {}
    },
    condition: {},
    prompt: {
      text: '### \uC0C1\uD0DC\uCC3D \uCD9C\uB825\n-\uB9E4 \uC751\uB2F5 \uCD9C\uB825 \uC21C\uC11C:\uBCF8\uBB38\u2192\uCD5C\uD558\uB2E8 SpyHUD \uD638\uCD9C 1\uD68C\n-\uAE30\uC874 \uD14D\uC2A4\uD2B8 HUD\xB7Footer\xB7MISSION STATUS\xB7\uC694\uCCAD \uCF54\uB4DC\uBE14\uB85D \uCD9C\uB825 \uAE08\uC9C0,SpyHUD\uB85C \uD1B5\uD569\n-\uD638\uCD9C \uD0DC\uADF8\uB294 \uCF54\uB4DC\uBE14\uB85D \uBC16\uC5D0\uC11C \uD55C \uC904\uB85C \uCD9C\uB825\n-\uD638\uCD9C \uC55E\uB4A4\uC5D0 \uC81C\uBAA9\xB7\uC124\uBA85\xB7\uC0AC\uC6A9 \uC548\uB0B4 \uCD9C\uB825 \uAE08\uC9C0\n-SpyHUD \uD638\uCD9C \uB4A4 \uCD94\uAC00 \uBB38\uC7A5 \uCD9C\uB825 \uAE08\uC9C0\n-\uC0C1\uD0DC\uCC3D \uC18D\uC131\uAC12\uC740 \uD55C\uAD6D\uC5B4 \uC0AC\uC6A9,\uC601\uBB38 \uACE0\uC720\uBA85\uC0AC\xB7\uC2DD\uBCC4\uC790\xB7\uC2DC\uAC04 \uD615\uC2DD\xB7\uC774\uBAA8\uC9C0 \uC81C\uC678\n-\uC0C1\uD0DC\uCC3D \uC18D\uC131\uAC12\uC5D0\uB294 \uBCF8\uBB38\uC758 \uC601\uBB38 \uB300\uC0AC\xB7\uD55C\uAD6D\uC5B4 \uBC88\uC5ED \uD615\uC2DD \uC801\uC6A9 \uAE08\uC9C0\n\n### \uD638\uCD9C \uADDC\uCE59\n-\uCEF4\uD3EC\uB10C\uD2B8\uBA85:SpyHUD\n-\uC544\uB798 \uC18D\uC131\uC744 \uB9E4 \uC751\uB2F5 \uC804\uB2EC: turn, mission, status, sceneTime, wadeTimeZone, userTimeZone, wadeLocation, userLocation, wadeWeather, userWeather, userName, userOutfit, userPose, wadeOutfit, wadePose, wadeThought, operationName, objective, cover, comms, exfil, vitals, timeLimit, gear, latestIntel, analysisTitle, analysisDetails, intelTitle, intelDetails\n-sceneTime: \uC2DC\uAC04\uB300 \uC624\uD504\uC14B\uC774 \uD3EC\uD568\uB41C ISO 8601 \uAE30\uC900 \uC2DC\uAC01\n-wadeTimeZone, userTimeZone: IANA \uC2DC\uAC04\uB300 \uC774\uB984\n-\uC18D\uC131\uC740 \uD070\uB530\uC634\uD45C\uB85C \uAC10\uC2F8\uACE0 \uAC12 \uC548\uC758 \uD070\uB530\uC634\uD45C\uB294 &quot;\uB85C \uD45C\uAE30\n-\uD638\uCD9C \uAD6C\uC870: <SpyHUD turn="1" mission="\u{1F52B}" status="\u26AA\uFE0F" sceneTime="2026-03-16T01:15:00Z" wadeTimeZone="Europe/Berlin" userTimeZone="America/New_York" />',
      enabled: false,
      position: "end"
    },
    preview: '<SpyHUD turn="1" mission="\u{1F52B}" status="\u26AA\uFE0F" sceneTime="2026-03-16T01:15:00Z" wadeTimeZone="Europe/Berlin" userTimeZone="America/New_York" wadeLocation="\uBCA0\uB97C\uB9B0 \xB7 \uC138\uC774\uD504\uD558\uC6B0\uC2A4" userLocation="\uBC84\uC9C0\uB2C8\uC544 \xB7 \uB7AD\uAE00\uB9AC \uBCF8\uBD80" wadeWeather="\u{1F319} \u{1F327}\uFE0F \uBE44" userWeather="\u{1F319} \u2601\uFE0F \uD750\uB9BC" userName="\uC720\uC800" userOutfit="\uC154\uCE20 \xB7 \uC2AC\uB799\uC2A4 \xB7 \uD5E4\uB4DC\uC14B" userPose="\uC791\uC804\uC2E4 \uBAA8\uB2C8\uD130 \uC55E\uC5D0 \uC549\uC544 \uC788\uC74C" wadeOutfit="\uD68C\uC0C9 \uC815\uBE44\uBCF5 \xB7 \uC791\uC5C5\uC6A9 \uC7A5\uAC11" wadePose="\uCC3D\uAC00 \uC606 \uBCBD\uC5D0 \uB4F1\uC744 \uAE30\uB300\uACE0 \uD1B5\uC2E0 \uC911" wadeThought="\uC811\uC120 \uC2DC\uAC01\uBD80\uD130 \uB2E4\uC2DC \uD655\uC778\uD574\uC57C\uACA0\uAD70. \uC9C0\uBD80 \uB188\uB4E4 \uB9D0\uB9CC \uBBFF\uC5C8\uB2E4\uAC04 \uB610 \uAF2C\uC774\uACA0\uC5B4." operationName="NIGHT GLASS" objective="\uC811\uC120 \uC7A5\uC18C \uD655\uC778 \uBC0F \uC790\uB8CC \uD68C\uC218" cover="\uC2DC\uC124 \uC815\uBE44 \uAE30\uC0AC" comms="\uC5F0\uACB0 \uC720\uC9C0 \xB7 \uAC04\uD5D0\uC801 \uC7A1\uC74C" exfil="\uCCA0\uC218 \uC9C0\uC810 \uD655\uBCF4 \xB7 \uD604\uC7AC \uBCC0\uB3D9 \uC5C6\uC74C" vitals="\uC67C\uD314 \uCC30\uACFC\uC0C1 \xB7 \uD589\uB3D9 \uAC00\uB2A5" timeLimit="00:18:40" gear="Glock 19 \xB7 \uD0C4\uC57D 12/15 \xB7 \uC608\uBE44 \uD0C4\uCC3D 2 \xB7 \uC704\uC131\uC804\uD654 \xB7 \uC751\uAE09 \uD0A4\uD2B8" latestIntel="\uC811\uC120 \uC0C1\uB300\uC758 \uB3C4\uCC29 \uC2DC\uAC01\uC774 \uBCC0\uACBD\uB428" analysisTitle="\uAC10\uC2DC \uC601\uC0C1 \uC18D \uC778\uBB3C \uB300\uC870" analysisDetails="\uD604\uC7A5 \uC601\uC0C1\uB9CC\uC73C\uB85C \uC2E0\uC6D0 \uD655\uC778\uC774 \uC5B4\uB824\uC6C0. \uBCF8\uBD80 \uBCF4\uC720 \uAE30\uB85D\uACFC \uB300\uC870 \uD544\uC694." intelTitle="" intelDetails="" />',
    assets: {},
    createdAt: "2026-12-14T00:00:00Z",
    updatedAt: "2026-12-14T00:00:00Z"
  }
};

// src/backend.ts
var configFile = "component-studio-v1.json";
var configs = /* @__PURE__ */ new Map();
var queues = /* @__PURE__ */ new Map();
var logs = /* @__PURE__ */ new Map();
function record(userId, level, stage, message, details) {
  const key = userId || "unknown", entries = logs.get(key) ?? [];
  const entry = { at: (/* @__PURE__ */ new Date()).toISOString(), level, stage, message, details };
  const previous = entries.at(-1);
  if (previous?.stage === stage && previous?.message === message && JSON.stringify(previous.details) === JSON.stringify(details)) return;
  entries.push(entry);
  logs.set(key, entries.slice(-100));
}
var initial = () => ({ ...emptyConfig(), components: [structuredClone(SpyHUD_component_default.component)] });
async function load(userId) {
  const key = userId || "owner";
  if (userId && configs.has(key)) return configs.get(key);
  if (!userId) throw Error("\uC0AC\uC6A9\uC790 \uC2DD\uBCC4 \uC815\uBCF4\uAC00 \uC5C6\uC2B5\uB2C8\uB2E4.");
  const value = await spindle.userStorage.exists(configFile, userId) ? JSON.parse(await spindle.userStorage.read(configFile, userId)) : initial();
  const cfg = validateConfig(value);
  if (userId) configs.set(key, cfg);
  return cfg;
}
function hex(s) {
  return Array.from(new TextEncoder().encode(s), (b) => b.toString(16).padStart(2, "0")).join("");
}
async function characterFor(chatId, userId) {
  if (!chatId) return null;
  const chat = await spindle.chats.get(chatId, userId);
  return chat?.character_id ?? null;
}
async function displayBody(ctx) {
  if (ctx.origin !== "render" || typeof ctx.content !== "string" || ctx.extra?.role === "system") return;
  record(ctx.userId, "\uC815\uBCF4", ctx.diagnosticProbe ? "\uC9C4\uB2E8 \uC7AC\uC2E4\uD589" : "\uC11C\uBC84 render", ctx.diagnosticProbe ? "\uC800\uC7A5 \uC6D0\uBB38\uC758 \uCC98\uB9AC\uAE30\uB97C \uC218\uB3D9 \uC7AC\uC2E4\uD589\uD588\uC2B5\uB2C8\uB2E4." : "\uBCF8\uCCB4\uAC00 \uB4F1\uB85D\uB41C \uD45C\uC2DC \uCC98\uB9AC\uAE30\uB97C \uD638\uCD9C\uD588\uC2B5\uB2C8\uB2E4.", { chatId: ctx.chatId, messageId: ctx.messageId, origin: ctx.origin, isUser: ctx.isUser, role: ctx.extra?.role, userIdPresent: !!ctx.userId, length: ctx.content.length });
  if (!ctx.content.includes("<")) return;
  const cfg = await load(ctx.userId);
  if (!cfg.enabled) {
    record(ctx.userId, "\uC815\uBCF4", "\uC801\uC6A9 \uBC94\uC704", "\uC804\uCCB4 \uBE44\uD65C\uC131\uD654");
    return;
  }
  const charId = await characterFor(ctx.chatId, ctx.userId);
  const components = cfg.components.filter((c) => applicable(c, cfg, ctx.chatId, charId) && (c.target === "both" || c.target === (ctx.isUser ? "user" : "assistant")));
  const calls = parseCalls(ctx.content, components.map((c) => c.tag));
  record(ctx.userId, "\uC815\uBCF4", "\uC801\uC6A9 \uBC94\uC704", "\uCC44\uD305\xB7\uCE90\uB9AD\uD130 \uC5F0\uACB0 \uD310\uC815", { chatId: ctx.chatId, characterId: charId, revision: cfg.revision, matched: components.map((c) => c.tag), registered: cfg.components.map((c) => ({ tag: c.tag, enabled: c.enabled, target: c.target, applies: applicable(c, cfg, ctx.chatId, charId) })), calls: calls.length });
  let content = ctx.content, changed = false;
  for (const call of calls.reverse()) {
    const c = components.find((c2) => c2.tag.toLowerCase() === call.tag.toLowerCase());
    if (call.error) {
      record(ctx.userId, "\uC624\uB958", "\uD638\uCD9C \uD30C\uC2F1", call.error, { tag: c.tag, messageId: ctx.messageId });
      continue;
    }
    if (!Object.entries(c.condition).every(([k, v]) => call.attrs[k] === v)) {
      record(ctx.userId, "\uC815\uBCF4", "\uC18D\uC131 \uC870\uAC74", "\uD65C\uC131\uD654 \uC870\uAC74\uC774 \uC77C\uCE58\uD558\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4.", { tag: c.tag });
      continue;
    }
    try {
      typedProps(c, call.attrs);
    } catch (e) {
      record(ctx.userId, "\uC624\uB958", "\uC18D\uC131 \uAC80\uC0AC", e.message, { tag: c.tag });
      continue;
    }
    const packet = hex(JSON.stringify({ id: c.id, chatId: ctx.chatId, characterId: charId, messageId: ctx.messageId, attrs: call.attrs, call: call.full, revision: cfg.revision }));
    const html = `<div data-no-island data-component-studio="${packet}"><span>${escapeHtml(call.full)}</span></div>`;
    content = content.slice(0, call.start) + "\n\n" + html + "\n\n" + content.slice(call.end);
    changed = true;
  }
  if (changed) record(ctx.userId, "\uC131\uACF5", "\uD45C\uC2DC \uB9C8\uCEE4", "\uD45C\uC2DC\uC6A9 \uB9C8\uCEE4 \uC0DD\uC131 \uC644\uB8CC", { messageId: ctx.messageId, count: calls.length });
  return changed ? { content } : void 0;
}
async function display(ctx) {
  try {
    return await displayBody(ctx);
  } catch (e) {
    record(ctx.userId, "\uC624\uB958", "\uC11C\uBC84 render", e.message, { chatId: ctx.chatId, messageId: ctx.messageId, userIdPresent: !!ctx.userId });
    spindle.log.warn?.("\uCEF4\uD3EC\uB10C\uD2B8 \uC2A4\uD29C\uB514\uC624 \uD45C\uC2DC \uC2E4\uD328: " + e.message);
    return;
  }
}
async function injectBody(messages, context) {
  if (!context?.chatId || ["quiet", "impersonate"].includes(context.generationType)) return messages;
  const cfg = await load(context.userId);
  if (!cfg.enabled) {
    record(context.userId, "\uC815\uBCF4", "\uCD9C\uB825 \uC9C0\uCE68", "\uC804\uCCB4 \uBE44\uD65C\uC131\uD654\uB85C \uC790\uB3D9 \uC8FC\uC785\uC744 \uAC74\uB108\uB701\uB2C8\uB2E4.");
    return messages;
  }
  const charId = await characterFor(context.chatId, context.userId);
  let result = [...messages];
  const list = cfg.components.filter((c) => applicable(c, cfg, context.chatId, charId) && c.prompt.enabled && c.prompt.text.trim()).sort((a, b) => a.order - b.order);
  const start = list.filter((c) => c.prompt.position === "start");
  const before = list.filter((c) => c.prompt.position === "beforeLastUser");
  const end = list.filter((c) => c.prompt.position === "end");
  const notes = (items) => items.map((c) => ({ role: "system", content: c.prompt.text }));
  result.unshift(...notes(start));
  let idx = result.length;
  for (let i = result.length - 1; i >= 0; i--) {
    if (result[i].role === "user") {
      idx = i;
      break;
    }
  }
  result.splice(idx, 0, ...notes(before));
  result.push(...notes(end));
  record(context.userId, "\uC131\uACF5", "\uCD9C\uB825 \uC9C0\uCE68", list.length ? "\uAE30\uC874 \uC0DD\uC131 \uC694\uCCAD\uC5D0 \uCD9C\uB825 \uC9C0\uCE68\uC744 \uCD94\uAC00\uD588\uC2B5\uB2C8\uB2E4." : "\uC801\uC6A9 \uBC94\uC704 \uC548\uC5D0 \uC790\uB3D9 \uC8FC\uC785\uC744 \uCF20 \uC9C0\uCE68\uC774 \uC5C6\uC2B5\uB2C8\uB2E4.", { chatId: context.chatId, characterId: charId, generationType: context.generationType, dryRun: context.dryRun === true, injected: list.map((c) => ({ tag: c.tag, position: c.prompt.position, characters: c.prompt.text.length })), before: messages.length, after: result.length });
  return result;
}
async function inject(messages, context) {
  try {
    return await injectBody(messages, context);
  } catch (e) {
    record(context?.userId, "\uC624\uB958", "\uCD9C\uB825 \uC9C0\uCE68", e.message, { chatId: context?.chatId });
    spindle.log.warn?.("\uCEF4\uD3EC\uB10C\uD2B8 \uC2A4\uD29C\uB514\uC624 \uC9C0\uCE68 \uCC98\uB9AC \uC2E4\uD328: " + e.message);
    return messages;
  }
}
var uploads = /* @__PURE__ */ new Map();
var downloads = /* @__PURE__ */ new Map();
var transferId = () => Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);
function cleanTransfers() {
  const now = Date.now();
  for (const map of [uploads, downloads]) for (const [k, v] of map) if (now - v.at > TTL) map.delete(k);
}
function putTransfer(map, key, value) {
  if (!map.has(key) && map.size >= 32) throw Error("\uB3D9\uC2DC \uC804\uC1A1\uC774 \uB9CE\uC2B5\uB2C8\uB2E4. \uC7A0\uC2DC \uD6C4 \uB2E4\uC2DC \uC2DC\uB3C4\uD574 \uC8FC\uC138\uC694.");
  map.set(key, value);
}
function getTransfer(map, key, id) {
  const t = map.get(key);
  if (!t || t.id !== id) throw Error("\uC804\uC1A1\uC774 \uB9CC\uB8CC\uB418\uC5C8\uAC70\uB098 \uB2E4\uB978 \uC138\uC158\uC785\uB2C8\uB2E4. \uB2E4\uC2DC \uC2DC\uB3C4\uD574 \uC8FC\uC138\uC694.");
  t.at = Date.now();
  return t;
}
async function persist(current, raw, expected, userId) {
  const next = validateConfig(raw);
  if (next.revision !== expected || !Number.isSafeInteger(expected)) throw Error("\uC798\uBABB\uB41C \uC800\uC7A5 revision");
  next.revision = expected + 1;
  if (current.revision === next.revision && JSON.stringify(current) === JSON.stringify(next)) return current;
  if (current.revision !== expected) throw Error("\uB2E4\uB978 \uAE30\uAE30\uC5D0\uC11C \uC124\uC815\uC774 \uBCC0\uACBD\uB418\uC5C8\uC2B5\uB2C8\uB2E4. \uCD08\uC548\uC744 \uBC31\uC5C5\uD55C \uD6C4 \uB2E4\uC2DC \uBD88\uB7EC\uC640 \uC8FC\uC138\uC694.");
  const tmp = configFile + ".pending";
  await spindle.userStorage.setJson(tmp, next, { userId, indent: 0 });
  const checked = validateConfig(JSON.parse(await spindle.userStorage.read(tmp, userId)));
  if (JSON.stringify(checked) !== JSON.stringify(next)) throw Error("\uC784\uC2DC \uC800\uC7A5 \uD30C\uC77C \uAC80\uC99D \uC2E4\uD328");
  await spindle.userStorage.move(tmp, configFile, userId);
  configs.set(userId, next);
  return next;
}
spindle.registerMessageContentProcessor(display, 95);
spindle.registerInterceptor(inject, 95);
spindle.onFrontendMessage((message, userId, frontendSessionId) => {
  if (!message || message.channel !== "component-studio") return;
  const key = userId || "owner";
  const task = (queues.get(key) ?? Promise.resolve()).catch(() => {
  }).then(async () => {
    const reply = (payload) => spindle.sendToFrontend({ channel: "component-studio", requestId: message.requestId, ...payload }, userId, { frontendSessionId });
    try {
      if (!userId) throw Error("\uC0AC\uC6A9\uC790 \uC2DD\uBCC4 \uC815\uBCF4\uAC00 \uC5C6\uC2B5\uB2C8\uB2E4.");
      const current = await load(userId), sessionKey = JSON.stringify([userId, frontendSessionId ?? "legacy"]);
      cleanTransfers();
      if (message.action === "load_begin") {
        const text = JSON.stringify(current), meta = manifest(text), parts = splitConfig(text), id = transferId();
        putTransfer(downloads, sessionKey, { id, at: Date.now(), meta, parts });
        reply({ ok: true, transferId: id, ...meta, draftKey: userId });
        return;
      }
      if (message.action === "load_chunk") {
        const t = getTransfer(downloads, sessionKey, message.transferId), i = message.index;
        if (!Number.isSafeInteger(i) || i < 0 || i >= t.parts.length) throw Error("\uC798\uBABB\uB41C \uB2E4\uC6B4\uB85C\uB4DC \uC870\uAC01 \uBC88\uD638");
        reply({ ok: true, index: i, chunk: t.parts[i] });
        if (i === t.parts.length - 1) downloads.delete(sessionKey);
        return;
      }
      if (message.action === "save_begin") {
        checkManifest(message);
        const expected = message.expectedRevision;
        if (!Number.isSafeInteger(expected) || expected < 0 || expected > current.revision || expected < current.revision - 1) throw Error("\uC800\uC7A5 \uBC84\uC804\uC774 \uB2EC\uB77C\uC84C\uC2B5\uB2C8\uB2E4. \uCD08\uC548\uC744 \uBC31\uC5C5\uD574 \uC8FC\uC138\uC694.");
        const id = transferId();
        putTransfer(uploads, sessionKey, { id, at: Date.now(), meta: { length: message.length, count: message.count, checksum: message.checksum }, parts: [], expected });
        reply({ ok: true, transferId: id });
        return;
      }
      if (message.action === "save_chunk") {
        const t = getTransfer(uploads, sessionKey, message.transferId), i = message.index, chunk = message.chunk;
        if (!Number.isSafeInteger(i) || i !== t.parts.length || i >= t.meta.count || typeof chunk !== "string" || chunk.length !== (i === t.meta.count - 1 ? t.meta.length - i * CHUNK : CHUNK)) throw Error("\uC798\uBABB\uB41C \uC5C5\uB85C\uB4DC \uC870\uAC01");
        t.parts.push(chunk);
        reply({ ok: true, index: i });
        return;
      }
      if (message.action === "save_commit") {
        const t = getTransfer(uploads, sessionKey, message.transferId);
        const next = await persist(current, JSON.parse(assemble(t.meta, t.parts)), t.expected, userId);
        uploads.delete(sessionKey);
        reply({ ok: true, revision: next.revision });
        spindle.sendToFrontend({ channel: "component-studio", event: "changed", revision: next.revision }, userId);
        return;
      }
      if (message.action === "load") {
        if (new TextEncoder().encode(JSON.stringify(current)).length > 9e5) throw Error("\uBD84\uD560 \uBD88\uB7EC\uC624\uAE30\uB97C \uC9C0\uC6D0\uD558\uB294 \uC0C8 \uD655\uC7A5\uC744 \uC0AC\uC6A9\uD574 \uC8FC\uC138\uC694.");
        reply({ ok: true, config: current });
        return;
      }
      if (message.action === "diagnostics") {
        reply({ ok: true, entries: logs.get(key) ?? [] });
        return;
      }
      if (message.action === "inspect") {
        const chatId = message.chatId;
        if (typeof chatId !== "string" || !chatId) throw Error("\uC5F4\uB9B0 \uCC44\uD305\uBC29\uC774 \uC5C6\uC2B5\uB2C8\uB2E4.");
        const charId = await characterFor(chatId, userId);
        if (!charId) throw Error("\uCC44\uD305\uBC29\uC758 \uCE90\uB9AD\uD130\uB97C \uD655\uC778\uD558\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4.");
        const rows = await spindle.chat.getMessages(chatId, { tail: 30, light: true, includeExtra: false, ownMetadataOnly: true });
        const summaries = [];
        for (const row of rows) {
          const source = String(row.content ?? "");
          const calls = parseCalls(source, current.components.map((c) => c.tag));
          const escaped = current.components.some((c) => source.includes("&lt;" + c.tag));
          if (!calls.length && !escaped) continue;
          const result = await display({ origin: "render", diagnosticProbe: true, chatId, messageId: row.id, content: source, isUser: row.role === "user", extra: { role: row.role }, userId });
          summaries.push({ messageId: row.id, role: row.role, escapedTag: escaped, calls: calls.map((call) => ({ tag: call.tag, attributes: Object.keys(call.attrs), error: call.error ?? null })), markerProduced: !!result?.content.includes("data-component-studio=") });
        }
        record(userId, "\uC815\uBCF4", "\uC800\uC7A5 \uC6D0\uBB38 \uAC80\uC0AC", "\uCD5C\uADFC 30\uAC1C \uBA54\uC2DC\uC9C0\uB97C \uC77D\uAE30 \uC804\uC6A9\uC73C\uB85C \uAC80\uC0AC\uD588\uC2B5\uB2C8\uB2E4.", { chatId, characterId: charId, messages: rows.length, withCalls: summaries });
        reply({ ok: true, entries: logs.get(key) ?? [], summary: summaries });
        return;
      }
      if (message.action === "save") {
        if (message.expectedRevision !== current.revision) throw Error("\uB2E4\uB978 \uAE30\uAE30\uC5D0\uC11C \uC124\uC815\uC774 \uBCC0\uACBD\uB418\uC5C8\uC2B5\uB2C8\uB2E4.");
        if (new TextEncoder().encode(JSON.stringify(message.config)).length > 9e5) throw Error("\uBD84\uD560 \uC800\uC7A5\uC744 \uC9C0\uC6D0\uD558\uB294 \uC0C8 \uD655\uC7A5\uC744 \uC0AC\uC6A9\uD574 \uC8FC\uC138\uC694.");
        const next = await persist(current, message.config, message.expectedRevision, userId);
        reply({ ok: true, config: next });
        spindle.sendToFrontend({ channel: "component-studio", event: "changed", revision: next.revision }, userId);
      }
    } catch (e) {
      reply({ ok: false, error: e.message });
    }
  });
  queues.set(key, task);
});
spindle.log.info("\uCEF4\uD3EC\uB10C\uD2B8 \uC2A4\uD29C\uB514\uC624: \uD45C\uC2DC \uC804\uC6A9 \uB80C\uB354\uB7EC\uC640 \uCD9C\uB825 \uC9C0\uCE68 \uAD00\uB9AC \uC900\uBE44 \uC644\uB8CC");
export {
  display,
  inject
};
