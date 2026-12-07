const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

// office.js is an ES module for Herdr; load its functions without a module loader.
const source = fs.readFileSync(path.join(__dirname, "../mods/company-agents/office.js"), "utf8").replace(/^export /gm, "");
const office = new Function(`${source}\nreturn { spaceOf, lineOf, lineName, stationLabel, officeByOf, officeOf, inOffice, officeMembers, seatOrder, lineOffline };`)();

let passed = 0;
let failed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`PASS: ${name}`);
  } catch (error) {
    failed++;
    console.error(`FAIL: ${name}: ${error.message}`);
  }
}

console.log("=== Running Office Line Tests ===");

const spaces = [
  { id: "s1", name: "alpenpfote", folder: "/home/x/workspaces/alpenpfote", active: true },
  { id: "s2", name: "", folder: "/home/x/workspaces/trAInerCalendar/" },
  { id: "vps/s3", name: "api", folder: "/srv/api", machine: "vps" },
  { id: "vps/s4", name: "web", folder: "/srv/web", machine: "vps" },
];
const agents = [
  { address: "t2", space: "s2" },
  { address: "t1", space: "s1" },
  { address: "t10", space: "s1" },
  { address: "vps/t7", space: "s3" },
  { address: "t9", space: "vps/s4" },
];
const addrs = (list) => list.map((a) => a.address);

test("local agent is on this computer's line", () => {
  assert.strictEqual(office.lineOf(agents[1], spaces), null);
});
test("address prefix names the line", () => {
  assert.strictEqual(office.lineOf(agents[3], spaces), "vps");
});
test("space machine names the line", () => {
  assert.strictEqual(office.lineOf(agents[4], spaces), "vps");
});
test("bare remote space id finds its space", () => {
  assert.strictEqual(office.spaceOf({ space: "s3" }, spaces).id, "vps/s3");
});
test("line office holds every station of the active line", () => {
  const o = office.officeOf(spaces, { officeBy: "line" });
  assert.deepStrictEqual(o, { kind: "line", line: null });
  assert.deepStrictEqual(addrs(office.officeMembers(agents, spaces, o)), ["t2", "t1", "t10"]);
});
test("remote active space shows the remote line", () => {
  const sp = spaces.map((s) => ({ ...s, active: s.id === "vps/s4" }));
  const o = office.officeOf(sp, { officeBy: "line" });
  assert.deepStrictEqual(addrs(office.officeMembers(agents, sp, o)), ["vps/t7", "t9"]);
});
test("all lines shows everyone", () => {
  const o = office.officeOf(spaces, { officeBy: "line", all: true });
  assert.strictEqual(office.officeMembers(agents, spaces, o).length, agents.length);
});
test("station mode keeps one office per space", () => {
  const o = office.officeOf(spaces, { officeBy: "station" });
  assert.deepStrictEqual(addrs(office.officeMembers(agents, spaces, o)), ["t1", "t10"]);
});
test("officeBy defaults to line", () => {
  assert.strictEqual(office.officeByOf(undefined), "line");
  assert.strictEqual(office.officeByOf({ officeBy: "station" }), "station");
  assert.strictEqual(office.officeByOf({ officeBy: "nonsense" }), "line");
});
test("station label falls back to folder name", () => {
  assert.strictEqual(office.stationLabel(spaces[0]), "alpenpfote");
  assert.strictEqual(office.stationLabel(spaces[1]), "trAInerCalendar");
  assert.strictEqual(office.stationLabel({ folder: "C:\\work\\demo" }), "demo");
  assert.strictEqual(office.stationLabel(undefined), "");
});
test("line name matches the metro header", () => {
  assert.strictEqual(office.lineName(null), "THIS COMPUTER LINE");
  assert.strictEqual(office.lineName("vps"), "VPS LINE");
});
test("seat order groups by station in metro order", () => {
  const local = agents.slice(0, 3);
  assert.deepStrictEqual(office.seatOrder(local, spaces, true), ["t1", "t10", "t2"]);
  assert.deepStrictEqual(office.seatOrder(local, spaces, false), ["t1", "t2", "t10"]);
});
test("offline detection", () => {
  assert.strictEqual(office.lineOffline(null, []), false);
  assert.strictEqual(office.lineOffline("vps", []), true);
  assert.strictEqual(office.lineOffline("vps", [{ name: "vps", layout: "ready" }]), false);
  assert.strictEqual(office.lineOffline("vps", [{ name: "vps", layout: "loading" }]), true);
  assert.strictEqual(office.lineOffline("vps", [{ name: "vps", state: "disconnected" }]), true);
});

console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
