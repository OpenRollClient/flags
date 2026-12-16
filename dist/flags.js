/**
 * Pure bitwise flag operations — zero-copy, value-type semantics.
 * Supports static functional API, instantiable class API, mixins, and Number prototype extension.
 */
// Extend Number.prototype safely in strict mode (does not box 'this')
if (typeof Number !== 'undefined') {
    Object.defineProperties(Number.prototype, {
        has: {
            value: function (flag) {
                return (this & flag) === flag;
            },
            configurable: true,
            writable: true,
        },
        hasAny: {
            value: function (...flags) {
                return flags.some(f => (this & f) !== 0);
            },
            configurable: true,
            writable: true,
        },
        add: {
            value: function (flag) {
                return this | flag;
            },
            configurable: true,
            writable: true,
        },
        remove: {
            value: function (flag) {
                return this & ~flag;
            },
            configurable: true,
            writable: true,
        },
        toggle: {
            value: function (flag) {
                return this ^ flag;
            },
            configurable: true,
            writable: true,
        },
        and: {
            value: function (flag) {
                return this & flag;
            },
            configurable: true,
            writable: true,
        },
        or: {
            value: function (flag) {
                return this | flag;
            },
            configurable: true,
            writable: true,
        },
        xor: {
            value: function (flag) {
                return this ^ flag;
            },
            configurable: true,
            writable: true,
        },
        not: {
            value: function () {
                return ~this;
            },
            configurable: true,
            writable: true,
        },
    });
}
/**
 * Class representation of flags.
 * Wraps a numeric bitmask value, providing getter/setter, mutators, and serialization helpers.
 */
export class Flags {
    _value;
    _enumObject;
    _onChange;
    constructor(value = 0, enumObject, onChange) {
        this._value = value;
        this._enumObject = enumObject;
        this._onChange = onChange;
    }
    get value() {
        return this._value;
    }
    set value(val) {
        if (this._value !== val) {
            this._value = val;
            this._onChange?.(val);
        }
    }
    // Instance query methods
    hasFlag(flag) {
        return (this._value & flag) === flag;
    }
    hasFlags(...flags) {
        return flags.every(f => (this._value & f) === f);
    }
    hasAnyFlag(...flags) {
        return flags.some(f => (this._value & f) !== 0);
    }
    // Instance mutating methods
    add(flag) {
        const next = (this._value | flag);
        if (this._value !== next) {
            this._value = next;
            this._onChange?.(next);
        }
        return this;
    }
    remove(flag) {
        const next = (this._value & ~flag);
        if (this._value !== next) {
            this._value = next;
            this._onChange?.(next);
        }
        return this;
    }
    // IFlagsOps Compliance Implementation
    setFlag(flag) {
        this.add(flag);
        return this._value;
    }
    clearFlag(flag) {
        this.remove(flag);
        return this._value;
    }
    toggleFlag(flag) {
        const next = (this._value ^ flag);
        this._value = next;
        this._onChange?.(next);
        return this._value;
    }
    getFlags() {
        return this._value;
    }
    fromFlags(...flags) {
        return Flags.from(...flags);
    }
    toArray(enumObject) {
        return Flags.toArray(this._value, enumObject || this._enumObject);
    }
    toString() {
        const enumObj = this._enumObject;
        if (enumObj) {
            const names = Object.entries(enumObj)
                .filter(([_, v]) => typeof v === 'number' && this.hasFlag(v) && v !== 0)
                .map(([k]) => k);
            return `Flags(${this._value}: [${names.join(', ')}])`;
        }
        return `Flags(${this._value})`;
    }
    toJSON() {
        return this._value;
    }
    // Static API (Functional)
    static has(value, flag) {
        return (value & flag) === flag;
    }
    // The tuple rest rejects `hasAny(value, ...list)` at compile time (TS2556) and
    // requires at least one flag; a dynamic list belongs in a loop testing `(value & flag) !== 0`.
    static hasAny(value, ...flags) {
        return flags.some(f => f !== undefined && (value & f) !== 0);
    }
    static set(value, flag) {
        return (value | flag);
    }
    static clear(value, flag) {
        return (value & ~flag);
    }
    static toggle(value, flag) {
        return (value ^ flag);
    }
    static from(...flags) {
        return flags.reduce((acc, f) => (acc | f), 0);
    }
    static toArray(value, enumObject) {
        if (!enumObject) {
            return value === 0 ? [] : [value];
        }
        return Object.values(enumObject).filter((f) => typeof f === 'number' && (value & f) === f && f !== 0);
    }
    /**
     * The LOWEST bit of `mask` that `value` also sets, or 0 when none — the
     * precedence primitive behind every "first matching flag wins" table. Reads as
     * `Flags.first(slots, SLOT_MASK)` instead of a hand-rolled `for` with `&`.
     */
    static first(value, mask) {
        const hit = value & mask;
        return (hit === 0 ? 0 : hit & -hit);
    }
    /**
     * How many bits of `mask` `value` sets — the exclusivity primitive behind
     * "exactly one of these may be worn". 32-bit popcount of `value & mask`, no
     * allocation, so it is safe on every read.
     */
    static count(value, mask) {
        let bits = value & mask;
        bits = bits - ((bits >> 1) & 0x55555555);
        bits = (bits & 0x33333333) + ((bits >> 2) & 0x33333333);
        bits = (bits + (bits >> 4)) & 0x0f0f0f0f;
        return (bits * 0x01010101) >> 24;
    }
}
/**
 * A FLAG-KEYED REGISTRY, built once and read by bit — the C#-style counterpart
 * to a hand-written `entries.find(entry => Flags.has(value, entry.flag))` at
 * every call site.
 *
 * `get` is O(1) for a single-bit flag (one Map probe). `first`/`all` keep the
 * registry's OWN order as precedence, which is what a table like item slots or
 * grimoire tabs means. `one` refuses ambiguity instead of resolving it by order.
 *
 * Build is O(n) once and memory is one Map with at most one entry per single-bit
 * flag — cheap for the authored registries this exists for. Do NOT put a mutable
 * live collection behind one: an index over state that changes needs dropping on
 * every membership change (the pattern `ObservableCollection._keyIndex` uses).
 */
