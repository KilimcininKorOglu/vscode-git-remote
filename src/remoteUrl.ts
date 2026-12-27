function parseUrl(url: string): URL | undefined {
  try {
    return new URL(url);
  } catch {
    return undefined;
  }
}

/** Removes the user and password of a URL. An ssh URL keeps its user, which is no secret. */
export function hideCredentials(url: string): string {
  const scheme = /^[a-z][a-z0-9+.-]*:\/\//i.exec(url)?.[0];
  if (!scheme) {
    return url;
  }

  // The user part ends before the path. A raw "/" in the password makes the URL invalid, and
  // then everything up to the last "@" can be secret.
  const rest = url.slice(scheme.length);
  const hostEnd = parseUrl(url) ? rest.search(/[/?#]|$/) : rest.length;
  const at = rest.lastIndexOf('@', hostEnd);
  if (at === -1) {
    return url;
  }

  const user = /ssh/i.test(scheme) ? `${rest.slice(0, at).split(':')[0]}@` : '';
  return scheme + user + rest.slice(at + 1);
}
