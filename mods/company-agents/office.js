// Who sits in the office. By default the office is a line (one machine, local or remote):
// every agent on that machine sits here, whichever station (space) it works in, and its
// desk says which. The layout can pass { "officeBy": "station" } for one office per space.
// Pure functions over plain objects, so they are tested without Herdr.

// The agent's space; a remote agent may carry the bare id while the space is `machine/id`.
export const spaceOf = (a, spaces) =>
  spaces.find((s) => s.id === a.space) ?? (a.space ? spaces.find((s) => String(s.id).endsWith("/" + a.space)) : undefined);

// The agent's line: the machine in its address (`vps/t7`), else its space's machine, else null (this computer).
export const lineOf = (a, spaces) => {
  if (typeof a.address === "string" && a.address.includes("/")) return a.address.split("/")[0];
  return spaceOf(a, spaces)?.machine || null;
};

// Same wording as the metro line header in company-spaces.
export const lineName = (m) => `${(m ?? "this computer").toUpperCase()} LINE`;

// The station a desk names: the space's name, else the last part of its folder.
export const stationLabel = (sp) => {
  if (sp?.name) return sp.name;
  const parts = String(sp?.folder ?? "").replace(/\\/g, "/").replace(/\/+$/, "").split("/");
  return parts[parts.length - 1] || "";
};

export const officeByOf = (p) => (p?.officeBy === "station" ? "station" : "line");

// What the office shows: everyone, one line, or one station. Follows the active space.
export function officeOf(spaces, { officeBy = "line", all = false } = {}) {
  if (all) return { kind: "all" };
  const active = spaces.find((s) => s.active);
  if (officeBy === "station") return active ? { kind: "station", id: active.id } : { kind: "all" };
  return { kind: "line", line: active?.machine || null };
}

export function inOffice(a, spaces, office) {
  if (office.kind === "all") return true;
  if (office.kind === "station") return a.space === office.id;
  return lineOf(a, spaces) === office.line;
}

export const officeMembers = (list, spaces, office) => list.filter((a) => inOffice(a, spaces, office));

// The order desks fill free cells in: by address, or, in a line office, station by station
// (in the order of the metro) and by address within one.
export function seatOrder(list, spaces, byStation) {
  const rank = (a) => {
    const sp = spaceOf(a, spaces);
    const i = sp ? spaces.indexOf(sp) : -1;
    return i < 0 ? Infinity : i;
  };
  const byAddr = (x, y) => x.address.localeCompare(y.address, undefined, { numeric: true });
  return [...list].sort((x, y) => (byStation ? rank(x) - rank(y) : 0) || byAddr(x, y)).map((a) => a.address);
}

// A line is offline when it is a remote machine Herdr doesn't list as ready.
export function lineOffline(line, machines) {
  if (!line) return false;
  const m = (machines ?? []).find((k) => k.name === line);
  if (!m) return true;
  if (m.state && m.state !== "connected") return true;
  return m.layout != null && m.layout !== "ready";
}
