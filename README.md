# @openrollclient/flags

Pure, zero-dependency bitwise flag operations for TypeScript/JavaScript.
Works with any enum-based flag system: all operations work on plain `number`
values and return plain `number` values.

> **Global side effect:** importing the package installs `has`, `hasAny`, `add`,
> `remove`, `toggle`, `and`, `or`, `xor` and `not` on `Number.prototype`
> (`configurable`, non-enumerable). Any number in the process can then call them.
> This is intentional C#-style ergonomics, but it is process-wide — import this
> package once, deliberately.

## Installation

```bash
bun add @openrollclient/flags
```

## Layers

| Layer                       | What                        | Best for                                     |
| --------------------------- | --------------------------- | -------------------------------------------- |
| **`Flags` namespace**       | Pure stateless functions    | Any code that needs bitwise ops              |
| **`Flags` class**           | Value wrapper + change hook | State you want to observe                    |
| **`IFlagsOps<T>`**          | Interface contract          | Custom implementations, polymorphism         |
| **`createFlagsMixin<T>()`** | Mixin factory               | Entity classes that want `.hasFlag()` syntax |
| **`FlagIndex<T>`**          | Flag-keyed registry         | "Which entry owns this bit?" lookups         |

### 1. Functional API

```ts
import { Flags } from '@openrollclient/flags'

enum EPerm {
  None = 0,
  Admin = 1 << 0,
  Editor = 1 << 1,
  Viewer = 1 << 2,
}

const perms = Flags.from(EPerm.Admin, EPerm.Editor)

Flags.has(perms, EPerm.Admin) // true
Flags.hasAny(perms, EPerm.Viewer, EPerm.Editor) // true
Flags.set(perms, EPerm.Viewer) // new number with Viewer set
Flags.clear(perms, EPerm.Admin) // new number without Admin
Flags.toggle(perms, EPerm.Admin) // new number with Admin toggled
Flags.toArray(perms, EPerm) // [Admin, Editor]
```

### 2. Instance API via mixin

```ts
import { createFlagsMixin } from '@openrollclient/flags'

enum EPerm {
  None = 0,
  Admin = 1 << 0,
  Editor = 1 << 1,
  Viewer = 1 << 2,
}

const PermMixin = createFlagsMixin<EPerm>()

class User extends PermMixin {
  constructor(initial: EPerm = EPerm.None) {
    super()
    this._flags = initial
  }
}

const u = new User(EPerm.Admin)
u.hasFlag(EPerm.Admin) // true
u.setFlag(EPerm.Editor)
u.hasAnyFlag(EPerm.Viewer, EPerm.Editor) // true
u.getFlags() // EPerm.Admin | EPerm.Editor
```

`_flags` is **public** (`_flags: T = 0`). The underscore is convention, not an
access modifier: an anonymous class returned from an exported factory cannot
carry a `protected` member without breaking declaration emit (TS4094).
`createFlagsReadMixin<T>()` and `createFlagsWriteMixin<T>()` expose just one half
of the contract.

### 3. Bit operations on numbers

Because of the prototype extension:

```ts
import '@openrollclient/flags'

enum EPerm {
  None = 0,
  Admin = 1 << 0,
  Editor = 1 << 1,
  Viewer = 1 << 2,
}

const perms = (EPerm.Admin | EPerm.Editor) as number
perms.has(EPerm.Admin) // true
perms.add(EPerm.Viewer) // new number
perms.remove(EPerm.Admin) // new number
perms.hasAny(EPerm.Viewer, EPerm.Editor) // true
```

### 4. FlagIndex — a registry keyed by bit

`FlagIndex` answers "which entry owns this flag?" without a linear `find` at
every call site, and encodes precedence explicitly.

```ts
import { FlagIndex } from '@openrollclient/flags'

const slots = new FlagIndex([
  { flag: 1 << 0, name: 'head' },
  { flag: 1 << 1, name: 'chest' },
  { flag: 1 << 2, name: 'hands' },
])

const value = 1 << 1
slots.get(1 << 1) // { flag: 2, name: 'chest' } — O(1)
slots.first(value) // first entry in registry order whose bit is set
slots.all(value) // every match, in registry order (allocates)
slots.one(value) // the single match; throws if two match
```

The index is built once (O(n)); `get` uses a Map for single-bit flags.
`first`/`all`/`one` accept an optional `mask` to restrict the search. Do not put
a live mutable collection behind one — drop and rebuild it when membership
changes.

## API

### `Flags` namespace

| Method                     | Description                                    |
| -------------------------- | ---------------------------------------------- |
| `has(value, flag)`         | `true` if `flag` is set in `value`             |
| `hasAny(value, ...flags)`  | `true` if **any** of `flags` are set           |
| `set(value, flag)`         | Returns `value \| flag`                        |
| `clear(value, flag)`       | Returns `value & ~flag`                        |
| `toggle(value, flag)`      | Returns `value ^ flag`                         |
| `from(...flags)`           | Combines multiple flags into one number        |
| `toArray(value, enumObj?)` | Returns the set flags (needs the enum object)  |
| `first(value, mask)`       | Lowest bit of `mask` also set in `value`, or 0 |
| `count(value, mask)`       | Number of `mask` bits set in `value`           |

`Flags.first` is the "first matching flag wins" primitive; `Flags.count` is the
"exactly one may be set" check (32-bit popcount).

### `IFlagsOps<T>`

| Method                 | Description                     |
| ---------------------- | ------------------------------- |
| `hasFlag(flag)`        | Check if flag is set            |
| `hasAnyFlag(...flags)` | Check if any flag is set        |
| `setFlag(flag)`        | Set flag (mutates + returns)    |
| `clearFlag(flag)`      | Clear flag (mutates + returns)  |
| `toggleFlag(flag)`     | Toggle flag (mutates + returns) |
| `getFlags()`           | Returns current flag value      |
| `fromFlags(...flags)`  | Build combined value            |

`IFlagsRead` / `IFlagsWrite` split the same contract. `FlagValue` is `number`.

## Performance

The operations are what they say: `has`/`set`/`clear`/`toggle` are a single
bitwise expression, `first`/`count` are branch-free, and the mixin methods are
prototype calls over one number field. The functional API allocates no objects;
`toArray`, `FlagIndex.all` and a collection of flags allocate their result
arrays. No benchmark is claimed here — measure against your own hot loop.

## Caveats

- **`toArray()` without the enum object** returns raw bits (e.g. `[3]` for
  `Admin | Editor`). Full introspection needs `toArray(value, EMyFlags)`.
- **Declaration emit**: the mixin's public `_flags` may appear in `.d.ts` output.
  No runtime impact.
- **Numeric enums only**: string enums are unsupported.
- **32-bit range**: JS bitwise ops are 32-bit signed integers; there is no
  bit-width validation and no `BigInt` variant. Keep flags in bits 0-30 and never
  use bit 31.

## License

MIT

## Release archive

[Download the built package archive](https://github.com/OpenRollClient/flags/releases/tag/v0.1.0). Install the downloaded file with `bun add ./openrollclient-flags-0.1.0.tgz`.
