# Wilderlands item prices

Equipment, armor and weapon documents support `system.wilderlandsCost`, an optional string holding the original price notation (for example `2f`, `18d`, `4-12d/ea`, or `100d+`). Existing `system.gp`, `sp`, `cp`, and `pp` remain unchanged. Item weight supports non-negative fractional pounds.

For catalog import, set `system.wilderlandsCost` to the original price string and `system.weight` to the known numeric weight; do not convert the price to gold. Example GM macro:

```js
await Item.create({name: 'Torch', type: 'item', system: {wilderlandsCost: '2f/ea', quantity: 1, weight: 0.2}});
```

This change provides price notation only: no automatic coin exchange, merchant checkout, legacy wallet conversion, or XP changes. Wilderlands rates: 4 farthings per silver penny, 20 silver pennies per gold penny, 240 per silver mark, 320 per gold crown.

## Manual Foundry smoke test

- Back up a test world and install a build of this branch.
- Create an item, weapon and armor; enter and save a Wilderlands price and fractional weight, close and reopen each sheet.
- Reload the world and verify persistence; drag a priced item onto an actor and verify its copy retains the price.
- Check existing gold-priced items still retain their values and inventory encumbrance handles decimal weights.
- Run the example import macro and inspect the new item.

The system ID and upstream manifest remain unchanged on this development branch. Do not install over a production world or publish the upstream manifest as a fork release. A fork-specific release manifest and tested deployment process are required.

## Actor coinage

Characters, NPCs and containers have five independent nonnegative integer treasure fields: `system.treasure.gc`, `sm`, `goldPennies`, `d`, and `f` (all under `system.treasure`). The separate goldPennies key avoids conflating new gold pennies with legacy gp. Standard balances remain editable under a collapsed legacy section; no automatic conversion occurs. Character encumbrance includes new coins at 250 small coins/lb, 16 crowns/lb, and 1 mark/lb, in addition to unchanged legacy coin encumbrance. Test saving all five fields, reopening the actor, and checking that 16 crowns, 250 pennies and one mark add three pounds to character encumbrance. Runtime testing remains outstanding.
