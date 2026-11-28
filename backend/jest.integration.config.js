const config = require("./jest.config");

module.exports = {
	...config,
	testMatch: ["**/tests/integration/**/*.integration.test.ts"],
	testPathIgnorePatterns: ["/node_modules/"],
	setupFiles: ["./src/tests/integration/setup.ts"],
	testTimeout: 20_000,
};
