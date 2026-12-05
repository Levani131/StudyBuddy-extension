(function (root) {
  function normalizeDomain(value) {
    if (typeof value !== "string") return null;
    const input = value.trim();
    if (!input || /\s/.test(input)) return null;

    const hasProtocol = /^[a-z][a-z\d+.-]*:\/\//i.test(input);
    if (hasProtocol && !/^https?:\/\//i.test(input)) return null;

    try {
      const url = new URL(hasProtocol ? input : "https://" + input);
      if (url.protocol !== "https:" && url.protocol !== "http:") return null;
      if (url.username || url.password) return null;

      const domain = url.hostname.toLowerCase().replace(/^www\./, "");
      const validDomain = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
      return validDomain.test(domain) ? domain : null;
    } catch (error) {
      return null;
    }
  }

  root.StudyBuddyDomainUtils = { normalizeDomain: normalizeDomain };
})(globalThis);
