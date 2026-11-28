/** @type {import("jest").Config} **/
module.exports = {
	preset: "ts-jest",
	testEnvironment: "node",
	testMatch: ["**/tests/**/*.test.ts"],
	testPathIgnorePatterns: ["/node_modules/", "/tests/integration/"],
	setupFiles: ["./src/tests/setup.ts"],
	transform: {
		"^.+\\.tsx?$": ["ts-jest", { tsconfig: "tsconfig.test.json" }],
	},
};
