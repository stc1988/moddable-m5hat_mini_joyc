# Fader

The TypeScript driver in `src/drivers/unit/fader` supports the M5Stack Unit Fader (U123): its analog slider input and the two columns of seven SK6812 RGB LEDs.

IO and pin overrides are optional. With `{}`, analog input uses `device.io.Analog` on GPIO 8
(the CoreS3 example wiring). Pass `sensor: { io?, pin?, ... }` to override only the fields needed.
Other analog IO settings are forwarded unchanged.

The LED output defaults to SDK NeoPixel on GPIO 9. Pass `leds: { io?, pin? }` to override either or both.

## Basic usage

```ts
import Fader from "unit/fader";
import watchInput from "hmi/watch";

const input = new Fader({});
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

`configure({ brightness })` sets hardware brightness to an integer from `0` through `255`. `configuration.brightness` reports it. Construction sets brightness to `128` and clears the LEDs. Out-of-range or fractional components throw instead of being clamped or rounded.

## Product extensions

- `readRaw()` returns the ADC count without normalization. Use `sample()` for the complete reading.
- `setLed(column: FaderLedColumn, level: number, color: RGBColor, update = true)`: returns `void`.
- `setLevel(level: number, color: RGBColor, update = true)`: returns `void`.
- `fillColumn(column: FaderLedColumn, color: RGBColor, update = true)`: returns `void`.
- `setPixel(index: number, color: RGBColor, update = true)`: returns `void`.
- `fill(color: RGBColor)`: returns `void`.
- `show()`: returns `void`.

`position` is inverted by default so it increases from the physical low end to the high end. Pass `sensor: { invert: false }` to use the raw ADC direction. LED indices run from 0 through 13; each column has 7 levels.

## Common LED objects

See [Common LED interface](../led.md) for `leds[index]`: `color`, `on`, `brightness`, `rainbow()`, and lifecycle behavior.

The shared mod host includes the native NeoPixel module. Build that host before running the Fader mod.
The serial chain runs up the right column and back down the left column. `Fader.ledIndex(column, level)` maps right
levels 0–6 to indices 0–6, and left levels 0–6 to indices 13–7. `level = 0` is the `position = 0` end. Pass `update = false`
to accumulate changes with `setLed`, `setLevel`, `fillColumn`, or `setPixel`, then call `show()` once.