export class FlagIndex {
    _entries;
    _byBit;
    constructor(entries) {
        this._entries = entries;
        const byBit = new Map();
        for (const entry of entries) {
            if (entry.flag > 0 && (entry.flag & (entry.flag - 1)) === 0 && !byBit.has(entry.flag)) {
                byBit.set(entry.flag, entry);
            }
        }
        this._byBit = byBit;
    }
    /** The entry whose single-bit flag IS `bit`, or undefined. O(1). */
    get(bit) {
        return this._byBit.get(bit);
    }
    /** The first entry in registry order any of whose bits `value` sets. */
    first(value, mask = -1) {
        for (const entry of this._entries) {
            if (Flags.has(mask, entry.flag) && Flags.has(value, entry.flag))
                return entry;
        }
        return undefined;
    }
    /** Every entry in registry order any of whose bits `value` sets. Allocates. */
    all(value, mask = -1) {
        const matched = [];
        for (const entry of this._entries) {
            if (Flags.has(mask, entry.flag) && Flags.has(value, entry.flag))
                matched.push(entry);
        }
        return matched;
    }
    /**
     * The SINGLE entry any of whose bits `value` sets, throwing when more than one
     * does — ambiguity is a rule violation to state, never a precedence to fall
     * back on. A domain that must NAME the two rows (not just their flags) keeps
     * its own validation; this is the generic guard.
     */
    one(value, mask = -1) {
        let found;
        for (const entry of this._entries) {
            if (!Flags.has(mask, entry.flag) || !Flags.has(value, entry.flag))
                continue;
            if (found !== undefined) {
                throw new Error(`FlagIndex: 0x${value.toString(16)} matches both 0x${found.flag.toString(16)} and 0x${entry.flag.toString(16)}`);
            }
            found = entry;
        }
        return found;
    }
}
/**
 * Factory that creates a mixin class implementing read operations IFlagsRead<T>.
 */
export function createFlagsReadMixin() {
    return class FlagsReadMixin {
        _flags = 0;
        hasFlag(flag) {
            return Flags.has(this._flags, flag);
        }
        hasAnyFlag(...flags) {
            return flags.some(flag => (this._flags & flag) !== 0);
        }
        getFlags() {
            return this._flags;
        }
        toArray(enumObject) {
            return Flags.toArray(this._flags, enumObject);
        }
    };
}
/**
 * Factory that creates a mixin class implementing mutate operations IFlagsWrite<T>.
 */
export function createFlagsWriteMixin() {
    return class FlagsWriteMixin {
        _flags = 0;
        setFlag(flag) {
            this._flags = Flags.set(this._flags, flag);
            return this._flags;
        }
        clearFlag(flag) {
            this._flags = Flags.clear(this._flags, flag);
            return this._flags;
        }
        toggleFlag(flag) {
            this._flags = Flags.toggle(this._flags, flag);
            return this._flags;
        }
        fromFlags(...flags) {
            return Flags.from(...flags);
        }
    };
}
/**
 * Factory that creates a mixin class implementing both read and write IFlagsOps<T>.
 */
export function createFlagsMixin() {
    return class FlagsMixin {
        _flags = 0;
        hasFlag(flag) {
            return Flags.has(this._flags, flag);
        }
        hasAnyFlag(...flags) {
            return flags.some(flag => (this._flags & flag) !== 0);
        }
        getFlags() {
            return this._flags;
        }
        toArray(enumObject) {
            return Flags.toArray(this._flags, enumObject);
        }
        setFlag(flag) {
            this._flags = Flags.set(this._flags, flag);
            return this._flags;
        }
        clearFlag(flag) {
            this._flags = Flags.clear(this._flags, flag);
            return this._flags;
        }
        toggleFlag(flag) {
            this._flags = Flags.toggle(this._flags, flag);
            return this._flags;
        }
        fromFlags(...flags) {
            return Flags.from(...flags);
        }
    };
}
