// src/common/guards/client-address.ts
// [F-ID: SRC-GUARD-CLIENT-ADDRESS-01]
// @version 1.1.0
// @changelog 1.1.0 — IPv6 addresses are counted by their /64 (see addressKey).
// @changelog 1.0.0 — The address of the client behind a proxy, taken from
//   X-Forwarded-For counting from the right. Each proxy appends the address it
//   received the request from, so the entries on the left are written by the
//   client and cannot be trusted; the one that the platform proxy appended is
//   at a fixed distance from the right end. `hops` is that distance: with 1 it
//   is the last entry. Without enough entries, or with 0 hops (no proxy in
//   front, as in local development), the address of the socket is used.

import { isIPv6 } from 'node:net';

/** The eight groups of a valid IPv6 address, as numbers. */
function groupsOf(address: string): number[] {
  const text = address
    .replace(/%.*$/, '') // the zone of a link-local address
    .replace(/(\d+)\.(\d+)\.(\d+)\.(\d+)$/, (_, ...parts: string[]) => {
      const [a, b, c, d] = parts.map(Number);
      return `${(a * 256 + b).toString(16)}:${(c * 256 + d).toString(16)}`;
    });
  const read = (part: string | undefined) =>
    part ? part.split(':').map((group) => parseInt(group, 16)) : [];
  const [left, right] = text.split('::');
  const head = read(left);
  const tail = read(right);
  return [...head, ...Array(8 - head.length - tail.length).fill(0), ...tail];
}

/**
 * What an address is counted by. One client usually has a whole IPv6 /64, so
 * counting each of its addresses would give it a new counter at will: they are
 * counted together. An IPv4 address written as IPv6 (::ffff:a.b.c.d) is counted
 * as IPv4; in that notation every IPv4 client is in the same /64.
 */
export function addressKey(address: string): string {
  if (!isIPv6(address)) return address;
  const groups = groupsOf(address);
  if (
    groups.slice(0, 5).every((group) => group === 0) &&
    groups[5] === 0xffff
  ) {
    return groups
      .slice(6)
      .flatMap((group) => [group >> 8, group & 0xff])
      .join('.');
  }
  const prefix = groups.slice(0, 4).map((group) => group.toString(16));
  return `${prefix.join(':')}::/64`;
}

export function clientAddress(
  header: string | string[] | undefined,
  hops: number,
  socketAddress: string | undefined,
): string {
  const raw = Array.isArray(header) ? header.join(',') : (header ?? '');
  const entries = raw
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
  if (hops >= 1 && entries.length >= hops) {
    return addressKey(entries[entries.length - hops]);
  }
  return addressKey(socketAddress ?? 'unknown');
}
