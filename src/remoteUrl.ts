function parseUrl(url: string): URL | undefined {
  try {
    return new URL(url);
  } catch {
    return undefined;
  }
}

/** Matches user@host:path and host.name:path, but not a Windows path such as C:/git. */
const scpForm = /^(?:[^@/\\]+@([^:/\\@]+)|([^:/\\@]*\.[^:/\\@]*)):(?!\/\/)\/*([^\\]+)$/;

/** The https or http page of the repository, or undefined when the remote has none. */
export function toWebUrl(url: string): string | undefined {
  const [, userHost, plainHost, path] = scpForm.exec(url) ?? [];
  const parsed = parseUrl(path ? `https://${userHost ?? plainHost}/${path}` : url);
  if (!parsed?.hostname) {
    return undefined;
  }

  const page = parsed.pathname.replace(/\/+$/, '').replace(/\.git$/, '');
  if (/^https?:$/.test(parsed.protocol)) {
    return `${parsed.protocol}//${parsed.host}${page}`;
  }
  // The port of an ssh or git URL is not the one of the web server.
  if (/^(ssh|git|git\+ssh|ssh\+git):$/.test(parsed.protocol)) {
    return `https://${parsed.hostname}${page}`;
  }
  return undefined;
}

/** The path of the repository on its server, such as owner/repo. Other URLs stay as they are. */
export function toShortUrl(url: string): string {
  const webUrl = toWebUrl(url);
  return (webUrl && new URL(webUrl).pathname.slice(1)) || url;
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
