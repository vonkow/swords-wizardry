import { actorCurrencies } from "../currency/currency.mjs";
const { HandlebarsApplicationMixin } = foundry.applications.api;
const { ActorSheetV2 } = foundry.applications.sheets;
const { TextEditor } = foundry.applications.ux;

export class SwordsWizardryActorSheet extends HandlebarsApplicationMixin(ActorSheetV2) {

  static DEFAULT_OPTIONS = {
    actions: {
      editImage: this.#onEditImage,
      itemCreate: this.#itemCreate,
      itemDecrement: this.#itemDecrement,
      itemDelete: this.#itemDelete,
      itemEdit: this.#itemEdit,
      itemIncrement: this.#itemIncrement,
      effectCreate: this.#effectCreate,
      effectDelete: this.#effectDelete,
      effectEdit: this.#effectEdit,
      effectToggle: this.#effectToggle,
      moraleRoll: this.#moraleRoll,
      roll: this.#roll,
      saveRoll: this.#saveRoll,
      spellCast: this.#spellCast,
      spellPrepare: this.#spellPrepare
    },
    tag: 'form',
    form: {
      handler: SwordsWizardryActorSheet.#onSubmitForm,
      closeOnSubmit: false,
      submitOnChange: true
    },
    classes: ['swords-wizardry', 'sheet', 'actor'],
    position: {
      height: 640, // TODO delete this for dynamic height? i wish there was maxHeight
      width: 640
    },
    window: {
      resizable: true,
      title: 'TODO'
    }
  }

  static TABS = { sheet: {} }

  _getTabsConfig(group) {
    const tabs = foundry.utils.deepClone(super._getTabsConfig(group));
    if (group === 'sheet') {
      if (this.actor.type === 'character') {
        tabs.initial = 'features';
        tabs.tabs = [
          // id, icon?, label?, tooltip?, cssClass?
          { id: 'features', label: 'SWORDS_WIZARDRY.CharacterSheet.Tabs.Main' },
          { id: 'weapons', label: 'SWORDS_WIZARDRY.CharacterSheet.Tabs.Combat' },
          { id: 'items', label: 'SWORDS_WIZARDRY.CharacterSheet.Tabs.Equipment' },
          { id: 'spells', label: 'SWORDS_WIZARDRY.CharacterSheet.Tabs.Spells' },
          { id: 'effects', label: 'SWORDS_WIZARDRY.CharacterSheet.Tabs.Effects' },
          { id: 'description', label: 'SWORDS_WIZARDRY.CharacterSheet.Tabs.Description' }
        ];
      }
      else if (this.actor.type === 'npc') {
        tabs.initial = 'weapons';
        tabs.tabs = [
          { id: 'weapons', label: 'SWORDS_WIZARDRY.CharacterSheet.Tabs.Combat' },
          { id: 'description', label: 'SWORDS_WIZARDRY.CharacterSheet.Tabs.Description' },
          { id: 'items', label: 'SWORDS_WIZARDRY.CharacterSheet.Tabs.Equipment' },
          { id: 'spells', label: 'SWORDS_WIZARDRY.CharacterSheet.Tabs.Spells' },
          { id: 'effects', label: 'SWORDS_WIZARDRY.CharacterSheet.Tabs.Effects' }
        ];
      }
      else if (this.actor.type === 'container') {
        tabs.initial = 'items';
        tabs.tabs = [
          { id: 'items', label: 'SWORDS_WIZARDRY.CharacterSheet.Tabs.Equipment' },
          { id: 'description', label: 'SWORDS_WIZARDRY.CharacterSheet.Tabs.Description' }
        ];
      }
    }
    return tabs;
  }

