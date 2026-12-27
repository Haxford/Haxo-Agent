# Security policy

Report vulnerabilities privately through [GitHub security advisories](https://github.com/Haxford/Haxo-Agent/security/advisories/new). Include the output of `haxo --version`, your platform, a minimal reproduction and the affected code path. Remove keys, tokens and private project content from any example.

## Before running Haxo

Haxo runs with the permissions of the user who launched it. Use plan mode to review an unfamiliar repository. For isolation, run it inside a disposable environment.

- [Security guide](docs/security.md) covers credentials, untrusted input and network access.
- [Permissions](docs/permissions.md) explains when Haxo asks to run a tool.
- [Historical security audit](docs/development/security-audit.md) records findings and regression tests against an earlier revision.
