# Security Policy

## Reporting a Vulnerability

**Please do not report security vulnerabilities through public GitHub issues.**

If you discover a security vulnerability in this project, we appreciate responsible disclosure. Report it privately so we can address the issue before it becomes public.

### How to Report

Use **GitHub Security Advisories**: navigate to the [Security tab](../../security/advisories/new) of this repository and open a private security advisory.

### What to Include

To help us understand and resolve the issue quickly, please include:

- A clear description of the vulnerability
- Steps to reproduce the issue
- Affected packages or files (e.g., `@cordkit/core`, `@cordkit/react`)
- The potential impact or severity of the vulnerability
- Any suggested fix or mitigation, if you have one

### What to Expect

- **Acknowledgment**: We will acknowledge receipt of your report within 48 hours.
- **Assessment**: We aim to provide an initial assessment within 5 business days.
- **Resolution**: Critical vulnerabilities will be prioritized. We will coordinate with you on disclosure timing once a fix is available.
- **Credit**: We are happy to credit reporters in release notes unless you prefer to remain anonymous.

## Supported Versions

| Package          | Supported |
| ---------------- | --------- |
| `@cordkit/core`  | Latest    |
| `@cordkit/react` | Latest    |

Only the latest released version of each package receives security updates.

## Scope

This policy covers vulnerabilities in the source code of this repository, including:

- The core builder package
- The React wrapper package
- Build and CI configuration that could introduce supply-chain risks

Issues in third-party dependencies should be reported to their respective maintainers.
