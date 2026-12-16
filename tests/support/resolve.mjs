let modules;
export function initialize(imports) {
	modules = imports;
}
export function resolve(specifier, context, nextResolve) {
	const url = modules.get(specifier);
	if (url) return { url, format: "module", shortCircuit: true };
	return nextResolve(specifier, context);
}
