import assert from "node:assert/strict";
export const live = new Set();
export const io = {};
export function resetIO() {
	live.clear();
	Object.assign(io, { failAt: Infinity, operations: 0, openCount: 0, analogCloseCount: 0 });
}
function operation() {
	if (++io.operations === io.failAt) throw new Error("injected IO failure");
}
export class Bus {
	constructor(options) {
		this.options = options;
		this.memory = new Uint8Array(256);
		this.memory[0x19] = 1;
		this.memory.fill(0xa5, 0x50, 0x5c);
		this.closed = false;
		live.add(this);
		io.openCount++;
	}
	close() {
		assert.equal(this.closed, false, "resource must be closed only once");
		this.closed = true;
		live.delete(this);
	}
	read(length) {
		operation();
		return Uint8Array.of(10, 20, 1).buffer.slice(0, length);
	}
	readUint8(register) {
		operation();
		return this.memory[register];
	}
	readUint16(register, bigEndian) {
		operation();
		const a = this.memory[register];
		const b = this.memory[register + 1];
		return bigEndian ? (a << 8) | b : a | (b << 8);
	}
	readBuffer(register, length) {
		operation();
		return this.memory.slice(register, register + length).buffer;
	}
	writeUint8(register, value) {
		operation();
		this.memory[register] = value;
	}
	writeUint16(register, value, bigEndian) {
		operation();
		this.memory[register] = bigEndian ? value >> 8 : value;
		this.memory[register + 1] = bigEndian ? value : value >> 8;
	}
	writeBuffer(register, buffer) {
		operation();
		this.memory.set(
			ArrayBuffer.isView(buffer)
				? new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength)
				: new Uint8Array(buffer),
			register,
		);
	}
}
export class Analog {
	resolution = 12;
	constructor(options) {
		this.options = options;
		live.add(this);
	}
	read() {
		operation();
		return 1024;
	}
	close() {
		assert.ok(live.delete(this));
		io.analogCloseCount++;
	}
}
class Pixels {
	brightness = 0;
	constructor(options) {
		this.options = options;
		live.add(this);
	}
	update() {
		operation();
	}
	makeRGB(r, g, b) {
		return (r << 16) | (g << 8) | b;
	}
	setPixel() {
		operation();
	}
	fill() {
		operation();
	}
	close() {
		assert.ok(live.delete(this));
	}
}
export default Pixels;

export function optionsFor(name) {
	if (name === "unit/angle" || name === "unit/fader") {
		const options = { sensor: Object.freeze({ io: Analog, pin: 8, resolution: 12, custom: "analog option" }) };
		if (name === "unit/fader") options.leds = Object.freeze({ io: Pixels, pin: 9, custom: "LED option" });
		return options;
	}
	return { sensor: Object.freeze({ io: Bus, data: 1, clock: 2, port: 3, stop: true, timeout: 123 }) };
}
