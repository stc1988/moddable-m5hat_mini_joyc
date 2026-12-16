# JoyStick2

The driver is implemented in TypeScript under `src/drivers/unit/joystick2` and exports `JoyStick2Options`, `JoyStick2IO`,
`JoyStick2Position` and `JoyStick2State` for typed applications.

IO and wiring overrides are optional. With `{}`, the driver uses `device.io.SMBus` and
`device.i2c.default` pins. Address defaults to `0x63` and frequency to `400_000` Hz.
Pass `sensor: { io?, data?, clock?, address?, hz?, ... }` to override only the fields needed.
Other IO options, including `port`, `stop`, and `timeout`, are forwarded unchanged.

## Basic usage

```ts
import JoyStick2 from "unit/joystick2";
import watchInput from "hmi/watch";

const input = new JoyStick2({});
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

`sample()` returns a fresh `{ x, y, pressed, time }` object. `time` is the capture time in milliseconds since the Unix epoch.
See [shared sampling and configuration](../architecture.md#samples-and-configuration) and
[resource ownership](../architecture.md#common-core). Include the [watchInput manifest](../watch.md) for the example above.

## Configuration and initialization

There are currently no sensor configuration properties. `configure({})` is valid; unknown properties are ignored. Construction clears the LEDs.

## Product extensions

- `read()`: returns `JoyStick2State`.
- `readXY()`: returns `JoyStick2Position`.
- `isButtonPressed()`: returns `boolean`.
- `led.color` accepts an RGB color.

## Common LED objects

See [Common LED interface](../led.md) for `led`: `color`, `on`, `brightness`, `rainbow()`, and lifecycle behavior.

Axes are signed 8-bit mapped values from the offset registers. The button is active-low.

`led.color` accepts RGB bytes and writes the device's BGR register order (blue at 0x30, green at 0x31, red at 0x32).
