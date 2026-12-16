export const timers = new Map();
let nextId = 0;
export const traces = [];

export default {
	delay() {},
	repeat(callback, interval) {
		const id = nextId++;
		timers.set(id, { callback, interval });
		return id;
	},
	clear(id) {
		timers.delete(id);
	},
};
export function tick() {
	for (const timer of [...timers.values()]) timer.callback();
}