  static PARTS = {
    character: {
      template: 'systems/swords-wizardry/module/actor/character-sheet.hbs',
      scrollable: ''
    },
    container: {
      template: 'systems/swords-wizardry/module/actor/container-sheet.hbs',
      scrollable: ''
    },
    npc: {
      template: 'systems/swords-wizardry/module/actor/npc-sheet.hbs',
      scrollable: ''
    },
    tabs: {
      template: 'templates/generic/tab-navigation.hbs',
      scrollable: ''
    },
    features: {
      template: 'systems/swords-wizardry/module/actor/features.hbs',
      scrollable: ''
    },
    weapons: {
      template: 'systems/swords-wizardry/module/actor/weapons.hbs',
      scrollable: ''
    },
    items: {
      template: 'systems/swords-wizardry/module/actor/items.hbs',
      scrollable: ''
    },
    spells: {
      template: 'systems/swords-wizardry/module/actor/spells.hbs',
      scrollable: ''
    },
    effects: {
      template: 'systems/swords-wizardry/module/actor/effects.hbs',
      scrollable: ''
    },
    description: {
      template: 'systems/swords-wizardry/module/actor/description.hbs',
      scrollable: ''
    }
  }

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    context.useAscendingAC = game.settings.get(
      'swords-wizardry',
      'useAscendingAC'
    );
    context.actor = this.actor;
    context.system = this.actor.system;
    const coins = actorCurrencies(context.system.treasure);
    context.activeCoins = coins.filter(c => c.enabled && !c.archived);
    context.inactiveCoins = coins.filter(c => !c.enabled || c.archived);
    context.flags = this.actor.flags;
    context.effects = this.actor.effects;

    this._prepareItems(context);
    if (this.actor.type == 'character') {
      this._prepareCharacterData(context);
    }

