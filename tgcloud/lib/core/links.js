/** A public http or https address by name. Refuses logins, IP addresses in any notation and local names. */
export function publicLink(input) {
  const match = /^https?:\/\/([^\s/?#]+)(?:[/?#]\S*)?$/i.exec(input);
  if (!match || input.length > 2000) return null;
  const host = match[1].replace(/:\d{1,5}$/, '').toLowerCase();
  const isName = /^(?:[\p{L}\p{N}](?:[\p{L}\p{N}-]*[\p{L}\p{N}])?\.)+\p{L}[\p{L}\p{N}-]*$/u.test(host);
  return isName && !/\.(?:local|localhost|internal|lan|home|arpa)$/.test(host) ? input : null;
}
