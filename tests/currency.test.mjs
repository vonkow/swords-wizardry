import test from "node:test";
import assert from "node:assert/strict";
globalThis.foundry = { applications: { api: {
  ApplicationV2: class {},
  HandlebarsApplicationMixin: Base => Base
} } };
const { DEFAULT_COINS, coinPath, balance, coinWeight, validateCoins } = await import("../module/currency/currency.mjs");
test("existing coins retain storage paths", () => {
  assert.equal(coinPath("gp"), "system.treasure.gp");
  assert.equal(coinPath("goldPennies"), "system.treasure.goldPennies");
  assert.equal(coinPath("custom_abc"), "system.treasure.customCoins.custom_abc");
});
test("Wilderlands coin weights and archived balances", () => {
  assert.equal(coinWeight({ gc:16, sm:1, goldPennies:100, d:100, f:50 }, DEFAULT_COINS), 3);
  assert.equal(coinWeight({ gc:16 }, DEFAULT_COINS.map(c => ({...c, archived:true, enabled:false}))), 1);
});
test("custom coins retain balances", () => {
  assert.equal(balance({ customCoins:{ custom_abc:12 } }, "custom_abc"), 12);
});
test("duplicate active abbreviations and invalid weights are rejected", () => {
  assert.doesNotThrow(() => validateCoins(DEFAULT_COINS));
  assert.throws(() => validateCoins(DEFAULT_COINS.map(c => ({...c, enabled:true}))));
  assert.throws(() => validateCoins([{...DEFAULT_COINS[0], coinsPerPound:0}]));
});
