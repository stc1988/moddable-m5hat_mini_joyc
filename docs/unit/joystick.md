# Unit Joystick v1.1

The TypeScript driver in `src/drivers/unit/joystick` supports the M5Stack Unit Joystick v1.1 (U024-C). It reads the X/Y axes and push button over I2C at the device's fixed address, `0x52`.

IO and wiring overrides are optional. With `{}`, the driver uses `device.io.SMBus` and
`device.i2c.default` pins. Address defaults to `0x52` and frequency to `400_000` Hz.
Pass `sensor: { io?, data?, clock?, address?, hz?, ... }` to override only the fields needed.
Other IO options, including `port`, `stop`, and `timeout`, are forwarded unchanged.

## Basic usage

```ts
import JoyStick from "unit/joystick";
import watchInput from "hmi/watch";

const input = new JoyStick({});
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

There are currently no sensor configuration properties. `configure({})` is valid; unknown properties are ignored.

## Product extensions

- `read()`: returns `JoyStickState`.
- `readXY()`: returns `JoyStickPosition`.
- `isButtonPressed()`: returns `boolean`.

Axes are unsigned 8-bit values; position and button arrive in a single three-byte transaction.
