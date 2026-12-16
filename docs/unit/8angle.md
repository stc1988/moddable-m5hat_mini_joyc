# Unit 8Angle

The TypeScript driver in `src/drivers/unit/8angle` supports the M5Stack Unit 8Angle's eight potentiometers, physical
toggle switch, and nine RGB LEDs over I2C.

IO and wiring overrides are optional. With `{}`, the driver uses `device.io.SMBus` and
`device.i2c.default` pins. Address defaults to `0x43` and frequency to `400_000` Hz.
Pass `sensor: { io?, data?, clock?, address?, hz?, ... }` to override only the fields needed.
Other IO options, including `port`, `stop`, and `timeout`, are forwarded unchanged.

## Basic usage

```ts
import Angle8 from "unit/8angle";
import watchInput from "hmi/watch";

const input = new Angle8({});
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

`sample()` returns a fresh `{ angles, switchOn, time }` object. `time` is the capture time in milliseconds since the Unix epoch.
See [shared sampling and configuration](../architecture.md#samples-and-configuration) and
[resource ownership](../architecture.md#common-core). Include the [watchInput manifest](../watch.md) for the example above.

## Configuration and initialization

There are currently no sensor configuration properties. `configure({})` is valid; unknown properties are ignored. Construction clears the LEDs.

## RGB LEDs

LED indices `0` through `7` correspond to the potentiometers. LED `Angle8.SWITCH_LED` (`8`) corresponds to the toggle
switch.

- `leds.get(led).color = { r, g, b }` writes the LED color and brightness.
- `readLed(led)` returns `{ r, g, b, brightness }`.
- RGB components accept `0` through `255`; `leds.get(led).brightness` accepts 0–255. Hardware readback reports 0–100.

## Device settings

- `getFirmwareVersion()` reads the firmware version.
- `getI2CAddress()` reads the configured address.
- `setI2CAddress(address)` accepts `0x01` through `0x7f`, changes the device address, and programs the device address.

The IO connection itself is fixed for the lifetime of an instance. After `setI2CAddress`, call `close()` and create a new
instance with `sensor.address` set to the new address before making further device calls.

## Common LED objects

See [Common LED interface](../led.md) for `leds[index]`: `color`, `on`, `brightness`, `rainbow()`, and lifecycle behavior.

`angles` contains eight raw 12-bit readings. `readAngle(index, resolution?)` and `readAngles(resolution?)` also accept 8-bit resolution.