    context.enrichedDescription = await TextEditor.enrichHTML(
      this.document.system.description,
      { async: true, relativeTo: this.document }
    );
    // TODO is this needed?
    // Add roll data for TinyMCE editors.
    context.rollData = this.actor.getRollData();
    return context;
  }

  _prepareItems(context) {
    if (this.actor.type === 'container') {
      context.gear = this.actor.items;
    }
    else {
      context.armor = [];
      context.gear = [];
      context.features = [];
      context.weapons = [];
      context.spells = {
        1: [], 2: [], 3: [], 4: [], 5: [], 6: [], 7: [], 8: [], 9: []
      };

      for (let i of this.actor.items) {
        i.img = i.img || Item.DEFAULT_ICON;
        if (!i.system.spellLevel) i.system.spellLevel = 1;
        switch (i.type) {
          case 'armor': context.armor.push(i); break;
          case 'feature': context.features.push(i); break;
          case 'item': context.gear.push(i); break;
          case 'spell': context.spells[i.system.spellLevel].push(i); break;
          case 'weapon': context.weapons.push(i); break;
        }
      }
    }
  }

  _prepareCharacterData(context) {
    for (let [k, v] of Object.entries(context.system.abilities)) {
      v.label = game.i18n.localize(
        CONFIG.SWORDS_WIZARDRY.abilities[k]
      ) ?? k;
    }

    for (let [k, v] of Object.entries(context.system.modifiers)) {
      v.label = game.i18n.localize(
        CONFIG.SWORDS_WIZARDRY.modifiers[k]
      ) ?? k;
    }
  }

  static async #onSubmitForm(event, form, formData) {
    event.preventDefault();
    const data = formData.object;
    for (const c of actorCurrencies(this.document.system.treasure)) {
      if (!(c.path in data)) continue;
      const n = Number(data[c.path]);
      if (!Number.isSafeInteger(n) || n < 0) {
        ui.notifications.warn("Coin balances must be nonnegative whole numbers.");
        return;
      }
      data[c.path] = n;
    }
    await this.document.update(data);
  }

  static async #onEditImage(event, target) {
    const field = target.dataset.field || "img";
    const current = foundry.utils.getProperty(this.document, field);

    const fp = new foundry.applications.apps.FilePicker({
      type: "image",
      current: current,
      callback: (path) => this.document.update({ [field]: path })
    });

    fp.render(true);
  }

  static async #itemCreate(event, target) {
    const { type, spellLevel } = target.dataset;
    const name = game.i18n.localize(`New.${type}`);
    const data = { name, type };
    if (spellLevel) data.system = { spellLevel };
    // Grab any data associated with this control.
    //const system = duplicate(target.dataset);
    return await Item.create(data, { parent: this.actor });
  }

  static async #itemDelete(event, target) {
    const { id } = target.dataset;
    const item = this.actor.items.get(id);
    item.delete();
    this.render(false);
  }

  static async #itemEdit(event, target) {
    const { id } =  target.dataset;
    const item = this.actor.items.get(id);
    item.sheet.render(true);
  }

  static async #itemIncrement(event, target) {
    const { id } =  target.dataset;
    const item = this.actor.items.get(id);
    const newQuantity = item.system.quantity + 1;
    item.update({ 'system.quantity': newQuantity });
  }

  static async #itemDecrement(event, target) {
    const { id } =  target.dataset;
    const item = this.actor.items.get(id);
    const newQuantity = item.system.quantity - 1;
    if (newQuantity > 0) await item.update({ 'system.quantity': newQuantity });
  }

  static async #effectCreate(event, target) {
    const { type } = target.dataset;
    const name = game.i18n.localize('New.effect');
    const data = { name, type };
    return await this.actor.createEmbeddedDocuments("ActiveEffect", [data]);
  }

  static async #effectDelete(event, target) {
    const { id } = target.dataset;
    const effect = this.actor.effects.get(id);
    effect.delete();
    this.render(false);
  }

  static async #effectEdit(event, target) {
    const { id } =  target.dataset;
    const effect = this.actor.effects.get(id);
    effect.sheet.render(true);
  }

  static async #effectToggle(event, target) {
    const { id } = target.dataset;
    const effect = this.actor.effects.get(id);
    effect.update({ disabled: !effect.disabled });
  }

  static async #moraleRoll(_event, _target) {
    this.actor.rollMorale();
  }

  static async #roll(event, target) {
    const { id, rollType, roll, label } = target.dataset;
    if (rollType === 'item') {
      const item = this.actor.items.get(id);
      if (item) return item.roll();
    }
    if (roll) {
      const flavor = label ? `[ability] ${label}` : '';
      const rollObj = new Roll(roll, this.actor.getRollData());
      rollObj.toMessage({
        speaker: ChatMessage.getSpeaker({ actor: this.actor }),
        flavor,
        rollMode: game.settings.get('core', 'rollMode'),
      });
      return roll;
    }
  }

  static async #saveRoll(_event, _target) {
    this.actor.rollSave();
  }

  static async #spellPrepare(event, target) {
    const { id } = target.dataset;
    const item = this.actor.items.get(id);
    const { spellLevel } = item.system;
    const slots = this.actor.system.spellSlots[spellLevel];
    if (slots.memorized.length < slots.max) {
      slots.memorized.push(item._id);
      slots.memorizedSpells = slots.memorizedSpells || [];
      slots.memorizedSpells.push(item);
    }
    const spellSlots = {};
    const key = `system.spellSlots.${spellLevel}.memorized`;
    await this.actor.update({
      [key]: slots.memorized
    });
    this.actor.render();
  }

  static async #spellCast(event, target) {
    // TODO this code is duplicated in the hud. Move to common location and call
    const { id } = target.dataset;
    const item = this.actor.items.get(id);
    item.roll();
    const { spellLevel } = item.system;
    const slots = this.actor.system.spellSlots[spellLevel];
    const mIndex = slots.memorized.indexOf(id);
    if (mIndex > -1) slots.memorized.splice(mIndex, 1);
    const sIndex = slots.memorizedSpells.indexOf(item);
    if (sIndex > -1) slots.memorizedSpells.splice(sIndex, 1);
    const key = `system.spellSlots.${spellLevel}.memorized`;
    await this.actor.update({
      [key]: slots.memorized
    });
    this.actor.render();
  }
}
