# Unit Encoder

The TypeScript driver in `src/drivers/unit/encoder` supports the M5Stack Unit Encoder's rotary encoder, push button, and
two RGB LEDs over I2C.

IO and wiring overrides are optional. With `{}`, the driver uses `device.io.SMBus` and
`device.i2c.default` pins. Address defaults to `0x40` and frequency to `200_000` Hz.
Pass `sensor: { io?, data?, clock?, address?, hz?, ... }` to override only the fields needed.
Other IO options, including `port`, `stop`, and `timeout`, are forwarded unchanged.

## Basic usage

```ts
import Encoder from "unit/encoder";
import watchInput from "hmi/watch";

const input = new Encoder({});
const watcher = watchInput(input, {
	onChanged(sample) {
		trace(`${JSON.stringify(sample)}\n`);
	},
});

// When finished, stop watching before releasing the driver:
// watcher.close();
// input.close(); // or input[Symbol.dispose]()
```

## Common sensor API

`sample()` returns a fresh `{ value, pressed, time }` object. `time` is the capture time in milliseconds since the Unix epoch.
See [shared sampling and configuration](../architecture.md#samples-and-configuration) and
[resource ownership](../architecture.md#common-core). Include the [watchInput manifest](../watch.md) for the example above.

## Configuration and initialization

`configure({ mode: 0 | 1 })` selects pulse or AB mode. `configuration.mode` reports the setting. Construction restores pulse mode and resets the counter by default.

Pass `{ resetOnOpen: false }` to skip the counter reset command when reopening a powered unit.
LED initialization and pulse mode selection still run. This option cannot preserve counts across a power loss.

## Encoder mode and value

- `configure({ mode: Encoder.MODE.PULSE })` selects the default pulse-counting mode.
- `configure({ mode: Encoder.MODE.AB })` selects AB mode.
- `setEncoder(value)` writes a signed 16-bit accumulated value.
- `resetEncoder()` uses the dedicated firmware reset command.

Counter writes and the reset command are documented by M5Stack's firmware 1.1 register map. Upgrade older units with the
official firmware if these operations are not available.

## RGB LEDs

The public LED indices are `0` and `1`; the driver translates them to the protocol's LED selectors `1` and `2`.

- `leds.get(led).color = { r, g, b }` sets one LED.
- `leds.color = { r, g, b }` sets both LEDs in one command when brightness is uniform.

RGB components accept integers from `0` through `255`.

## Common LED objects

See [Common LED interface](../led.md) for `leds[index]`: `color`, `on`, `brightness`, `rainbow()`, and lifecycle behavior.

The counter is signed 16-bit and the button is active-high. `readEncoder()` and `isButtonPressed()` remain product extensions.
