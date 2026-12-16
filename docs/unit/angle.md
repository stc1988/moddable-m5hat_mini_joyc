# Angle

The TypeScript driver in `src/drivers/unit/angle` supports the M5Stack Unit Angle (U005), a 10 kΩ rotary
potentiometer with a 0–2500 mV analog output.

IO and pin overrides are optional. With `{}`, analog input uses `device.io.Analog` on GPIO 8
(the CoreS3 example wiring). Pass `sensor: { io?, pin?, ... }` to override only the fields needed.
Other analog IO settings are forwarded unchanged.

## Basic usage

```ts
import Angle from "unit/angle";
import watchInput from "hmi/watch";

const input = new Angle({});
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

`sample()` returns a fresh `{ raw, position, time }` object. `time` is the capture time in milliseconds since the Unix epoch.
See [shared sampling and configuration](../architecture.md#samples-and-configuration) and
[resource ownership](../architecture.md#common-core). Include the [watchInput manifest](../watch.md) for the example above.

## Configuration and initialization

There are currently no sensor configuration properties. `configure({})` is valid; unknown properties are ignored.

## Product extensions

- `readRaw()` returns the ADC count without normalization. Use `sample()` for the complete reading.

`position` is the raw value divided by the maximum for the IO resolution. Set `sensor.invert` to `true` to reverse that direction.
