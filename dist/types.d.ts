/**
 * Type definitions for @openrollclient/flags
 * Pure bitwise flag operations — zero-copy, value-type semantics.
 */
export type FlagValue = number;
export interface IFlagsRead<T extends FlagValue = FlagValue> {
    hasFlag(flag: T): boolean;
    hasAnyFlag(...flags: T[]): boolean;
    getFlags(): T;
    toArray(enumObject?: Record<string, T>): T[];
}
export interface IFlagsWrite<T extends FlagValue = FlagValue> {
    setFlag(flag: T): T;
    clearFlag(flag: T): T;
    toggleFlag(flag: T): T;
    fromFlags(...flags: T[]): T;
}
export interface IFlagsOps<T extends FlagValue = FlagValue> extends IFlagsRead<T>, IFlagsWrite<T> {
}
