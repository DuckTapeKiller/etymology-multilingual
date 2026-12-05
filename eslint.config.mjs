import eslint from "@eslint/js";
import tseslint from "typescript-eslint";
import obsidianmd from "eslint-plugin-obsidianmd";

export default tseslint.config(
	{
		// Build output and dependencies are not source. main.js is made by esbuild.
		ignores: ["main.js", "node_modules/**"],
	},
	// ESLint's own recommended rules, for code only: Obsidian's config below also
	// lints package.json, manifest.json and the licence, where these cannot run.
	{ files: ["**/*.{ts,cts,mts,tsx,js,cjs,mjs,jsx}"], ...eslint.configs.recommended },
	// Obsidian's official guideline rules, as the community-plugin review runs them.
	// The recommended config carries its own file globs, so it is applied without narrowing.
	...obsidianmd.configs.recommended,
	// typescript-eslint's full type-checked set, as the community-plugin review runs it.
	...tseslint.configs.recommendedTypeChecked.map((config) => ({ ...config, files: ["**/*.ts"] })),
	{
		// The type-aware rules need the TypeScript program.
		files: ["**/*.ts"],
		languageOptions: {
			parserOptions: {
				projectService: true,
				tsconfigRootDir: import.meta.dirname,
			},
		},
	},
	{
		// The build, release and test configs are plain JavaScript outside the TypeScript program.
		files: ["**/*.{js,cjs,mjs}"],
		...tseslint.configs.disableTypeChecked,
	},
	{
		// These run under Node at build and release time, never inside Obsidian.
		files: ["esbuild.config.mjs", "version-bump.mjs"],
		languageOptions: {
			globals: { process: "readonly" },
		},
	},
	{
		// Jest reads its CommonJS config under Node.
		files: ["jest.config.js"],
		languageOptions: {
			sourceType: "commonjs",
			globals: { module: "writable" },
		},
	},
	{
		// Sentence case is Obsidian's convention; this declares the plugin's own
		// vocabulary so names and acronyms keep their capitals.
		rules: {
			"obsidianmd/ui/sentence-case": [
				"warn",
				{
					brands: [
						"Etymology Multilingual",
						"Obsidian",
						"Online Etymology Dictionary",
						"Wiktionnaire",
						"Diccionario Etimológico de Chile",
						"Diccionario de americanismos",
						"Asociación de Academias de la Lengua Española",
						"Consulta",
						"English",
						"Español",
						"Français",
						"Cloudflare",
					],
					acronyms: ["DLE", "DPD", "DAMER", "TDHLE", "CORDE", "CREA", "RAE", "ASALE", "CNRTL", "URL"],
				},
			],
		},
	},
);
