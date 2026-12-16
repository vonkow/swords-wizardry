// Stable IDs for existing coin fields; custom currencies use generated IDs.
const NS = "swords-wizardry";
const KEY = "currencyDefinitions";
const coin = (id, name, symbol, value, coinsPerPound, group) =>
  ({ id, name, symbol, value, coinsPerPound, group, enabled: group === "mw", archived: false });

export const DEFAULT_COINS = [
  coin("gc", "Gold Crowns", "GC", 1280, 16, "mw"),
  coin("sm", "Silver Marks", "SM", 960, 1, "mw"),
  coin("goldPennies", "Gold Pennies", "GP", 80, 250, "mw"),
  coin("d", "Silver Pennies", "d", 4, 250, "mw"),
  coin("f", "Copper Farthings", "f", 1, 250, "mw"),
  coin("pp", "Platinum Pieces", "PP", 500, 10, "sw"),
  coin("gp", "Gold Pieces", "GP", 100, 10, "sw"),
  coin("sp", "Silver Pieces", "SP", 10, 10, "sw"),
  coin("cp", "Copper Pieces", "CP", 1, 10, "sw")
];
const BUILTIN = new Set(DEFAULT_COINS.map(c => c.id));
const copy = data => JSON.parse(JSON.stringify(data));

export function definitions() {
  return game.settings.get(NS, KEY) ?? copy(DEFAULT_COINS);
}
export function coinPath(id) {
  return "system.treasure." + (BUILTIN.has(id) ? id : "customCoins." + id);
}
export function balance(treasure, id) {
  return Number(BUILTIN.has(id) ? treasure?.[id] : treasure?.customCoins?.[id]) || 0;
}
export function actorCurrencies(treasure) {
  return definitions().map(c => ({ ...c, path: coinPath(c.id), balance: balance(treasure,c.id) }));
}
export function coinWeight(treasure, coins = definitions()) {
  return coins.reduce((sum,c) => sum + balance(treasure,c.id) / c.coinsPerPound, 0);
}
export function validateCoins(coins) {
  const ids = new Set(), symbols = new Set();
  for (const c of coins) {
    if (!/^[a-zA-Z][a-zA-Z0-9_]*$/.test(c.id) || ids.has(c.id)) throw Error("Invalid or duplicate currency ID.");
    ids.add(c.id);
    if (!c.name.trim() || !c.symbol.trim()) throw Error("Every currency needs a name and abbreviation.");
    if (!Number.isSafeInteger(c.value) || c.value < 1) throw Error("Exchange value must be a positive whole number.");
    if (!Number.isFinite(c.coinsPerPound) || c.coinsPerPound <= 0) throw Error("Coins per pound must be positive.");
    if (c.enabled && !c.archived) {
      const symbol = c.symbol.toLowerCase();
      if (symbols.has(symbol)) throw Error("Active currency abbreviations must be unique.");
      symbols.add(symbol);
    }
  }
  return coins;
}
function refreshActors() {
  const actors = new Set(game.actors?.contents ?? []);
  for (const token of globalThis.canvas?.tokens?.placeables ?? []) if (token.actor) actors.add(token.actor);
  for (const actor of actors) {
    actor.reset();
    if (actor.sheet?.rendered) actor.sheet.render(false);
  }
}
export function registerCurrencySettings() {
  game.settings.register(NS, KEY, {
    name: "Currency definitions", scope: "world", config: false,
    type: Array, default: copy(DEFAULT_COINS),
    onChange: refreshActors
  });
  game.settings.registerMenu(NS, "currencyManager", {
    name: "Currency Management", label: "Configure Currencies",
    hint: "Add, rename, reorder, disable or remove coin denominations.",
    icon: "fas fa-coins", type: CurrencyManager, restricted: true
  });
}

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;
class CurrencyManager extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "sw-currency-manager", tag: "form",
    classes: ["swords-wizardry"],
    window: { title: "Currency Management", resizable: true },
    position: { width: 720, height: 660 },
    form: { handler: CurrencyManager.save, closeOnSubmit: false },
    actions: {
      add: CurrencyManager.add, remove: CurrencyManager.remove,
      restore: CurrencyManager.restore, up: CurrencyManager.move,
      down: CurrencyManager.move, preset: CurrencyManager.preset
    }
  };
  static PARTS = { form: { template: "systems/swords-wizardry/module/currency/currency-manager.hbs", scrollable: ["section"] } };
  draft = copy(definitions());
  async _prepareContext(options) {
    const ctx = await super._prepareContext(options);
    ctx.coins = this.draft;
    return ctx;
  }
  capture() {
    const form = this.element;
    for (const c of this.draft) {
      const field = key => form.querySelector('[name="' + c.id + '.' + key + '"]');
      if (!field("name")) continue;
      c.name = field("name").value.trim();
      c.symbol = field("symbol").value.trim();
      c.value = Number(field("value").value);
      c.coinsPerPound = Number(field("coinsPerPound").value);
      c.enabled = !c.archived && field("enabled").checked;
    }
  }
  static add() {
    this.capture();
    this.draft.push({ id: "custom_" + foundry.utils.randomID(), name: "New Currency", symbol: "", value: 1, coinsPerPound: 250, group: "custom", enabled: true, archived: false });
    this.render(false);
  }
  static async remove(event, target) {
    this.capture();
    const c = this.draft.find(x => x.id === target.dataset.id);
    if (!c) return;
    const confirmed = await foundry.applications.api.DialogV2.confirm({
      window: { title: "Remove currency?" },
      content: "<p>This removes the denomination from active sheets. Existing balances and coin weight are preserved in archived coinage. You can restore it later.</p>"
    });
    if (confirmed) { c.archived = true; c.enabled = false; this.render(false); }
  }
  static restore(event,target) {
    this.capture();
    const c = this.draft.find(x => x.id === target.dataset.id);
    if (c) { c.archived = false; c.enabled = true; this.render(false); }
  }
  static move(event,target) {
    this.capture();
    const i = this.draft.findIndex(x => x.id === target.dataset.id);
    const j = i + (target.dataset.action === "up" ? -1 : 1);
    if (i >= 0 && j >= 0 && j < this.draft.length) {
      [this.draft[i],this.draft[j]] = [this.draft[j],this.draft[i]];
      this.render(false);
    }
  }
  static async preset(event,target) {
    this.capture();
    const group = target.dataset.group;
    const confirmed = await foundry.applications.api.DialogV2.confirm({
      window: { title: "Apply currency preset?" },
      content: "<p>This enables the selected preset and disables other denominations. Existing balances are not converted. Configured names, rates and weights are retained.</p>"
    });
    if (!confirmed) return;
    for (const c of this.draft) {
      c.enabled = c.group === group;
      if (c.enabled) c.archived = false;
    }
    this.render(false);
  }
  static async save(event,form,formData) {
    event.preventDefault();
    if (!game.user.isGM) return;
    this.capture();
    try {
      validateCoins(this.draft);
      await game.settings.set(NS, KEY, copy(this.draft));
      ui.notifications.info("Currency configuration saved.");
      this.render(false);
    } catch (error) { ui.notifications.error(error.message); }
  }
}
