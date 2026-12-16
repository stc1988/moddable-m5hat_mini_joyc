import assert from "node:assert/strict";
import test from "node:test";
import "./support/loader.mjs";
import { Bus, live, resetIO } from "./support/io.mjs";

const { default: Peripheral, ownResource } = await import("hmi/peripheral");
const { SMBusDevice } = await import("hmi/smbus");

test("Peripheral validates options, exposes a mutable target and aliases disposal", () => {
	for (const bad of [undefined, null, 1, "options"]) assert.throws(() => new Peripheral(bad), TypeError);
	const target = {};
	const p = new Peripheral(Object.freeze({ target }));
	assert.equal(p.target, target);
	p.target = 42;
	assert.equal(p.target, 42);
	delete p.target;
	assert.equal("target" in p, false);
	p.configure(Object.freeze({ ignored: true }));
	for (const bad of [undefined, null]) assert.throws(() => p.configure(bad), TypeError);
	assert.deepEqual(p.configuration, { interrupt: false });
	assert.notEqual(p.configuration, p.configuration);
	assert.equal(p[Symbol.dispose], p.close);
	p[Symbol.dispose]();
	p.close();
	assert.throws(() => p.configure({}), /closed/);
	assert.throws(() => p.configuration, /closed/);
});

test("SMBusDevice reads once per sample and timestamps a fresh snapshot", (t) => {
	resetIO();
	let reads = 0;
	const state = { value: 0 };
	class Sensor extends SMBusDevice {
		read() {
			state.value = ++reads;
			return state;
		}
	}
	const sensor = new Sensor({ sensor: { io: Bus, data: 1, clock: 2 } }, { address: 0x40, hz: 100_000 });
	t.after(() => sensor.close());
	const before = Date.now();
	const first = sensor.sample();
	const second = sensor.sample();
	assert.equal(first.value, 1);
	assert.equal(second.value, 2);
	assert.equal(reads, 2);
	for (const sample of [first, second]) assert.ok(sample.time >= before && sample.time <= Date.now());
	sensor.close();
	assert.equal(live.size, 0);
	assert.throws(() => sensor.sample(), /closed/);
	assert.equal(reads, 2);
});

test("close releases all resources once, even when one close throws", () => {
	const peripheral = new Peripheral(Object.freeze({}));
	const order = [];
	ownResource(peripheral, {
		close() {
			order.push("bus");
		},
	});
	ownResource(peripheral, {
		close() {
			order.push("LED");
			throw new Error("close failure");
		},
	});
	assert.throws(() => peripheral.close(), /close failure/);
	assert.deepEqual(order, ["LED", "bus"]);
	peripheral.close();
	assert.deepEqual(order, ["LED", "bus"]);
});
