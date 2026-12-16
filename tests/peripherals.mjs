import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";
import "./support/loader.mjs";
import Pixels, { Analog, Bus, io, live, optionsFor, resetIO } from "./support/io.mjs";
import { timers } from "./support/timer.mjs";

beforeEach(resetIO);
const { default: Peripheral, ownResource } = await import("hmi/peripheral");
// Product contracts, independent of the constants used by the constructors.
const busDefaults = {
	"unit/joystick": [0x52, 400_000],
	"unit/joystick2": [0x63, 400_000],
	"hat/mini-joyc": [0x54, 200_000],
	"unit/encoder": [0x40, 200_000],
	"unit/scroll": [0x40, 400_000],
	"unit/8angle": [0x43, 400_000],
	"unit/8encoder": [0x41, 100_000],
	"unit/bytebutton": [0x47, 400_000],
	"unit/byteswitch": [0x46, 400_000],
};
const names = [...Object.keys(busDefaults), "unit/angle", "unit/fader"];
const drivers = await Promise.all(names.map(async (name) => [name, (await import(name)).default]));
function assertClosedSurface(input) {
	for (
		let prototype = Object.getPrototypeOf(input);
		prototype !== Object.prototype;
		prototype = Object.getPrototypeOf(prototype)
	) {
		for (const name of Object.getOwnPropertyNames(prototype)) {
			if (["constructor", "close"].includes(name)) continue;
			const descriptor = Object.getOwnPropertyDescriptor(prototype, name);
			if (typeof descriptor.value === "function") assert.throws(() => descriptor.value.call(input), /closed/, name);
			if (descriptor.get) assert.throws(() => descriptor.get.call(input), /closed/, name);
			if (descriptor.set) assert.throws(() => descriptor.set.call(input, undefined), /closed/, name);
		}
	}
}
for (const [name, Driver] of drivers) {
	test(`${name}: common pattern, injected IO, fresh samples and close`, () => {
		io.operations = 0;
		const target = { name };
		let notifications = 0;
		const options = Object.freeze({
			...optionsFor(name),
			target,
			onSample() {
				notifications++;
			},
			ignored: true,
		});
		const input = new Driver(options);
		assert.equal(input.target, target);
		input.target = "changed";
		assert.equal(input.target, "changed");
		delete input.target;
		const before = Date.now();
		const first = input.sample();
		const second = input.sample();
		assert.notEqual(first, second);
		assert.ok(first.time >= before && second.time <= Date.now());
		assert.equal(input.configuration.interrupt, false);
		assert.notEqual(input.configuration, input.configuration);
		assert.equal(input[Symbol.dispose], input.close);
		input.configure(Object.freeze({ ignored: 123 }));
		assert.throws(() => input.configure(), TypeError);
		assert.throws(() => input.configure(null), TypeError);
		for (const internal of [
			"activeBus",
			"reconnect",
			"readAddress",
			"changeAddress",
			"busType",
			"readInputs",
			"setInputLed",
			"onChanged",
			"onButtonChanged",
			"pollingInterval",
			"deadband",
			"start",
			"stop",
		])
			assert.equal(internal in input, false, internal);
		assert.equal(timers.size, 0, "sensor must not poll or synthesize notifications");
		assert.equal(notifications, 0);
		if (input.led) input.led.rainbow();
		if (input.leds) input.leds.rainbow();
		input[Symbol.dispose]();
		assert.equal(timers.size, 0, "close must cancel product LED animations");
		input.close();
		assert.equal(live.size, 0);
		assertClosedSurface(input);
		for (const bad of [undefined, null, 1, "options"]) assert.throws(() => new Driver(bad), TypeError);
		assert.throws(() => new Driver({}), TypeError);
		assert.equal(live.size, 0);
	});
	test(`${name}: every initialization IO failure releases resources`, () => {
		io.operations = 0;
		const input = new Driver(optionsFor(name));
		const initializationOperations = io.operations;
		input.close();
		assert.ok(initializationOperations > 0, "construction must communicate with the hardware");
		for (let index = 1; index <= initializationOperations; index++) {
			io.operations = 0;
			io.failAt = index;
			assert.throws(() => new Driver(optionsFor(name)), /injected IO failure/);
			assert.equal(live.size, 0, `failure at operation ${index}`);
			assert.equal(timers.size, 0);
		}
		io.failAt = Infinity;
	});
}
test("configuration reports preserve omitted settings and reject invalid values", () => {
	const MiniJoyC = drivers.find(([name]) => name === "hat/mini-joyc")[1];
	const mini = new MiniJoyC(optionsFor("hat/mini-joyc"));
	mini.configure(Object.freeze({ readMode: "adc" }));
	mini.configure({ ignored: true });
	assert.equal(mini.configuration.readMode, "adc");
	assert.throws(() => mini.configure({ readMode: "invalid" }), RangeError);
	assert.throws(() => mini.configure({ readMode: undefined }), RangeError);
	assert.equal(mini.configuration.readMode, "adc");
	mini.close();
	const Encoder = drivers.find(([name]) => name === "unit/encoder")[1];
	const encoder = new Encoder(optionsFor("unit/encoder"));
	encoder.configure({ mode: 1 });
	encoder.configure({ ignored: true });
	assert.equal(encoder.configuration.mode, 1);
	assert.throws(() => encoder.configure({ mode: 2 }), RangeError);
	assert.equal(encoder.configuration.mode, 1);
	encoder.close();
	const Fader = drivers.find(([name]) => name === "unit/fader")[1];
	const fader = new Fader(optionsFor("unit/fader"));
	assert.equal(fader.brightness, 128);
	fader.configure({ brightness: 64 });
	fader.configure({ ignored: true });
	assert.equal(fader.configuration.brightness, 64);
	assert.throws(() => fader.configure({ brightness: 256 }), RangeError);
	assert.throws(() => fader.configure({ brightness: 2.5 }), RangeError);
	fader.close();
});
test("IO options are forwarded and address changes never replace the IO connection", () => {
	const MiniJoyC = drivers.find(([name]) => name === "hat/mini-joyc")[1];
	const startCount = io.openCount;
	const mini = new MiniJoyC(optionsFor("hat/mini-joyc"));
	const bus = [...live][0];
	assert.equal(bus.options.port, 3);
	assert.equal(bus.options.stop, true);
	assert.equal(bus.options.timeout, 123);
	assert.equal(bus.options.address, 0x54);
	assert.equal(bus.options.hz, 200_000);
	mini.setI2CAddress(0x55);
	assert.equal(bus.memory[0xff], 0x55);
	assert.equal(io.openCount, startCount + 1);
	mini.close();
	const reopened = new MiniJoyC({ sensor: { ...optionsFor("hat/mini-joyc").sensor, address: 0x55 } });
	assert.equal([...live][0].options.address, 0x55);
	reopened.close();
});
test("Fader releases its analog input when LED construction fails", () => {
	const Fader = drivers.find(([name]) => name === "unit/fader")[1];
	const before = io.analogCloseCount;
	assert.throws(
		() =>
			new Fader({
				...optionsFor("unit/fader"),
				leds: {
					io: class {
						constructor() {
							throw new Error("LED open failed");
						}
					},
					pin: 9,
				},
			}),
		/LED open failed/,
	);
	assert.equal(io.analogCloseCount, before + 1);
	assert.equal(live.size, 0);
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

test("product samples preserve native encoding, button polarity and analog direction", () => {
	for (const [name, Driver] of drivers) {
		const input = new Driver(optionsFor(name));
		const bus = [...live].find((resource) => resource instanceof Bus);
		if (name === "unit/joystick") assert.deepEqual(input.read(), { x: 10, y: 20, pressed: true });
		if (name === "unit/joystick2") {
			bus.memory[0x60] = 0xff;
			bus.memory[0x61] = 0x7f;
			bus.memory[0x20] = 0;
			assert.deepEqual(input.read(), { x: -1, y: 127, pressed: true });
		}
		if (name === "hat/mini-joyc") {
			assert.deepEqual([...bus.memory.slice(0x50, 0x5c)], Array(12).fill(0xa5));
			bus.memory[0x20] = 0x80;
			bus.memory[0x21] = 0x7f;
			bus.memory[0x30] = 1;
			assert.deepEqual(input.read(), { x: -128, y: 127, pressed: true });
			input.configure({ readMode: "adc" });
			bus.memory[0] = 0x34;
			bus.memory[1] = 0x12;
			assert.equal(input.sample().x, 0x1234);
		}
		if (name === "unit/encoder" || name === "unit/scroll") {
			bus.memory[0x10] = 0xfe;
			bus.memory[0x11] = 0xff;
			bus.memory[0x20] = 0;
			assert.deepEqual(input.read(), { value: -2, pressed: name === "unit/scroll" });
		}
		if (name === "unit/encoder") {
			input.leds[1].color = { r: 1, g: 128, b: 255 };
			input.leds[1].brightness = 128;
			assert.deepEqual([...bus.memory.slice(0x30, 0x34)], [2, 1, 64, 128]);
		}
		if (name === "unit/8angle") {
			bus.memory[0] = 0x34;
			bus.memory[1] = 0xf2;
			bus.memory[0x20] = 1;
			const sample = input.sample();
			assert.equal(sample.angles[0], 0x234);
			assert.equal(sample.switchOn, true);
			sample.angles[0] = 0;
			assert.equal(input.sample().angles[0], 0x234);
		}
		if (name === "unit/8encoder") {
			bus.memory.set([0xfe, 0xff, 0xff, 0xff]);
			bus.memory[0x62] = 0xfe;
			bus.memory[0x60] = 1;
			assert.equal(input.sample().encoders[0], -2);
			assert.equal(input.sample().buttons, 1);
			assert.equal(input.sample().switchOn, true);
		}
		if (name === "unit/bytebutton" || name === "unit/byteswitch") {
			bus.memory[0] = 0xfe;
			const sample = input.sample();
			assert.equal(
				name === "unit/bytebutton" ? sample.buttons : sample.switches,
				name === "unit/bytebutton" ? 1 : 0xfe,
			);
		}
		if (name === "unit/angle" || name === "unit/fader") {
			assert.equal(input.sample().raw, 1024);
			assert.equal(input.sample().position, name === "unit/angle" ? 1024 / 4095 : 1 - 1024 / 4095);
			const analog = [...live].find((resource) => resource instanceof Analog);
			assert.equal(analog.options.custom, "analog option");
			assert.equal(analog.options.resolution, 12);
		}
		input.close();
	}
});
test("invalid bus settings are rejected before any IO is opened", () => {
	const Driver = drivers.find(([name]) => name === "unit/encoder")[1];
	const before = io.openCount;
	for (const settings of [{ address: 0 }, { address: 128 }, { hz: 0 }, { hz: 2.5 }]) {
		assert.throws(() => new Driver({ sensor: { ...optionsFor("unit/encoder").sensor, ...settings } }), RangeError);
	}
	assert.equal(io.openCount, before);
	assert.equal(live.size, 0);
});

test("all products select standard IO and product wiring when omitted", () => {
	globalThis.device = {
		io: { SMBus: Bus, Analog },
		i2c: { default: { data: 17, clock: 18, port: 2 }, hat: { data: 19, clock: 20, port: 3 } },
	};
	try {
		for (const [name, Driver] of drivers) {
			const input = new Driver(Object.freeze({}));
			if (name === "unit/angle" || name === "unit/fader") {
				const analog = [...live].find((resource) => resource instanceof Analog);
				assert.equal(analog.options.pin, 8);
				if (name === "unit/fader") {
					const pixels = [...live].find((resource) => resource instanceof Pixels);
					assert.equal(pixels.options.pin, 9);
					assert.equal(pixels.options.length, 14);
					assert.equal(pixels.options.order, "GRB");
				}
			} else {
				const bus = [...live][0];
				assert.ok(bus instanceof Bus);
				assert.equal(bus.options.data, name === "hat/mini-joyc" ? 19 : 17);
				assert.equal(bus.options.clock, name === "hat/mini-joyc" ? 20 : 18);
				assert.deepEqual([bus.options.address, bus.options.hz], busDefaults[name]);
				assert.deepEqual([Driver.DEFAULT_ADDRESS, Driver.DEFAULT_HZ], busDefaults[name]);
			}
			input.close();
			assert.equal(live.size, 0);
		}
	} finally {
		delete globalThis.device;
	}
});
test("partial overrides replace only specified IO and connection settings", () => {
	globalThis.device = {
		io: { SMBus: Bus, Analog },
		i2c: { default: { data: 17, clock: 18, port: 2 }, hat: { data: 19, clock: 20 } },
	};
	try {
		const MiniJoyC = drivers.find(([name]) => name === "hat/mini-joyc")[1];
		class AlternateBus extends Bus {}
		const mini = new MiniJoyC({ sensor: Object.freeze({ io: AlternateBus, data: 23, address: 0x55, hz: 100_000 }) });
		const bus = [...live][0];
		assert.ok(bus instanceof AlternateBus);
		assert.equal(bus.options.data, 23);
		assert.equal(bus.options.clock, 20);
		assert.equal(bus.options.address, 0x55);
		assert.equal(bus.options.hz, 100_000);
		mini.close();
		const explicitPins = new MiniJoyC({ sensor: { data: 5, clock: 6 } });
		assert.equal([...live][0].options.data, 5);
		assert.equal([...live][0].options.clock, 6);
		explicitPins.close();
		const Angle = drivers.find(([name]) => name === "unit/angle")[1];
		const angle = new Angle({ sensor: { pin: 36 } });
		assert.equal([...live][0].options.pin, 36);
		angle.close();
		const Fader = drivers.find(([name]) => name === "unit/fader")[1];
		const fader = new Fader({ leds: { pin: 26 } });
		assert.equal([...live].find((resource) => resource instanceof Pixels).options.pin, 26);
		fader.close();
		assert.throws(() => new MiniJoyC({ sensor: { io: null } }), TypeError);
		for (const bad of [null, 3, "invalid"]) {
			assert.throws(() => new MiniJoyC({ sensor: bad }), TypeError);
			assert.throws(() => new Angle({ sensor: bad }), TypeError);
			assert.throws(() => new Fader({ sensor: bad }), TypeError);
			assert.throws(() => new Fader({ leds: bad }), TypeError);
		}
		assert.throws(() => new Angle({ sensor: { io: null } }), TypeError);
		assert.throws(() => new Fader({ leds: { io: null } }), TypeError);
		assert.equal(live.size, 0);
	} finally {
		delete globalThis.device;
	}
});
test("fully injected connections never access the default board provider", () => {
	Object.defineProperty(globalThis, "device", {
		configurable: true,
		get() {
			throw new Error("unexpected board access");
		},
	});
	try {
		for (const [name, Driver] of drivers) {
			const input = new Driver(optionsFor(name));
			input.close();
		}
		assert.equal(live.size, 0);
	} finally {
		delete globalThis.device;
	}
});
