import { beforeEach, describe, expect, it } from 'vitest';

import { LoginLockout } from './login-lockout.js';

const MINUTE = 60_000;

let time: number;
let lockout: LoginLockout;
beforeEach(() => {
  time = 1_000_000;
  lockout = new LoginLockout(() => time);
});

/** Makes attempts that all fail. Returns how many were let through. */
function fail(times: number, client = 'a', store = 'S01') {
  let allowed = 0;
  for (let i = 0; i < times; i += 1) {
    if (lockout.begin(store, client) === null) allowed += 1;
  }
  return allowed;
}

describe('LoginLockout', () => {
  it('lets five attempts through, then says how long to wait', () => {
    expect(fail(5)).toBe(5);

    expect(lockout.begin('S01', 'a')).toBe(5 * MINUTE);
    time += MINUTE;
    expect(lockout.begin('S01', 'a')).toBe(4 * MINUTE);
  });

  it('counts each client of a store on its own', () => {
    fail(5);

    expect(lockout.begin('S01', 'b')).toBeNull();
  });

  it('locks the whole store after thirty attempts from many clients', () => {
    for (let client = 0; client < 6; client += 1) expect(fail(5, `c${client}`)).toBe(5);

    expect(lockout.begin('S01', 'new')).not.toBeNull();
    expect(lockout.begin('S02', 'new')).toBeNull();
  });

  it('gives five fresh attempts once the lock ends', () => {
    fail(5);
    time += 5 * MINUTE;

    expect(fail(10)).toBe(5);
  });

  it('forgets attempts more than fifteen minutes old', () => {
    fail(4);
    time += 15 * MINUTE + 1;

    expect(fail(5)).toBe(5);
  });

  it('forgets a client’s attempts when one succeeds', () => {
    fail(4);
    expect(lockout.begin('S01', 'a')).toBeNull();
    lockout.succeeded('S01', 'a');

    expect(fail(5)).toBe(5);
  });

  it('does not count successful sign-ins against the store', () => {
    for (let i = 0; i < 100; i += 1) {
      expect(lockout.begin('S01', 'a')).toBeNull();
      lockout.succeeded('S01', 'a');
    }
  });

  it('lifts a store lock set by the attempt that then succeeded', () => {
    for (let client = 0; client < 29; client += 1) fail(1, `c${client}`);
    expect(lockout.begin('S01', 'owner')).toBeNull();
    lockout.succeeded('S01', 'owner');

    expect(lockout.begin('S01', 'other')).toBeNull();
  });

  it('drops old entries, so guessed store codes can’t fill the memory', () => {
    for (let i = 0; i < 2000; i += 1) fail(1, 'a', `X${i}`);
    time += 20 * MINUTE;
    fail(1);

    expect(lockout.size).toBeLessThan(10);
  });
});
