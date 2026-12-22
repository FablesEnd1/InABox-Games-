// Switch 2 Joy-Cons and Pro Controller 2 over Web Bluetooth, for controls.js.
// Browsers don't list these as controllers, so the page talks to them itself.
// Brought over from the TowerFall Ascension web version; the report layout comes from
// the open-source libjoy2 and joycon2pc projects.
(function () {
  "use strict";
  const SERVICE = "ab7de9be-89fe-49ad-828f-118f09df7fd0", COMMAND = "649d4ac9-8eb7-4e6c-af44-1ea54fe5f005", COMMON = "ab7de9be-89fe-49ad-828f-118f09df7fd2";
  const MODEL = { left: "cc1bbbb5-7354-4d32-a716-a81cb241a32a", right: "d5a9e01e-2ffc-4cca-b20c-8b67142bf442", pro: "7492866c-ec3e-4619-8258-32755ffcc0f8" };
  const supported = !!(navigator.bluetooth && navigator.bluetooth.requestDevice);
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const known = new Map(); // device -> joy
  const sideOf = name => /\(l\)|\bleft\b/i.test(name) ? "left" : /\(r\)|\bright\b/i.test(name) ? "right" : /pro/i.test(name) ? "pro" : "";

  function stick(d, at) {
    if (d.byteLength < at + 3) return null;
    const x = d.getUint8(at) | ((d.getUint8(at + 1) & 15) << 8), y = (d.getUint8(at + 1) >> 4) | (d.getUint8(at + 2) << 4);
    return x === y && (x === 0 || x === 0x7ff || x === 0xfff) ? null : [x, y];
  }
  const leftBits = v => ({ down: v & 1, right: v & 2, left: v & 4, up: v & 8, L: v & 0x10, ZL: v & 0x20, minus: v & 0x40, ls: v & 0x80 });
  const rightBits = v => ({ B: v & 1, A: v & 2, Y: v & 4, X: v & 8, R: v & 0x10, ZR: v & 0x20, plus: v & 0x40, rs: v & 0x80 });
  // Reports made for one model: counter, power, three bytes of buttons, sticks.
  function readModel(side, d) {
    if (d.byteLength >= 64) d = new DataView(d.buffer, d.byteOffset + 1, d.byteLength - 1);
    if (d.byteLength < 8) return null;
    const a = d.getUint8(2), b = d.getUint8(3), c = d.getUint8(4), battery = Math.min(9, (d.getUint8(1) >> 2) & 15);
    if (side === "left") return { ...leftBits(a), capture: b & 1, SR: b & 0x40, SL: b & 0x80, lraw: stick(d, 5), battery };
    if (side === "right") return { ...rightBits(a), home: b & 1, C: b & 0x10, SL: b & 0x40, SR: b & 0x80, rraw: stick(d, 5), battery };
    return { ...rightBits(a), ...leftBits(b), home: c & 1, capture: c & 2, lraw: stick(d, 5), rraw: stick(d, 8), battery };
  }
  // The report every model can send: 32 bits of buttons, then both sticks.
  function readCommon(side, d) {
    const o = d.byteLength && d.getUint8(0) === 0xa1 ? 1 : 0;
    if (d.byteLength < o + 16 || d.getUint8(o) === 0x21) return null; // too short, or a reply to a command
    const v = d.getUint32(o + 4, true), b = n => v & (1 << n);
    return { Y: b(0), X: b(1), B: b(2), A: b(3), R: b(6), ZR: b(7), minus: b(8), plus: b(9), rs: b(10), ls: b(11), home: b(12), capture: b(13), C: b(14),
      down: b(16), up: b(17), right: b(18), left: b(19), L: b(22), ZL: b(23), SR: side === "left" ? b(20) : b(4), SL: side === "left" ? b(21) : b(5), lraw: stick(d, o + 10), rraw: stick(d, o + 13) };
  }

  async function write(joy, bytes) {
    if (!joy.cmd) return;
    const data = new Uint8Array(bytes);
    try { await (joy.cmd.writeValueWithoutResponse ? joy.cmd.writeValueWithoutResponse(data) : joy.cmd.writeValue(data)); } catch (_) {}
  }
  const failed = (stage, error) => Object.assign(new Error(String(error && error.message || error)), { stage });

  async function setup(joy, api) {
    // The first Bluetooth connection often fails, and the controller refuses quick retries.
    let server = null, last = null;
    for (let i = 1; i <= 4 && !server; i++) {
      try { server = await joy.device.gatt.connect(); }
      catch (error) { last = error; if (joy.gone) break; if (i < 4) { joy.problem = "Connecting, try " + (i + 1) + " of 4…"; api.changed(); await wait(1200 * i); } }
    }
    if (!server) throw failed("connect", last);
    let service;
    try { service = await server.getPrimaryService(SERVICE); } catch (error) { throw failed("service", error); }
    joy.cmd = await service.getCharacteristic(COMMAND).catch(() => null);
    let channels = [];
    for (const side of ["left", "right", "pro"]) { const ch = await service.getCharacteristic(MODEL[side]).catch(() => null); if (ch) channels.push({ side, ch, read: readModel }); }
    // No name and several possible models: listen to all and keep the one that talks.
    const mine = channels.filter(c => c.side === joy.told);
    if (mine.length) channels = mine;
    if (!channels.length) channels = [{ side: joy.told || "pro", read: readCommon, common: true, ch: await service.getCharacteristic(COMMON).catch(error => { throw failed("service", error); }) }];
    joy.active = channels.length === 1 ? channels[0] : null;
    if (joy.active) joy.side = joy.active.side;
    let listening = 0;
    for (const c of channels) {
      c.ch.addEventListener("characteristicvaluechanged", event => {
        if (!joy.active) { joy.active = c; joy.side = c.side; channels.forEach(o => { if (o !== c) o.ch.stopNotifications().catch(() => {}); }); api.changed(); }
        if (joy.active !== c) return;
        const s = c.read(c.side, event.target.value);
        if (!s) return;
        joy.reports++;
        if (s.battery != null) joy.battery = s.battery <= 2 ? 1 : 4;
        if (joy.problem) { joy.problem = ""; api.changed(); }
        s.left2 = c.side === "right" || !s.lraw ? [0, 0] : api.settle(joy, "l", s.lraw);
        s.right2 = c.side === "left" || !s.rraw ? [0, 0] : api.settle(joy, "r", s.rraw);
        joy.state = s;
      });
      for (let i = 1; i <= 3; i++) { try { await c.ch.startNotifications(); listening++; break; } catch (error) { last = error; await wait(250 * i); } }
    }
    if (!listening) throw failed("notify", last);
    if (channels[0].common) await write(joy, [0x21, 1, 0, 0x10, 0, 0x18, 0, 0, 0xd0, 0x3d, 6, 0, 0, 0, 0, 0]);
    // Turn on buttons and sticks.
    await write(joy, [0x0c, 0x91, 1, 2, 0, 4, 0, 0, 3, 0, 0, 0]);
    await wait(500);
    await write(joy, [0x0c, 0x91, 1, 4, 0, 4, 0, 0, 3, 0, 0, 0]);
    joy.tries = 0; joy.problem = joy.reports ? "" : "Connected. Press a button on it.";
    // It falls asleep when idle, so nudge it now and then.
    clearInterval(joy.nudge); joy.nudge = setInterval(() => joy.light(joy.lamp), 30000);
    api.changed();
  }
  async function dropped(joy, api) {
    joy.state = null; joy.reports = 0; clearInterval(joy.nudge);
    if (joy.gone || joy.starting) return;
    joy.starting = true;
    while (!joy.gone && joy.tries < 5) {
      const seconds = 2 ** joy.tries++;
      joy.problem = "Lost the connection. Trying again…"; api.changed();
      await wait(seconds * 1000);
      if (joy.gone) return;
      try { await setup(joy, api); joy.starting = false; return; } catch (_) {}
    }
    joy.starting = false; joy.problem = "Disconnected. Choose Disconnect, then connect it again."; api.changed();
  }

  // api: { settle, changed, add, remove } from controls.js.
  async function connect(api) {
    const filters = [{ namePrefix: "Joy-Con" }, { namePrefix: "Pro Controller" }, { services: [SERVICE] }], ask = f => navigator.bluetooth.requestDevice({ filters: f, optionalServices: [SERVICE] });
    let device;
    try { device = await ask(filters.concat({ manufacturerData: [{ companyIdentifier: 0x0553 }] })); }
    catch (error) { if (error.name !== "TypeError") throw error; device = await ask(filters); }
    let joy = known.get(device);
    if (joy && !joy.gone && joy.state) return joy;
    if (joy) { joy.gone = true; api.remove(joy); }
    const told = sideOf(device.name || "");
    joy = { device, gen: 2, told, side: told || "pro", sticks: {}, state: null, reports: 0, tries: 0, lamp: 0, starting: true, problem: "Connecting…" };
    const self = joy;
    joy.light = n => { self.lamp = n; return write(self, [9, 0x91, 1, 7, 0, 8, 0, 0, (1 << (n + 1)) - 1, 0, 0, 0, 0, 0, 0, 0]); };
    joy.close = () => { self.gone = true; clearInterval(self.nudge); try { device.gatt.disconnect(); } catch (_) {} };
    known.set(device, joy);
    device.addEventListener("gattserverdisconnected", () => dropped(self, api));
    api.add(joy);
    try { await setup(joy, api); } catch (error) { joy.close(); api.remove(joy); throw error; }
    joy.starting = false;
    return joy;
  }
  window.InaboxJoycon2 = { supported, connect };
})();
