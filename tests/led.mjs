import assert from "node:assert/strict";
import test from "node:test";
import "./support/loader.mjs";
import { tick, timers } from "./support/timer.mjs";

const { default: Led, LedCollection, scaleColor } = await import("hmi/led");
test("scaleColor rounds each channel at intermediate brightness", () => {
	const rgb = { r: 1, g: 128, b: 255 };
	assert.deepEqual(scaleColor(rgb, 0), { r: 0, g: 0, b: 0 });
	assert.deepEqual(scaleColor(rgb, 128), { r: 1, g: 64, b: 128 });
	assert.deepEqual(scaleColor(rgb, 255), { r: 1, g: 128, b: 255 });
});
test("LED state, validation and raw output", () => {
	let output;
	const led = new Led({
		write(color, brightness) {
			output = { color, brightness };
		},
	});
	assert.equal(output, undefined);
	led.color = { r: 200, g: 100, b: 50 };
	led.brightness = 0;
	assert.deepEqual(output, { color: { r: 200, g: 100, b: 50 }, brightness: 0 });
	assert.deepEqual(led.color, { r: 200, g: 100, b: 50 });
	led.brightness = 255;
	assert.deepEqual(output, { color: { r: 200, g: 100, b: 50 }, brightness: 255 });
	const copy = led.color;
	copy.r = 0;
	assert.equal(led.color.r, 200);
	led.on = 0.5;
	assert.deepEqual(led.color, { r: 128, g: 128, b: 128 });
	assert.equal(led.on, 128 / 255);
	assert.throws(() => {
		led.brightness = 256;
	}, RangeError);
	assert.throws(() => {
		led.color = { r: -1, g: 0, b: 0 };
	}, RangeError);
	led.close();
});
test("LED animation shares the timer, batches flushes and stops on failure", (t) => {
	let flushes = 0;
	const flush = () => {
		flushes++;
	};
	const a = new Led({ write() {}, flush });
	const b = new Led({ write() {}, flush });
	t.after(() => {
		a.close();
		b.close();
	});
	a.rainbow();
	b.rainbow();
	assert.equal(timers.size, 1);
	tick();
	assert.equal(flushes, 1);
	assert.deepEqual(a.color, { r: 3, g: 0, b: 0 });
	a.rainbow(0);
	assert.equal(a.on, 0);
	assert.equal(timers.size, 1);
	b.close();
	b.close();
	assert.equal(timers.size, 0);
	assert.throws(() => b.rainbow(), /closed/);
	const bad = new Led({
		write() {
			throw new Error("bus failure");
		},
	});
	t.after(() => bad.close());
	bad.rainbow();
	tick();
	assert.equal(timers.size, 0);
	assert.deepEqual(bad.color, { r: 0, g: 0, b: 0 });

	a.close();
	bad.close();
});

test("LED collections synchronize output and reject invalid batches", (t) => {
	const writes = [];
	let groupFlushes = 0;
	const groupFlush = () => {
		groupFlushes++;
	};
	const members = [0, 1, 2].map(
		(index) =>
			new Led({
				write(color, brightness) {
					writes.push({ index, color, brightness });
				},
				flush: groupFlush,
			}),
	);
	const group = new LedCollection(members);
	t.after(() => group.close());
	assert.equal(group.length, 3);
	assert.equal(group[1], members[1]);
	assert.deepEqual([...group], members);
	assert.throws(() => {
		group[0] = members[1];
	}, TypeError);
	group.color = { r: 200, g: 20, b: 10 };
	assert.equal(writes.length, 3);
	assert.equal(groupFlushes, 1);
	for (const member of group) assert.deepEqual(member.color, group.color);
	group.brightness = 32;
	assert.equal(group.brightness, 32);
	assert.equal(groupFlushes, 2);
	assert.deepEqual(group.color, { r: 200, g: 20, b: 10 });
	group[1].color = { r: 0, g: 255, b: 0 };
	assert.equal(group.color, undefined);
	group[1].brightness = 64;
	assert.equal(group.brightness, undefined);
	group.on = 0;
	assert.equal(group.on, 0);
	assert.deepEqual(group.color, { r: 0, g: 0, b: 0 });
	const beforeInvalid = writes.length;
	assert.throws(() => {
		group.color = { r: 1, g: 2, b: 256 };
	}, RangeError);
	assert.equal(writes.length, beforeInvalid);
	group.rainbow();
	assert.equal(timers.size, 1);
	tick();
	assert.deepEqual(group.color, { r: 3, g: 0, b: 0 });
	group.rainbow(0);
	assert.equal(timers.size, 0);
	assert.equal(group.on, 0);
	group[1].close();
	const beforeClosed = writes.length;
	assert.throws(() => {
		group.color = { r: 1, g: 2, b: 3 };
	}, /closed/);
	assert.equal(writes.length, beforeClosed);
	group.close();
	group.close();
	assert.throws(() => group.rainbow(), /closed/);
});
