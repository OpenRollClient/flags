/**
 * Pure bitwise flag operations — zero-copy, value-type semantics.
 * Supports static functional API, instantiable class API, mixins, and Number prototype extension.
 */
import type { FlagValue, IFlagsOps, IFlagsRead, IFlagsWrite } from './types.js';
export type { FlagValue, IFlagsOps, IFlagsRead, IFlagsWrite };
/**
 * C#-style type extension representation for number bitwise operations.
 * Allows using methods directly on primitive numbers when typed as Flag.
 */
export interface Flag<T extends number = number> extends Number {
    has(flag: T): boolean;
    hasAny(...flags: T[]): boolean;
    add(flag: T): Flag<T>;
    remove(flag: T): Flag<T>;
    toggle(flag: T): Flag<T>;
    and(flag: T): Flag<T>;
    or(flag: T): Flag<T>;
    xor(flag: T): Flag<T>;
    not(): Flag<T>;
}
declare global {
    interface Number {
        has(flag: number): boolean;
        hasAny(...flags: number[]): boolean;
        add(flag: number): Number;
        remove(flag: number): Number;
        toggle(flag: number): Number;
        and(flag: number): Number;
        or(flag: number): Number;
        xor(flag: number): Number;
        not(): Number;
    }
}
/**
 * Class representation of flags.
 * Wraps a numeric bitmask value, providing getter/setter, mutators, and serialization helpers.
 */
export declare class Flags<T extends FlagValue = number> implements IFlagsOps<T> {
    private _value;
    private _enumObject?;
    private _onChange?;
    constructor(value?: T, enumObject?: Record<string, T>, onChange?: (value: T) => void);
    get value(): T;
    set value(val: T);
    hasFlag(flag: T): boolean;
    hasFlags(...flags: T[]): boolean;
    hasAnyFlag(...flags: T[]): boolean;
    add(flag: T): this;
    remove(flag: T): this;
    setFlag(flag: T): T;
    clearFlag(flag: T): T;
    toggleFlag(flag: T): T;
    getFlags(): T;
    fromFlags(...flags: T[]): T;
    toArray(enumObject?: Record<string, T>): T[];
    toString(): string;
    toJSON(): number;
    static has<T extends FlagValue>(value: T, flag: T): boolean;
    static hasAny<T extends FlagValue>(value: T, ...flags: [T, T?, T?, T?]): boolean;
    static set<T extends FlagValue>(value: T, flag: T): T;
    static clear<T extends FlagValue>(value: T, flag: T): T;
    static toggle<T extends FlagValue>(value: T, flag: T): T;
    static from<T extends FlagValue>(...flags: T[]): T;
    static toArray<T extends FlagValue>(value: T, enumObject?: Record<string, T>): T[];
    /**
     * The LOWEST bit of `mask` that `value` also sets, or 0 when none — the
     * precedence primitive behind every "first matching flag wins" table. Reads as
     * `Flags.first(slots, SLOT_MASK)` instead of a hand-rolled `for` with `&`.
     */
    static first<T extends FlagValue>(value: T, mask: T): T;
    /**
     * How many bits of `mask` `value` sets — the exclusivity primitive behind
     * "exactly one of these may be worn". 32-bit popcount of `value & mask`, no
     * allocation, so it is safe on every read.
     */
    static count<T extends FlagValue>(value: T, mask: T): number;
}
/** One row of a flag-keyed registry: the bit that selects it. */
export interface IFlagEntry {
    flag: number;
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
export declare class FlagIndex<T extends IFlagEntry> {
    private readonly _entries;
    private readonly _byBit;
    constructor(entries: readonly T[]);
    /** The entry whose single-bit flag IS `bit`, or undefined. O(1). */
    get(bit: number): T | undefined;
    /** The first entry in registry order any of whose bits `value` sets. */
    first(value: number, mask?: number): T | undefined;
    /** Every entry in registry order any of whose bits `value` sets. Allocates. */
    all(value: number, mask?: number): T[];
    /**
     * The SINGLE entry any of whose bits `value` sets, throwing when more than one
     * does — ambiguity is a rule violation to state, never a precedence to fall
     * back on. A domain that must NAME the two rows (not just their flags) keeps
     * its own validation; this is the generic guard.
     */
    one(value: number, mask?: number): T | undefined;
}
/**
 * Factory that creates a mixin class implementing read operations IFlagsRead<T>.
 */
export declare function createFlagsReadMixin<T extends FlagValue = number>(): {
    new (): {
        _flags: T;
        hasFlag(flag: T): boolean;
        hasAnyFlag(...flags: T[]): boolean;
        getFlags(): T;
        toArray(enumObject?: Record<string, T>): T[];
    };
};
/**
 * Factory that creates a mixin class implementing mutate operations IFlagsWrite<T>.
 */
export declare function createFlagsWriteMixin<T extends FlagValue = number>(): {
    new (): {
        _flags: T;
        setFlag(flag: T): T;
        clearFlag(flag: T): T;
        toggleFlag(flag: T): T;
        fromFlags(...flags: T[]): T;
    };
};
/**
 * Factory that creates a mixin class implementing both read and write IFlagsOps<T>.
 */
export declare function createFlagsMixin<T extends FlagValue = number>(): {
    new (): {
        _flags: T;
        hasFlag(flag: T): boolean;
        hasAnyFlag(...flags: T[]): boolean;
        getFlags(): T;
        toArray(enumObject?: Record<string, T>): T[];
        setFlag(flag: T): T;
        clearFlag(flag: T): T;
        toggleFlag(flag: T): T;
        fromFlags(...flags: T[]): T;
    };
};
